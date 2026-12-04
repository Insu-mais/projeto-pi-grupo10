const database = require('../database/config');
const { calcular, media, intervalos, DIA } = require('./metaCalculos');
const { erroHttp, idPositivo } = require('../utils/validacoes');

const SILENCIO = Math.max(1, Number(process.env.SILENCIO_MIN) || 60) * 60;

const paraNumeroOuNulo = (valor) =>
  valor === null || valor === undefined ? null : Number(valor);

const podeEditar = (usuario) =>
  ['ADMIN', 'GESTOR'].includes(String(usuario?.perfil || '').toUpperCase());

function protegerRota(handler) {
  return async (req, res) => {
    try {
      if (!req.usuario || !idPositivo(req.usuario.idCliente)) {
        throw erroHttp(401, 'Cliente não identificado.');
      }
      return await handler(req, res);
    } catch (erro) {
      if (!erro.status) {
        console.error(erro);
      }
      const status = erro.status || 500;
      const mensagem = erro.status
        ? erro.message
        : 'Erro ao consultar ou cadastrar meta.';
      return res.status(status).json({ mensagem });
    }
  };
}

async function executarTransacao(trabalho, { snapshot = false } = {}) {
  const conexao = await database.pool.getConnection();
  try {
    if (snapshot) {
      await conexao.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    }
    await conexao.beginTransaction();
    const consultar = async (sql, parametros = []) => {
      const [linhas] = await conexao.execute(sql, parametros);
      return linhas;
    };
    const resultado = await trabalho(consultar);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function buscarAmostraDoCliente(consultar, req, bloquearLinha = false) {
  const idCanavial = req.query.canavial;
  const idAmostra = req.query.amostra;

  if (!idPositivo(idCanavial) || !idPositivo(idAmostra)) {
    throw erroHttp(400, 'Informe canavial e tratamento válidos.');
  }

  const clausulaLock = bloquearLinha ? 'FOR UPDATE' : '';
  const linhas = await consultar(
    `SELECT a.id, a.fk_canavial, a.fk_insumo, a.nome,
            a.dtCicloInit, IFNULL(i.nome, 'Grupo de controle') AS insumo
     FROM amostra a
     JOIN canavial ca ON ca.id = a.fk_canavial
     LEFT JOIN insumo i ON i.id = a.fk_insumo
     WHERE ca.id = ? AND a.id = ? AND ca.fk_cliente = ? AND ca.ativo = 1
       AND (a.fk_insumo IS NULL OR i.fk_cliente = ca.fk_cliente)
     ${clausulaLock}`,
    [Number(idCanavial), Number(idAmostra), req.usuario.idCliente]
  );

  if (!linhas.length) {
    throw erroHttp(404, 'Tratamento não encontrado neste canavial.');
  }
  return linhas[0];
}

function validarDadosNovaMeta(corpo) {
  const alturaMeta = Number(corpo?.alturaMeta);
  const dataLimite = corpo?.dataLimite;

  const temUmaCasaDecimal = Math.abs(alturaMeta * 10 - Math.round(alturaMeta * 10)) <= 1e-7;
  const alturaValida =
    Number.isFinite(alturaMeta) && alturaMeta > 0 && alturaMeta <= 99999.9 && temUmaCasaDecimal;

  const formatoDataValido = typeof dataLimite === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dataLimite);
  const dataObj = formatoDataValido ? new Date(`${dataLimite}T00:00:00Z`) : null;
  const dataValida =
    dataObj !== null &&
    Number.isFinite(dataObj.getTime()) &&
    dataObj.toISOString().slice(0, 10) === dataLimite;

  if (!alturaValida || !dataValida) {
    throw erroHttp(400, 'Informe altura positiva (uma casa decimal) e data limite válida.');
  }

  return { alturaMeta, dataLimite };
}

async function obterTimestampAgoraBanco(consultar) {
  const linhas = await consultar('SELECT UNIX_TIMESTAMP(NOW()) AS agora');
  return Number(linhas[0].agora);
}

async function detectarModoSimulado(consultar, idAmostra) {
  const linhas = await consultar(
    'SELECT COUNT(*) AS total FROM colmo WHERE fk_amostra = ? AND ativo = 1 AND simulado = 0',
    [idAmostra]
  );
  return Number(linhas[0].total) > 0 ? 0 : 1;
}

async function buscarUltimasLeituras(consultar, idAmostra, simulado, timestampRef, idMeta = null) {
  // LEFT JOIN mantém colmos sem leitura, para medir cobertura corretamente.
  return consultar(
    `SELECT c.id, l.altura, UNIX_TIMESTAMP(l.dtLeitura) AS ts, c.ativo
     FROM colmo c
     LEFT JOIN leitura l ON l.id = (
       SELECT l2.id FROM leitura l2
       WHERE l2.fk_colmo = c.id AND l2.dtLeitura <= FROM_UNIXTIME(?)
       ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
     )
     WHERE c.fk_amostra = ? AND c.simulado = ?
       AND ((? IS NULL AND c.ativo = 1) OR EXISTS (
         SELECT 1 FROM meta_colmo mc WHERE mc.fk_meta = ? AND mc.fk_colmo = c.id
       ))
     ORDER BY c.id`,
    [timestampRef, idAmostra, simulado, idMeta, idMeta]
  );
}

function filtrarLeiturasRecentes(linhas, timestampRef) {
  return linhas.filter((linha) => {
    const ts = Number(linha.ts);
    const altura = Number(linha.altura);
    return (
      linha.altura !== null &&
      linha.ts !== null &&
      ts >= timestampRef - SILENCIO &&
      ts <= timestampRef &&
      altura >= 0
    );
  });
}

function montarAvisosPainel({ totalColmos, qtdValidos, metricas }) {
  const avisos = [];
  if (totalColmos === 0 || qtdValidos < totalColmos) {
    avisos.push('Cobertura de leituras insuficiente na referência.');
  }
  if (metricas?.status === 'ABAIXO') {
    avisos.push('Crescimento abaixo do planejamento.');
  }
  if (metricas?.status === 'PRAZO_VENCIDO') {
    avisos.push('Prazo encerrado sem atingir a meta.');
  }
  if (metricas?.projetada != null && metricas.restantes > 0 && metricas.projetada < metricas.alvo) {
    avisos.push('Projeção abaixo da altura desejada.');
  }
  return avisos;
}

const tratamentos = protegerRota(async (req, res) => {
  if (!idPositivo(req.query.canavial)) {
    throw erroHttp(400, 'Informe o canavial.');
  }

  const linhas = await database.executar(
    `SELECT idAmostra AS id, amostra, idInsumo, insumo
     FROM vw_dash_tratamentos
     WHERE idCanavial = ? AND idCliente = ? AND insumoAtivo = 1
     ORDER BY idInsumo IS NULL, insumo, idAmostra`,
    [Number(req.query.canavial), req.usuario.idCliente]
  );

  // ID da amostra, não do insumo: diferencia experimentos do mesmo produto.
  return res.json(linhas);
});

const cadastrarMeta = protegerRota(async (req, res) => {
  if (!podeEditar(req.usuario) || !idPositivo(req.usuario.idUsuario)) {
    throw erroHttp(403, 'Somente ADMIN e GESTOR podem cadastrar metas.');
  }

  const { alturaMeta: alvo, dataLimite } = validarDadosNovaMeta(req.body);

  const resultado = await executarTransacao(async (q) => {
    const amostra = await buscarAmostraDoCliente(q, req, true);
    const agora = await obterTimestampAgoraBanco(q);

    const linhasLimite = await q("SELECT UNIX_TIMESTAMP(CONCAT(?, ' 23:59:59')) AS limite", [
      dataLimite
    ]);
    const prazo = Number(linhasLimite[0].limite);

    if (!prazo || prazo - agora < DIA) {
      throw erroHttp(400, 'O prazo precisa ser de pelo menos 24 horas.');
    }

    const simulado = await detectarModoSimulado(q, amostra.id);
    const colmos = await buscarUltimasLeituras(q, amostra.id, simulado, agora);
    const validos = filtrarLeiturasRecentes(colmos, agora);

    if (!colmos.length || validos.length !== colmos.length) {
      throw erroHttp(409, 'Todos os colmos do grupo precisam de uma leitura recente para iniciar a meta.');
    }

    const alturaInicial = Math.round(media(validos.map((r) => r.altura)) * 1000) / 1000;
    if (alvo <= alturaInicial) {
      throw erroHttp(400, 'A meta precisa ser maior que a altura média inicial.');
    }

    await q("UPDATE meta SET status = 'SUBSTITUIDA' WHERE fk_amostra = ? AND status = 'VIGENTE'", [
      amostra.id
    ]);

    const insercaoMeta = await q(
      `INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta, dtInicio, dtLimite, simulado)
       VALUES (?, ?, ?, ?, FROM_UNIXTIME(?), FROM_UNIXTIME(?), ?)`,
      [amostra.id, req.usuario.idUsuario, alturaInicial, alvo, agora, prazo, simulado]
    );

    const placeholders = validos.map(() => '(?, ?, ?)').join(',');
    const valoresMetaColmo = validos.flatMap((colmo) => [
      insercaoMeta.insertId,
      colmo.id,
      colmo.altura
    ]);

    await q(
      `INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial) VALUES ${placeholders}`,
      valoresMetaColmo
    );

    return { id: insercaoMeta.insertId, alturaInicial };
  });

  return res.status(201).json(resultado);
});

// A consulta ao painel utiliza as views da migração SQL. O cadastro da meta
// permanece transacional e consulta as tabelas diretamente para validar a coorte.
const painel = protegerRota(async (req, res) => {
  if (!idPositivo(req.query.canavial) || !idPositivo(req.query.amostra)) {
    throw erroHttp(400, 'Informe canavial e tratamento válidos.');
  }

  const parametros = [
    req.usuario.idCliente,
    Number(req.query.canavial),
    Number(req.query.amostra)
  ];
  const filtro = 'WHERE idCliente = ? AND idCanavial = ? AND idAmostra = ?';

  // Snapshot consistente das tabelas durante a leitura do painel.
  const respostaPainel = await executarTransacao(async (q) => {
    const [kpis] = await q(
      `SELECT *,
              UNIX_TIMESTAMP(agora) AS agoraTs,
              UNIX_TIMESTAMP(referencia) AS refTs,
              UNIX_TIMESTAMP(dtInicio) AS inicioTs,
              UNIX_TIMESTAMP(dtLimite) AS limiteTs,
              DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite
       FROM vw_dash_kpis ${filtro}`,
      parametros
    );

    if (!kpis) {
      throw erroHttp(404, 'Tratamento não encontrado neste canavial.');
    }

    const agora = Number(kpis.agoraTs);
    const ref = Number(kpis.refTs);
    const totalColmos = Number(kpis.totalColmos);

    const meta =
      kpis.idMeta === null
        ? null
        : {
            id: kpis.idMeta,
            alturaInicial: kpis.alturaInicial,
            alturaMeta: kpis.alturaMeta,
            inicio: Number(kpis.inicioTs),
            limite: Number(kpis.limiteTs)
          };

    const colmos = await q(
      `SELECT idColmo AS id, altura, ts FROM vw_dash_ultimas_leituras ${filtro}`,
      parametros
    );
    const validos = filtrarLeiturasRecentes(colmos, ref);

    const idadeMaxOk =
      paraNumeroOuNulo(kpis.idadeMaxSegundos) !== null &&
      Number(kpis.idadeMaxSegundos) <= SILENCIO;

    const alturaAtual =
      totalColmos > 0 &&
      validos.length === totalColmos &&
      Number(kpis.colmosValidos) === totalColmos &&
      idadeMaxOk
        ? paraNumeroOuNulo(kpis.alturaAtual)
        : null;

    const historico = await q(
      `SELECT ts, alturaMedia AS altura FROM vw_dash_evolucao ${filtro} AND ts <= ? ORDER BY ts`,
      [...parametros, ref]
    );
    const pontos = historico.map((ponto) => ({
      ts: Number(ponto.ts),
      altura: Number(ponto.altura)
    }));

    const barras = await q(
      `SELECT inicio, fim, dias, ritmo FROM vw_dash_ritmo_diario ${filtro} AND fim <= ? ORDER BY fim`,
      [...parametros, ref]
    );
    const intervalosMedidos = barras.map((barra) => ({
      inicio: Number(barra.inicio),
      fim: Number(barra.fim),
      dias: Number(barra.dias),
      ritmo: Number(barra.ritmo)
    }));

    // A view fornece os pontos diários; acrescente o snapshot atual, se novo.
    if (alturaAtual !== null) {
      const ultimoTs = Math.max(...validos.map((linha) => Number(linha.ts)));
      const pontoAnterior = pontos[pontos.length - 1];
      if (!pontoAnterior || ultimoTs > pontoAnterior.ts) {
        const novoPonto = { ts: ultimoTs, altura: alturaAtual };
        if (pontoAnterior) {
          intervalosMedidos.push(...intervalos([pontoAnterior, novoPonto]));
        }
        pontos.push(novoPonto);
      }
    }

    const metricas = calcular(meta, alturaAtual, agora, ref);

    // Use as fórmulas da view, respeitando a cobertura e SILENCIO_MIN.
    // A função pura mantém as regras de classificação e projeção da API.
    if (metricas) {
      metricas.esperado = paraNumeroOuNulo(kpis.progressoEsperado);
      metricas.necessario = paraNumeroOuNulo(kpis.ritmoPlanejado);
      if (alturaAtual !== null) {
        metricas.progresso = paraNumeroOuNulo(kpis.progressoMeta);
        metricas.ritmo = paraNumeroOuNulo(kpis.ritmoDiario);
        metricas.desvio = metricas.progresso - metricas.esperado;
      }
    }

    const ritmoSemMeta =
      !meta && alturaAtual !== null && pontos.length > 1 && ref - pontos[0].ts >= DIA
        ? (alturaAtual - pontos[0].altura) / ((ref - pontos[0].ts) / DIA)
        : null;

    const controleValido =
      paraNumeroOuNulo(kpis.alturaControle) !== null &&
      paraNumeroOuNulo(kpis.controleIdadeMaxSegundos) !== null &&
      Number(kpis.controleIdadeMaxSegundos) <= SILENCIO &&
      paraNumeroOuNulo(kpis.alturaControleInicial) !== null &&
      paraNumeroOuNulo(kpis.controleInicialIdadeSegundos) !== null &&
      Number(kpis.controleInicialIdadeSegundos) <= SILENCIO;

    const alertas = await q(
      `SELECT id, tipo, mensagem, dtGerado, identificacao
       FROM vw_dash_alertas ${filtro} ORDER BY dtGerado DESC`,
      parametros
    );

    const avisos = montarAvisosPainel({
      totalColmos,
      qtdValidos: validos.length,
      metricas
    });

    return {
      grupo: {
        id: kpis.idAmostra,
        nome: kpis.amostra,
        insumo: kpis.insumo,
        controle: kpis.idInsumo === null
      },
      meta: meta
        ? { id: meta.id, dataLimite: kpis.dataLimite, inicio: meta.inicio, limite: meta.limite }
        : null,
      metricas,
      alturaAtual,
      ritmoSemMeta,
      ganhoSobreControle:
        alturaAtual === null || !controleValido ? null : paraNumeroOuNulo(kpis.ganhoSobreControle),
      cobertura: { medidos: validos.length, total: totalColmos },
      simulado: Boolean(Number(kpis.simulado)),
      referencia: ref,
      pontos,
      intervalos: intervalosMedidos,
      alertas,
      avisos,
      ultimaLeitura: paraNumeroOuNulo(kpis.ultimaLeituraTs),
      podeEditar: podeEditar(req.usuario)
    };
  }, { snapshot: true });

  return res.json(respostaPainel);
});

module.exports = { tratamentos, painel, cadastrarMeta };