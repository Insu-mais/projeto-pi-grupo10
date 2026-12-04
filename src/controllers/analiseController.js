const db = require('../database/config');
const { cv, media, comparar } = require('./analiseCalculos');
const { idPositivo, erroHttp } = require('../utils/validacoes');

const TEMPO_SILENCIO_SEGUNDOS = Math.max(1, Number(process.env.SILENCIO_MIN) || 60) * 60;

const paraNumeroOuNulo = (valor) =>
  valor === null || valor === undefined ? null : Number(valor);

function leiturasRecentesValidas(linhas) {
  return linhas.filter((linha) => {
    const altura = Number(linha.altura);
    const idade = Number(linha.idade);
    return (
      linha.altura !== null &&
      Number.isFinite(altura) &&
      altura >= 0 &&
      linha.idade !== null &&
      Number.isFinite(idade) &&
      idade >= 0 &&
      idade <= TEMPO_SILENCIO_SEGUNDOS
    );
  });
}

function protegerRota(handler) {
  return async (req, res) => {
    try {
      if (!idPositivo(req.usuario?.idCliente)) {
        throw erroHttp(401, 'Sessão inválida.');
      }
      await handler(req, res);
    } catch (erro) {
      if (!erro.status) {
        console.error(erro);
      }
      const status = erro.status || 500;
      const mensagem = erro.status ? erro.message : 'Não foi possível consultar os dados.';
      res.status(status).json({ mensagem });
    }
  };
}

