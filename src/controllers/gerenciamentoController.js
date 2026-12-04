const db = require('../database/config');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const {
  erroHttp,
  idPositivo,
  texto,
  decimalPositivaUmaCasa,
  dataISO,
  bool01
} = require('../utils/validacoes');

const scryptAsync = promisify(crypto.scrypt);

const TIPOS_PERMITIDOS = ['canaviais', 'insumos', 'amostras', 'colmos', 'metas', 'usuarios'];
const PERFIS_VALIDOS = ['ADMIN', 'GESTOR', 'ANALISTA'];
const STATUS_AMOSTRA_VALIDOS = ['EM_ANDAMENTO', 'ENCERRADA'];

const TABELA_POR_TIPO = {
  canaviais: 'canavial',
  insumos: 'insumo',
  amostras: 'amostra',
  colmos: 'colmo',
  usuarios: 'usuario'
};

const CONSULTAS_LISTAGEM = {
  canaviais: 'SELECT id, nome, metaAltura, ativo FROM canavial WHERE fk_cliente = ? ORDER BY nome',
  insumos: 'SELECT id, nome, tipo, descricao, ativo FROM insumo WHERE fk_cliente = ? ORDER BY nome',
  amostras: `SELECT a.id, a.nome, a.fk_canavial, a.fk_insumo,
                    DATE_FORMAT(a.dtCicloInit, '%Y-%m-%d') AS dtCicloInit,
                    a.status, ca.nome AS canavial, COALESCE(i.nome, 'Controle') AS insumo
             FROM amostra a
             JOIN canavial ca ON ca.id = a.fk_canavial
             LEFT JOIN insumo i ON i.id = a.fk_insumo
             WHERE ca.fk_cliente=? 
             ORDER BY a.nome`,
  colmos: `SELECT c.id, c.identificacao, c.fk_amostra, c.distanciaSolo,
                   c.ativo, c.simulado, a.nome AS amostra
            FROM colmo c
            JOIN amostra a ON a.id = c.fk_amostra
            JOIN canavial ca ON ca.id = a.fk_canavial
            WHERE ca.fk_cliente=? 
            ORDER BY c.identificacao`,
  metas: `SELECT m.id, a.nome, ca.nome AS canavial, ca.id AS fk_canavial, a.id AS fk_amostra,
                  m.alturaInicial, m.alturaMeta, DATE_FORMAT(m.dtLimite, '%Y-%m-%d') AS dtLimite,
                  m.status, m.simulado
           FROM meta m
           JOIN amostra a ON a.id = m.fk_amostra
           JOIN canavial ca ON ca.id = a.fk_canavial
           WHERE ca.fk_cliente=? 
           ORDER BY m.dtInicio DESC`,
  usuarios: 'SELECT id, nome, email, perfil, ativo FROM usuario WHERE fk_cliente = ? ORDER BY nome'
};

function protegerRota(handler, exigeEscrita = false) {
  return async (req, res) => {
    try {
      const usuario = req.usuario || {};
      const tipo = req.params.tipo;

      if (!idPositivo(usuario.idCliente) || !idPositivo(usuario.idUsuario)) {
        throw erroHttp(401, 'Sessão inválida.');
      }
      if (!TIPOS_PERMITIDOS.includes(tipo)) {
        throw erroHttp(404, 'Módulo não encontrado.');
      }

      const ehAdmin = usuario.perfil === 'ADMIN';
      const podeEscrever = ['ADMIN', 'GESTOR'].includes(usuario.perfil);
      if ((tipo === 'usuarios' && !ehAdmin) || (exigeEscrita && !podeEscrever)) {
        throw erroHttp(403, 'Permissão insuficiente.');
      }

      await handler(req, res, tipo, usuario);
    } catch (erro) {
      if (!erro.status) {
        console.error(erro.code || erro.message);
      }
      const duplicado = erro.code === 'ER_DUP_ENTRY';
      const status = erro.status || (duplicado ? 409 : 500);
      const mensagem = erro.status
        ? erro.message
        : duplicado
          ? 'Registro duplicado.'
          : 'Não foi possível concluir a operação.';
      res.status(status).json({ mensagem });
    }
  };
}

