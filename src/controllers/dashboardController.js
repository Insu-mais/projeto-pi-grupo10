var database = require('../database/config');

async function kpis(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        var canavial = Number(req.query.canavial) || null;
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });

        // valida canavial pertence ao cliente (se fornecido)
        if (canavial) {
            var rows = await database.executar('SELECT id, nome, metaAltura FROM canavial WHERE id = ? AND fk_cliente = ?', [canavial, idCliente]);
            if (!rows.length) return res.status(404).json({ mensagem: 'Canavial não encontrado para o cliente.' });
            var metaAltura = rows[0].metaAltura;
        } else {
            metaAltura = null;
        }

        // total colmos no canavial
        var totalColmos = 0;
        var colmosNaMeta = { atingiram: 0, total: 0 };
        var sensores = { comLeituraRecente: 0, total: 0 };
        var alertasAbertos = 0;
        var temDadosSimulados = false;
        var insumoLider = null;

        if (canavial) {
            var r = await database.executar(`SELECT COUNT(*) AS total FROM colmo c JOIN amostra a ON a.id = c.fk_amostra WHERE a.fk_canavial = ?`, [canavial]);
            totalColmos = r[0].total || 0;

            // últimos registros por colmo
            var lastRead = await database.executar(`
                SELECT
                    l.fk_colmo,
                    l.altura,
                    l.dtLeitura,
                    a.fk_insumo,
                    IFNULL(i.nome, 'Controle') AS insumoNome
                FROM leitura l
                JOIN (SELECT fk_colmo, MAX(dtLeitura) AS ultima FROM leitura GROUP BY fk_colmo) u
                    ON l.fk_colmo = u.fk_colmo AND l.dtLeitura = u.ultima
                JOIN colmo c ON c.id = l.fk_colmo
                JOIN amostra a ON a.id = c.fk_amostra
                LEFT JOIN insumo i ON i.id = a.fk_insumo
                WHERE a.fk_canavial = ?
            `, [canavial]);

            if (metaAltura !== null) {
                colmosNaMeta.total = totalColmos;
                colmosNaMeta.atingiram = lastRead.filter(x => parseFloat(x.altura) >= parseFloat(metaAltura)).length;
            }

            // KPI 1 — tratamento com maior ganho vs Controle (média das últimas leituras por insumo)
            var controleAlturas = lastRead.filter(x => x.fk_insumo === null).map(x => Number(x.altura)).filter(n => Number.isFinite(n));
            var controleMedia = controleAlturas.length ? (controleAlturas.reduce((a, b) => a + b, 0) / controleAlturas.length) : null;

            var porInsumo = {};
            lastRead.forEach(x => {
                if (x.fk_insumo === null) return; // ignora controle aqui (é referência)
                var key = x.fk_insumo;
                if (!porInsumo[key]) porInsumo[key] = { nome: x.insumoNome || `Insumo ${key}`, alturas: [] };
                var v = Number(x.altura);
                if (Number.isFinite(v)) porInsumo[key].alturas.push(v);
            });

            var tratamentos = Object.entries(porInsumo).map(([fkInsumo, info]) => {
                var media = info.alturas.length ? (info.alturas.reduce((a, b) => a + b, 0) / info.alturas.length) : null;
                return { fkInsumo, nome: info.nome, media };
            }).filter(x => x.media !== null);

            if (tratamentos.length) {
                if (controleMedia !== null) {
                    tratamentos.sort((a, b) => (b.media - controleMedia) - (a.media - controleMedia));
                    var top = tratamentos[0];
                    var ganhoCm = top.media - controleMedia;
                    insumoLider = { nome: top.nome, ganhoCm: Math.round(ganhoCm * 10) / 10 };
                } else {
                    // Sem controle: mostra o tratamento com maior altura média (sem ganho)
                    tratamentos.sort((a, b) => b.media - a.media);
                    var top = tratamentos[0];
                    insumoLider = { nome: top.nome, ganhoCm: null, semControle: true };
                }
            }

            // sensores: total ao vivo (ativo=1 e simulado=0)
            var sTot = await database.executar(`SELECT COUNT(*) AS total FROM colmo c JOIN amostra a ON a.id = c.fk_amostra WHERE a.fk_canavial = ? AND c.ativo = 1 AND c.simulado = 0`, [canavial]);
            sensores.total = sTot[0].total || 0;

            // com leitura recente (usar SILENCIO_MIN env)
            var silencio = Number(process.env.SILENCIO_MIN || 60);
            var sRec = await database.executar(`
                SELECT COUNT(DISTINCT l.fk_colmo) AS recentes
                FROM leitura l
                JOIN (SELECT fk_colmo, MAX(dtLeitura) AS ultima FROM leitura GROUP BY fk_colmo) u ON l.fk_colmo = u.fk_colmo AND l.dtLeitura = u.ultima
                WHERE l.dtLeitura >= DATE_SUB(NOW(), INTERVAL ? MINUTE) AND l.fk_colmo IN (SELECT c.id FROM colmo c JOIN amostra a ON a.id = c.fk_amostra WHERE a.fk_canavial = ? AND c.ativo = 1 AND c.simulado = 0)
            `, [silencio, canavial]);
            sensores.comLeituraRecente = sRec[0].recentes || 0;

            // alertas abertos
            var a = await database.executar(`
                SELECT COUNT(*) AS total FROM alerta al
                JOIN colmo c ON c.id = al.fk_colmo
                JOIN amostra am ON am.id = c.fk_amostra
                WHERE am.fk_canavial = ? AND al.status = 'ABERTO'
            `, [canavial]);
            alertasAbertos = a[0].total || 0;

            // tem dados simulados?
            var sim = await database.executar(`SELECT COUNT(*) AS total FROM colmo c JOIN amostra a ON a.id = c.fk_amostra WHERE a.fk_canavial = ? AND c.simulado = 1`, [canavial]);
            temDadosSimulados = (sim[0].total || 0) > 0;
        }

        var result = {
            insumoLider,
            semControle: false,
            colmosNaMeta: colmosNaMeta,
            alertasAbertos: alertasAbertos,
            sensores: sensores,
            temDadosSimulados: temDadosSimulados
        };

        // verifica se existe controle (amostra com fk_insumo IS NULL)
        if (canavial) {
            var ctrl = await database.executar(`SELECT COUNT(*) AS total FROM amostra WHERE fk_canavial = ? AND fk_insumo IS NULL`, [canavial]);
            result.semControle = (ctrl[0].total || 0) === 0;
        }

        return res.json(result);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao buscar KPIs' });
    }
}

