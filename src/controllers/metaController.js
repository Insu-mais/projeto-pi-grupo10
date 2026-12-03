const database = require('../database/config');
const { calcular, media, intervalos, DIA } = require('./metaCalculos');
const SILENCIO = Math.max(1, Number(process.env.SILENCIO_MIN) || 60) * 60;
const idValido = v => /^\d+$/.test(String(v)) && Number.isSafeInteger(Number(v)) && Number(v) > 0;
const erro = (status, mensagem) => Object.assign(new Error(mensagem), { status });
const executar = (sql, args = []) => database.executar(sql, args);
const deConexao = conn => async (sql, args = []) => (await conn.execute(sql, args))[0];
const podeEditar = u => ['ADMIN', 'GESTOR'].includes(String(u.perfil || '').toUpperCase());

function proteger(fn) {
    return async (req, res) => {
        try {
            if (!req.usuario || !idValido(req.usuario.idCliente)) throw erro(401, 'Cliente não identificado.');
            return await fn(req, res);
        } catch (e) {
            if (!e.status) console.error(e);
            return res.status(e.status || 500).json({ mensagem: e.status ? e.message : 'Erro ao consultar ou cadastrar meta.' });
        }
    };
}

async function amostraDoCliente(q, req, bloquear = false) {
    const canavial = req.query.canavial;
    const amostra = req.query.amostra;
    if (!idValido(canavial) || !idValido(amostra)) throw erro(400, 'Informe canavial e tratamento válidos.');
    const rows = await q(`SELECT a.id, a.fk_canavial, a.fk_insumo, a.nome,
            a.dtCicloInit, IFNULL(i.nome, 'Grupo de controle') AS insumo
        FROM amostra a JOIN canavial ca ON ca.id = a.fk_canavial
        LEFT JOIN insumo i ON i.id = a.fk_insumo
        WHERE ca.id = ? AND a.id = ? AND ca.fk_cliente = ? AND ca.ativo = 1
        AND (a.fk_insumo IS NULL OR i.fk_cliente = ca.fk_cliente)
        ${bloquear ? 'FOR UPDATE' : ''}`, [Number(canavial), Number(amostra), req.usuario.idCliente]);
    if (!rows.length) throw erro(404, 'Tratamento não encontrado neste canavial.');
    return rows[0];
}

const tratamentos = proteger(async (req, res) => {
    if (!idValido(req.query.canavial)) throw erro(400, 'Informe o canavial.');
    const rows = await executar(`SELECT a.id, a.nome AS amostra, a.fk_insumo AS idInsumo,
        IFNULL(i.nome, 'Grupo de controle') AS insumo
        FROM amostra a JOIN canavial ca ON ca.id = a.fk_canavial
        LEFT JOIN insumo i ON i.id = a.fk_insumo
        WHERE ca.id = ? AND ca.fk_cliente = ? AND ca.ativo = 1
          AND (a.fk_insumo IS NULL OR (i.fk_cliente = ca.fk_cliente AND i.ativo = 1))
        ORDER BY a.fk_insumo IS NULL, i.nome, a.id`, [Number(req.query.canavial), req.usuario.idCliente]);
    // ID da amostra, não do insumo: diferencia experimentos do mesmo produto.
    return res.json(rows);
});

async function agoraBanco(q) {
    const r = await q('SELECT UNIX_TIMESTAMP(NOW()) AS agora');
    return Number(r[0].agora);
}

async function modo(q, amostra) {
    const r = await q(`SELECT COUNT(*) AS total FROM colmo WHERE fk_amostra = ? AND ativo = 1 AND simulado = 0`, [amostra]);
    return Number(r[0].total) > 0 ? 0 : 1;
}

async function ultimas(q, amostra, simulado, ref, metaId = null) {
    // LEFT JOIN mantém colmos sem leitura, para medir cobertura corretamente.
    return q(`SELECT c.id, l.altura, UNIX_TIMESTAMP(l.dtLeitura) AS ts, c.ativo
        FROM colmo c
        LEFT JOIN leitura l ON l.id = (
            SELECT l2.id FROM leitura l2 WHERE l2.fk_colmo = c.id
              AND l2.dtLeitura <= FROM_UNIXTIME(?)
            ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
        )
        WHERE c.fk_amostra = ? AND c.simulado = ?
        AND ((? IS NULL AND c.ativo = 1) OR EXISTS (
            SELECT 1 FROM meta_colmo mc WHERE mc.fk_meta = ? AND mc.fk_colmo = c.id
        )) ORDER BY c.id`, [ref, amostra, simulado, metaId, metaId]);
}
const recentes = (rows, ref) => rows.filter(r => r.altura !== null && r.ts !== null && Number(r.ts) >= ref - SILENCIO && Number(r.ts) <= ref && Number(r.altura) >= 0);