async function executarEmTransacao(trabalho) {
  const conexao = await db.pool.getConnection();
  try {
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

async function validarPertenceAoCliente(consultar, tipo, idRegistro, idCliente, apenasAtivo = false) {
  if (!idPositivo(idRegistro)) {
    throw erroHttp(400, 'Seleção inválida.');
  }

  const filtroAtivo = {
    canaviais: apenasAtivo ? ' AND ativo = 1' : '',
    insumos: apenasAtivo ? ' AND ativo = 1' : '',
    amostras: apenasAtivo ? " AND ca.ativo = 1 AND a.status = 'EM_ANDAMENTO'" : '',
    colmos: '',
    usuarios: ''
  };

  const consultasPosse = {
    canaviais: `SELECT id FROM canavial WHERE id = ? AND fk_cliente = ?${filtroAtivo.canaviais}`,
    insumos: `SELECT id FROM insumo WHERE id = ? AND fk_cliente = ?${filtroAtivo.insumos}`,
    amostras: `SELECT a.id FROM amostra a JOIN canavial ca ON ca.id = a.fk_canavial WHERE a.id = ? AND ca.fk_cliente = ?${filtroAtivo.amostras}`,
    colmos: `SELECT c.id FROM colmo c JOIN amostra a ON a.id = c.fk_amostra JOIN canavial ca ON ca.id = a.fk_canavial WHERE c.id = ? AND ca.fk_cliente = ?`,
    usuarios: `SELECT id FROM usuario WHERE id = ? AND fk_cliente = ?`
  };

  const sql = `${consultasPosse[tipo]} FOR UPDATE`;
  const encontrados = await consultar(sql, [Number(idRegistro), idCliente]);
  if (!encontrados.length) {
    throw erroHttp(404, 'Registro não encontrado para este cliente.');
  }
  return Number(idRegistro);
}

async function criarRegistro(consultar, tipo, corpo, idCliente) {
  switch (tipo) {
    case 'canaviais':
      return consultar(
        'INSERT INTO canavial (fk_cliente, nome, metaAltura) VALUES (?, ?, ?)',
        [idCliente, texto(corpo.nome, 100), decimalPositivaUmaCasa(corpo.metaAltura)]
      );

    case 'insumos':
      return consultar(
        'INSERT INTO insumo (fk_cliente, nome, tipo, descricao) VALUES (?, ?, ?, ?)',
        [
          idCliente,
          texto(corpo.nome, 100),
          texto(corpo.tipo, 30),
          texto(corpo.descricao || '', 255, false)
        ]
      );

    case 'amostras': {
      const idCanavial = await validarPertenceAoCliente(consultar, 'canaviais', corpo.fk_canavial, idCliente, true);
      const idInsumo = corpo.fk_insumo
        ? await validarPertenceAoCliente(consultar, 'insumos', corpo.fk_insumo, idCliente, true)
        : null;
      return consultar(
        'INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit) VALUES (?, ?, ?, ?)',
        [idCanavial, idInsumo, texto(corpo.nome, 100), dataISO(corpo.dtCicloInit)]
      );
    }

    case 'colmos': {
      const idAmostra = await validarPertenceAoCliente(consultar, 'amostras', corpo.fk_amostra, idCliente, true);
      return consultar(
        'INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, simulado) VALUES (?, ?, ?, ?)',
        [
          idAmostra,
          texto(corpo.identificacao, 50),
          decimalPositivaUmaCasa(corpo.distanciaSolo),
          bool01(corpo.simulado ?? 0)
        ]
      );
    }

    case 'usuarios': {
      const email = texto(corpo.email, 255).toLowerCase();
      const senha = corpo.senha;
      const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const senhaValida = typeof senha === 'string' && senha.length >= 8 && senha.length <= 256;
      if (!emailValido || !senhaValida || !PERFIS_VALIDOS.includes(corpo.perfil)) {
        throw erroHttp(400, 'E-mail, senha ou perfil inválido.');
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hashBuffer = await scryptAsync(senha, salt, 64);
      const senhaHash = `scrypt:${salt}:${hashBuffer.toString('hex')}`;

      return consultar(
        'INSERT INTO usuario (fk_cliente, nome, email, senhaHash, perfil) VALUES (?, ?, ?, ?, ?)',
        [idCliente, texto(corpo.nome, 100), email, senhaHash, corpo.perfil]
      );
    }

    default:
      throw erroHttp(400, 'Cadastre metas pela visão geral do tratamento.');
  }
}

function montarDadosEdicao(tipo, corpo, idAlvo, idUsuarioLogado) {
  const dados = {};

  if (tipo === 'canaviais') {
    if ('nome' in corpo) dados.nome = texto(corpo.nome, 100);
    if ('metaAltura' in corpo) dados.metaAltura = decimalPositivaUmaCasa(corpo.metaAltura);
  }

  if (tipo === 'insumos') {
    if ('nome' in corpo) dados.nome = texto(corpo.nome, 100);
    if ('tipo' in corpo) dados.tipo = texto(corpo.tipo, 30);
    if ('descricao' in corpo) dados.descricao = texto(corpo.descricao, 255, false);
  }

  if (tipo === 'amostras') {
    if ('nome' in corpo) dados.nome = texto(corpo.nome, 100);
    if ('status' in corpo) {
      if (!STATUS_AMOSTRA_VALIDOS.includes(corpo.status)) {
        throw erroHttp(400, 'Status inválido.');
      }
      dados.status = corpo.status;
    }
  }

  if (tipo === 'colmos' && 'identificacao' in corpo) {
    dados.identificacao = texto(corpo.identificacao, 50);
  }

  if (tipo === 'usuarios') {
    if ('nome' in corpo) dados.nome = texto(corpo.nome, 100);
    if ('perfil' in corpo) {
      if (!PERFIS_VALIDOS.includes(corpo.perfil) || idAlvo === Number(idUsuarioLogado)) {
        throw erroHttp(400, 'Perfil inválido ou alteração da própria conta.');
      }
      dados.perfil = corpo.perfil;
    }
  }

  if (tipo !== 'amostras' && 'ativo' in corpo) {
    if (tipo === 'usuarios' && idAlvo === Number(idUsuarioLogado)) {
      throw erroHttp(400, 'Não desative a própria conta.');
    }
    dados.ativo = bool01(corpo.ativo);
  }

  return dados;
}

const listar = protegerRota(async (req, res, tipo, usuario) => {
  const registros = await db.executar(CONSULTAS_LISTAGEM[tipo], [usuario.idCliente]);
  res.json(registros);
});

const criar = protegerRota(async (req, res, tipo, usuario) => {
  const corpo = req.body || {};
  const resultado = await executarEmTransacao((q) =>
    criarRegistro(q, tipo, corpo, usuario.idCliente)
  );
  res.status(201).json({ id: resultado.insertId });
}, true);

const editar = protegerRota(async (req, res, tipo, usuario) => {
  const corpo = req.body || {};
  await executarEmTransacao(async (q) => {
    if (tipo === 'metas') {
      throw erroHttp(400, 'Substitua a meta pela visão geral.');
    }
    const idAlvo = await validarPertenceAoCliente(q, tipo, req.params.id, usuario.idCliente);
    const dados = montarDadosEdicao(tipo, corpo, idAlvo, usuario.idUsuario);
    const colunas = Object.keys(dados);
    if (!colunas.length) {
      throw erroHttp(400, 'Nenhum campo editável informado.');
    }

    const tabela = TABELA_POR_TIPO[tipo];
    const setClausula = colunas.map((coluna) => `${coluna} = ?`).join(', ');
    await q(`UPDATE ${tabela} SET ${setClausula} WHERE id = ?`, [...Object.values(dados), idAlvo]);
  });
  res.json({ ok: true });
}, true);

module.exports = { listar, criar, editar };