async function evolucao(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        var canavial = Number(req.query.canavial) || null;
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });
        if (!canavial) return res.status(400).json({ mensagem: 'Informe canavial' });

        // verifica canavial pertence ao cliente
        var c = await database.executar('SELECT id, metaAltura FROM canavial WHERE id = ? AND fk_cliente = ?', [canavial, idCliente]);
        if (!c.length) return res.status(404).json({ mensagem: 'Canavial não encontrado para o cliente.' });
        var metaAltura = c[0].metaAltura;

        // consulta média por dia do ciclo por amostra/insumo
        var rows = await database.executar(`
            SELECT
                a.id AS amostraId,
                IFNULL(i.nome, 'Controle') AS insumoNome,
                DATEDIFF(DATE(l.dtLeitura), a.dtCicloInit) AS diaCiclo,
                ROUND(AVG(l.altura), 1) AS alturaMedia
            FROM leitura l
            JOIN colmo c ON c.id = l.fk_colmo
            JOIN amostra a ON a.id = c.fk_amostra
            LEFT JOIN insumo i ON i.id = a.fk_insumo
            WHERE a.fk_canavial = ?
            GROUP BY a.id, diaCiclo
            ORDER BY diaCiclo ASC
        `, [canavial]);

        // agrupar por insumoNome
        var seriesMap = {};
        rows.forEach(r => {
            var key = r.insumoNome || 'Controle';
            if (!seriesMap[key]) seriesMap[key] = { insumo: key, pontos: [] };
            seriesMap[key].pontos.push({ diaCiclo: Number(r.diaCiclo), altura: Number(r.alturaMedia) });
        });

        var series = Object.values(seriesMap);
        return res.json({ metaAltura: metaAltura, series: series });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao buscar evolução' });
    }
}

async function resumo(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        var canavial = Number(req.query.canavial) || null;
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });
        if (!canavial) return res.status(400).json({ mensagem: 'Informe canavial' });

        // Para cada amostra (por insumo) montar resumo
        var rows = await database.executar(`
            SELECT
                a.id AS amostraId,
                IFNULL(i.nome, 'Controle') AS insumoNome,
                COUNT(DISTINCT c.id) AS colmos
            FROM amostra a
            LEFT JOIN insumo i ON i.id = a.fk_insumo
            JOIN colmo c ON c.fk_amostra = a.id
            WHERE a.fk_canavial = ?
            GROUP BY a.id
        `, [canavial]);

        // buscar última leitura por colmo
        var lastRead = await database.executar(`
            SELECT l.fk_colmo, l.altura
            FROM leitura l
            JOIN (SELECT fk_colmo, MAX(dtLeitura) AS ultima FROM leitura GROUP BY fk_colmo) u ON l.fk_colmo = u.fk_colmo AND l.dtLeitura = u.ultima
            WHERE l.fk_colmo IN (SELECT c.id FROM colmo c JOIN amostra a ON a.id = c.fk_amostra WHERE a.fk_canavial = ?)
        `, [canavial]);

        // map colmo -> altura
        var mapAlt = {};
        lastRead.forEach(r => mapAlt[r.fk_colmo] = Number(r.altura));

        // para cada amostra calcular min/max e colmos na meta
        var result = [];
        for (var a of rows) {
            // pegar colmos dessa amostra
            var colmos = await database.executar('SELECT id FROM colmo WHERE fk_amostra = ?', [a.amostraId]);
            var alturas = colmos.map(c => mapAlt[c.id]).filter(v => typeof v === 'number');
            var alturaMin = alturas.length ? Math.min(...alturas) : null;
            var alturaMax = alturas.length ? Math.max(...alturas) : null;
            var colmosNaMeta = 0;
            if (alturaMax !== null) {
                // buscar meta do canavial
                var can = await database.executar('SELECT metaAltura FROM canavial WHERE id = ?', [canavial]);
                var meta = can[0] && can[0].metaAltura ? Number(can[0].metaAltura) : null;
                if (meta !== null) colmosNaMeta = alturas.filter(h => h >= meta).length;
            }

            result.push({ insumo: a.insumoNome, controle: a.insumoNome === 'Controle', colmos: a.colmos, alturaMin: alturaMin, alturaMax: alturaMax, ganhoSobreControle: null, cmPorDia: null, colmosNaMeta: colmosNaMeta });
        }

        return res.json(result);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao buscar resumo' });
    }
}

module.exports = { kpis, evolucao, resumo };