const cadastrarMeta = proteger(async (req, res) => {
    if (!podeEditar(req.usuario) || !idValido(req.usuario.idUsuario)) throw erro(403, 'Somente ADMIN e GESTOR podem cadastrar metas.');
    const alvo = Number(req.body && req.body.alturaMeta);
    const data = req.body && req.body.dataLimite;
    if (!Number.isFinite(alvo) || alvo <= 0 || alvo > 99999.9 || Math.abs(alvo * 10 - Math.round(alvo * 10)) > 1e-7 || typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erro(400, 'Informe altura positiva (uma casa decimal) e data limite válida.');
    const dt = new Date(data + 'T00:00:00Z');
    if (!Number.isFinite(dt.getTime()) || dt.toISOString().slice(0,10) !== data) throw erro(400, 'Data limite inválida.');
    const conn = await database.pool.getConnection();
    try {
        await conn.beginTransaction();
        const q = deConexao(conn);
        const a = await amostraDoCliente(q, req, true);
        const agora = await agoraBanco(q);
        const limite = await q("SELECT UNIX_TIMESTAMP(CONCAT(?, ' 23:59:59')) AS limite", [data]);
        const prazo = Number(limite[0].limite);
        if (!prazo || prazo - agora < DIA) throw erro(400, 'O prazo precisa ser de pelo menos 24 horas.');
        const simulado = await modo(q, a.id);
        const colmos = await ultimas(q, a.id, simulado, agora);
        const validos = recentes(colmos, agora);
        if (!colmos.length || validos.length !== colmos.length) throw erro(409, 'Todos os colmos do grupo precisam de uma leitura recente para iniciar a meta.');
        const inicial = Math.round(media(validos.map(r => r.altura)) * 1000) / 1000;
        if (alvo <= inicial) throw erro(400, 'A meta precisa ser maior que a altura média inicial.');
        await q("UPDATE meta SET status = 'SUBSTITUIDA' WHERE fk_amostra = ? AND status = 'VIGENTE'", [a.id]);
        const r = await q(`INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta, dtInicio, dtLimite, simulado)
          VALUES (?, ?, ?, ?, FROM_UNIXTIME(?), FROM_UNIXTIME(?), ?)`, [a.id, req.usuario.idUsuario, inicial, alvo, agora, prazo, simulado]);
        const placeholders = validos.map(() => '(?, ?, ?)').join(',');
        await q('INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial) VALUES ' + placeholders,
            validos.flatMap(c => [r.insertId, c.id, c.altura]));
        await conn.commit();
        return res.status(201).json({ id: r.insertId, alturaInicial: inicial });
    } catch (e) { await conn.rollback(); throw e; }
    finally { conn.release(); }
});

async function historico(q, a, simulado, inicio, ref, metaId, total) {
    if (!total) return [];
    const rows = await q(`WITH porDia AS (
        SELECT c.id, l.altura, UNIX_TIMESTAMP(l.dtLeitura) AS ts,
            DATE(l.dtLeitura) AS dia,
            ROW_NUMBER() OVER (PARTITION BY c.id, DATE(l.dtLeitura) ORDER BY l.dtLeitura DESC, l.id DESC) AS ordem
        FROM leitura l JOIN colmo c ON c.id = l.fk_colmo
        WHERE c.fk_amostra = ? AND c.simulado = ?
            AND l.dtLeitura BETWEEN FROM_UNIXTIME(?) AND FROM_UNIXTIME(?)
            AND l.altura >= 0
            AND ((? IS NULL AND c.ativo = 1) OR EXISTS (
                SELECT 1 FROM meta_colmo mc WHERE mc.fk_meta = ? AND mc.fk_colmo = c.id
            ))
        ) SELECT MAX(ts) AS ts, AVG(altura) AS altura, COUNT(*) AS medidos
        FROM porDia WHERE ordem = 1 GROUP BY dia ORDER BY dia`, [a.id, simulado, inicio, ref, metaId, metaId]);
    // Não tratar ausência de medições como zero nem mudar silenciosamente o grupo.
    return rows.filter(r => Number(r.medidos) === total).map(r => ({ ts: Number(r.ts), altura: Number(r.altura) }));
}

const painel = proteger(async (req, res) => {
    const a = await amostraDoCliente(executar, req);
    const agora = await agoraBanco(executar);
    const metas = await executar(`SELECT id, alturaInicial, alturaMeta, simulado,
        UNIX_TIMESTAMP(dtInicio) AS inicio, UNIX_TIMESTAMP(dtLimite) AS limite,
        DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite
        FROM meta WHERE fk_amostra = ? AND status = 'VIGENTE'`, [a.id]);
    const meta = metas[0] || null;
    const simulado = meta ? Number(meta.simulado) : await modo(executar, a.id);
    // Avaliar o cumprimento até o prazo; não contar crescimento posterior como sucesso no prazo.
    const ref = meta ? Math.min(agora, Number(meta.limite)) : agora;
    const colmos = await ultimas(executar, a.id, simulado, ref, meta ? meta.id : null);
    const validos = recentes(colmos, ref);
    const atual = colmos.length && validos.length === colmos.length ? media(validos.map(r => r.altura)) : null;
    const ciclo = await executar('SELECT UNIX_TIMESTAMP(dtCicloInit) AS inicio FROM amostra WHERE id = ?', [a.id]);
    const inicio = meta ? Number(meta.inicio) : Number(ciclo[0].inicio);
    let pontos = await historico(executar, a, simulado, inicio, ref, meta ? meta.id : null, colmos.length);
    if (meta) pontos = [{ ts: inicio, altura: Number(meta.alturaInicial) }, ...pontos.filter(p => p.ts > inicio)];
    // A leitura do momento é exibida apenas se todos os colmos tiverem cobertura.
    if (atual !== null && (!pontos.length || pontos[pontos.length-1].ts < ref)) {
        const ts = Math.max(...validos.map(r => Number(r.ts)));
        if (!pontos.length || ts > pontos[pontos.length-1].ts) pontos.push({ ts, altura: atual });
    }
    const metricas = calcular(meta, atual, agora, ref);
    const intervalosMedidos = intervalos(pontos);
    const ritmoSemMeta = !meta && atual !== null && pontos.length > 1 && ref - pontos[0].ts >= DIA
        ? (atual - pontos[0].altura) / ((ref - pontos[0].ts) / DIA) : null;
    // Controles do mesmo canavial, data de início do ciclo e tipo de dado.
    const controles = a.fk_insumo === null ? [] : await executar(`SELECT c.id, l.altura, UNIX_TIMESTAMP(l.dtLeitura) AS ts
        FROM colmo c JOIN amostra am ON am.id = c.fk_amostra
        LEFT JOIN leitura l ON l.id = (SELECT l2.id FROM leitura l2 WHERE l2.fk_colmo = c.id
            AND l2.dtLeitura <= FROM_UNIXTIME(?) ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1)
        WHERE am.fk_canavial = ? AND am.fk_insumo IS NULL
            AND am.dtCicloInit = (SELECT dtCicloInit FROM amostra WHERE id = ?)
            AND c.ativo = 1 AND c.simulado = ?`, [ref, a.fk_canavial, a.id, simulado]);
    const ctrlValidos = recentes(controles, ref);
    const controle = controles.length && ctrlValidos.length === controles.length ? media(ctrlValidos.map(r => r.altura)) : null;
    const alertas = await executar(`SELECT al.id, al.tipo, al.mensagem, al.dtGerado, c.identificacao
        FROM alerta al JOIN colmo c ON c.id = al.fk_colmo
        WHERE c.fk_amostra = ? AND al.status = 'ABERTO' ORDER BY al.dtGerado DESC`, [a.id]);
    return res.json({ grupo: { id: a.id, nome: a.nome, insumo: a.insumo, controle: a.fk_insumo === null },
        meta: meta ? { id: meta.id, dataLimite: meta.dataLimite, inicio: Number(meta.inicio), limite: Number(meta.limite) } : null,
        metricas, alturaAtual: atual, ritmoSemMeta, ganhoSobreControle: atual === null || controle === null ? null : atual - controle,
        cobertura: { medidos: validos.length, total: colmos.length }, simulado: Boolean(simulado), referencia: ref,
        pontos, intervalos: intervalosMedidos, alertas, podeEditar: podeEditar(req.usuario) });
});
module.exports = { tratamentos, painel, cadastrarMeta };