async function executarEmSnapshot(trabalho) {
  const conexao = await db.pool.getConnection();
  try {
    await conexao.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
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

const comparacao = protegerRota(async (req, res) => {
  if (!idPositivo(req.query.canavial)) {
    throw erroHttp(400, 'Informe o canavial.');
  }

  const idCliente = Number(req.usuario.idCliente);
  const idCanavial = Number(req.query.canavial);
  const filtrosBase = [idCliente, idCanavial];

  const resultado = await executarEmSnapshot(async (q) => {
    const canavialExiste = await q(
      'SELECT id FROM canavial WHERE fk_cliente = ? AND id = ? AND ativo = 1',
      filtrosBase
    );
    if (!canavialExiste.length) {
      throw erroHttp(404, 'Canavial não encontrado.');
    }

    const grupos = await q(
      `SELECT idAmostra AS id, amostra AS nome, idInsumo, insumo,
              DATE_FORMAT(dtCicloInit, '%Y-%m-%d') AS ciclo, modoPadrao AS simulado
       FROM vw_dash_tratamentos
       WHERE idCliente = ? AND idCanavial = ? AND insumoAtivo = 1
       ORDER BY dtCicloInit DESC, insumo, idAmostra`,
      filtrosBase
    );

    const ciclosDisponiveis = [...new Set(grupos.map((g) => g.ciclo))];
    const cicloSelecionado = req.query.ciclo || ciclosDisponiveis[0] || null;
    if (cicloSelecionado && !ciclosDisponiveis.includes(cicloSelecionado)) {
      throw erroHttp(400, 'Ciclo não encontrado.');
    }

    const modosDisponiveis = [
      ...new Set(grupos.filter((g) => g.ciclo === cicloSelecionado).map((g) => Number(g.simulado)))
    ].sort();

    const modoSelecionado =
      req.query.modo === undefined ? (modosDisponiveis[0] ?? 0) : Number(req.query.modo);

    if (![0, 1].includes(modoSelecionado) || (modosDisponiveis.length && !modosDisponiveis.includes(modoSelecionado))) {
      throw erroHttp(400, 'Modo de dados inválido.');
    }

    const gruposDoCicloEModo = grupos.filter(
      (g) => g.ciclo === cicloSelecionado && Number(g.simulado) === modoSelecionado
    );

    if (!gruposDoCicloEModo.length) {
      return {
        ciclos: ciclosDisponiveis,
        ciclo: cicloSelecionado,
        modos: modosDisponiveis,
        modo: modoSelecionado,
        grupos: [],
        inicio: null,
        fim: null
      };
    }

    // Coorte atual e mesmo ciclo/modo: uma leitura por colmo por dia, cobertura integral.
    const pontos = await q(
      `WITH coorte AS (
         SELECT t.idAmostra, c.id
         FROM vw_dash_tratamentos t
         JOIN colmo c ON c.fk_amostra = t.idAmostra AND c.ativo = 1 AND c.simulado = t.modoPadrao
         WHERE t.idCliente = ? AND t.idCanavial = ? AND t.dtCicloInit = ? AND t.modoPadrao = ? AND t.insumoAtivo = 1
       ),
       porDia AS (
         SELECT c.idAmostra, c.id, DATE(l.dtLeitura) AS dia, l.altura,
                ROW_NUMBER() OVER(PARTITION BY c.id, DATE(l.dtLeitura) ORDER BY l.dtLeitura DESC, l.id DESC) AS rn
         FROM coorte c
         JOIN leitura l ON l.fk_colmo = c.id
         WHERE l.dtLeitura >= ? AND l.dtLeitura <= NOW()
       ),
       totais AS (
         SELECT idAmostra, COUNT(*) AS total FROM coorte GROUP BY idAmostra
       )
       SELECT p.idAmostra, DATE_FORMAT(p.dia, '%Y-%m-%d') AS dia, AVG(p.altura) AS altura, COUNT(*) AS medidos
       FROM porDia p
       JOIN totais t ON t.idAmostra = p.idAmostra
       WHERE p.rn = 1 AND p.altura >= 0
       GROUP BY p.idAmostra, p.dia, t.total
       HAVING COUNT(*) = t.total
       ORDER BY p.dia`,
      [...filtrosBase, cicloSelecionado, modoSelecionado, cicloSelecionado]
    );

    const leiturasAtuais = await q(
      `SELECT t.idAmostra, c.id, l.altura, TIMESTAMPDIFF(SECOND, l.dtLeitura, NOW()) AS idade
       FROM vw_dash_tratamentos t
       JOIN colmo c ON c.fk_amostra = t.idAmostra AND c.ativo = 1 AND c.simulado = t.modoPadrao
       LEFT JOIN leitura l ON l.id = (
         SELECT l2.id FROM leitura l2
         WHERE l2.fk_colmo = c.id AND l2.dtLeitura BETWEEN t.dtCicloInit AND NOW()
         ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
       )
       WHERE t.idCliente = ? AND t.idCanavial = ? AND t.dtCicloInit = ? AND t.modoPadrao = ? AND t.insumoAtivo = 1`,
      [...filtrosBase, cicloSelecionado, modoSelecionado]
    );

    const metas = await q(
      `SELECT idAmostra, simulado, progressoMeta, totalColmos, colmosValidos, idadeMaxSegundos
       FROM vw_dash_kpis
       WHERE idCliente = ? AND idCanavial = ? AND dtCicloInit = ?`,
      [...filtrosBase, cicloSelecionado]
    );

    for (const grupo of gruposDoCicloEModo) {
      const colmosDoGrupo = leiturasAtuais.filter((item) => Number(item.idAmostra) === Number(grupo.id));
      const colmosValidos = leiturasRecentesValidas(colmosDoGrupo);

      grupo.cv =
        colmosDoGrupo.length === colmosValidos.length
          ? cv(colmosValidos.map((item) => Number(item.altura)))
          : null;

      grupo.cobertura = {
        total: colmosDoGrupo.length,
        medidos: colmosValidos.length
      };

      const metaGrupo = metas.find((item) => Number(item.idAmostra) === Number(grupo.id));
      const metaValida =
        metaGrupo &&
        Number(metaGrupo.simulado) === modoSelecionado &&
        Number(metaGrupo.totalColmos) > 0 &&
        Number(metaGrupo.totalColmos) === Number(metaGrupo.colmosValidos) &&
        metaGrupo.idadeMaxSegundos !== null &&
        Number(metaGrupo.idadeMaxSegundos) <= TEMPO_SILENCIO_SEGUNDOS;

      grupo.progresso = metaValida ? paraNumeroOuNulo(metaGrupo.progressoMeta) : null;
    }

    return {
      ciclos: ciclosDisponiveis,
      ciclo: cicloSelecionado,
      modos: modosDisponiveis,
      modo: modoSelecionado,
      ...comparar(gruposDoCicloEModo, pontos, cicloSelecionado, modoSelecionado)
    };
  });

  res.json(resultado);
});

const detalhes = protegerRota(async (req, res) => {
  if (!idPositivo(req.query.canavial) || !idPositivo(req.query.amostra)) {
    throw erroHttp(400, 'Informe o tratamento.');
  }

  const parametros = [
    Number(req.usuario.idCliente),
    Number(req.query.canavial),
    Number(req.query.amostra)
  ];

  const resultado = await executarEmSnapshot(async (q) => {
    const [tratamento] = await q(
      `SELECT idAmostra AS id, amostra AS nome, insumo, simulado, idMeta, alturaMeta,
              UNIX_TIMESTAMP(referencia) AS referencia
       FROM vw_dash_contexto
       WHERE idCliente = ? AND idCanavial = ? AND idAmostra = ?`,
      parametros
    );
    if (!tratamento) {
      throw erroHttp(404, 'Tratamento não encontrado.');
    }

    const linhasColmos = await q(
      `SELECT v.idColmo AS id, c.identificacao, v.altura, v.ts, v.idadeSegundos AS idade,
              c.ativo, mc.alturaInicial
       FROM vw_dash_ultimas_leituras v
       JOIN colmo c ON c.id = v.idColmo
       LEFT JOIN meta_colmo mc ON mc.fk_meta = v.idMeta AND mc.fk_colmo = c.id
       WHERE v.idCliente = ? AND v.idCanavial = ? AND v.idAmostra = ?
       ORDER BY c.identificacao`,
      parametros
    );

    const colmosRecentes = leiturasRecentesValidas(linhasColmos);
    const amostraCompleta = linhasColmos.length > 0 && colmosRecentes.length === linhasColmos.length;
    const alturasRecentes = colmosRecentes.map((item) => Number(item.altura));

    const historicoMetas = await q(
      `SELECT m.id, m.alturaInicial, m.alturaMeta,
              DATE_FORMAT(m.dtInicio, '%Y-%m-%d %H:%i') AS inicio,
              DATE_FORMAT(m.dtLimite, '%Y-%m-%d %H:%i') AS limite,
              m.status, m.simulado
       FROM meta m
       JOIN amostra a ON a.id = m.fk_amostra
       JOIN canavial ca ON ca.id = a.fk_canavial
       WHERE ca.fk_cliente = ? AND ca.id = ? AND a.id = ?
       ORDER BY m.dtInicio DESC, m.id DESC`,
      parametros
    );

    const possuiMeta = tratamento.idMeta !== null;
    const todosTemAlturaInicial = colmosRecentes.every((item) => item.alturaInicial !== null);

    return {
      grupo: tratamento,
      colmos: linhasColmos.map((item) => ({
        ...item,
        altura: paraNumeroOuNulo(item.altura),
        recente: colmosRecentes.includes(item)
      })),
      altura: amostraCompleta ? media(alturasRecentes) : null,
      cv: amostraCompleta ? cv(alturasRecentes) : null,
      crescimento:
        amostraCompleta && possuiMeta && todosTemAlturaInicial
          ? media(colmosRecentes.map((item) => Number(item.altura) - Number(item.alturaInicial)))
          : null,
      atingiram:
        amostraCompleta && possuiMeta
          ? alturasRecentes.filter((valor) => valor >= Number(tratamento.alturaMeta)).length
          : null,
      historico: historicoMetas,
      referencia: Number(tratamento.referencia)
    };
  });

  res.json(resultado);
});

module.exports = { comparacao, detalhes };