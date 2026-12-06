-- Aplica sobre o banco existente. Não altera registros.
USE insumais;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_contexto AS
SELECT t.*, m.id AS idMeta, m.alturaInicial, m.alturaMeta, m.dtInicio, m.dtLimite,
       COALESCE(m.simulado, t.modoPadrao) AS simulado,
       COALESCE(m.dtInicio, CAST(t.dtCicloInit AS DATETIME)) AS inicioHistorico,
       COALESCE(r.diaAtual, h.ultima, NOW()) AS agora,
       CASE WHEN m.id IS NULL THEN COALESCE(r.diaAtual, h.ultima, NOW())
            ELSE LEAST(COALESCE(r.diaAtual, h.ultima, NOW()), m.dtLimite) END AS referencia
FROM vw_dash_tratamentos t
LEFT JOIN meta m ON m.fk_amostra = t.idAmostra AND m.status = 'VIGENTE'
LEFT JOIN sensor_relogio r ON r.fk_canavial=t.idCanavial AND COALESCE(m.simulado,t.modoPadrao)=1
LEFT JOIN (
    SELECT a.fk_canavial, a.dtCicloInit, MAX(l.dtLeitura) AS ultima
    FROM amostra a JOIN colmo c ON c.fk_amostra=a.id
    JOIN vw_leitura_relogio l ON l.fk_colmo=c.id
    WHERE c.simulado=1 AND c.ativo=1 AND l.acelerado=0
      AND l.altura>=0 AND l.dtLeitura>=a.dtCicloInit AND l.dtLeitura<=NOW()
    GROUP BY a.fk_canavial, a.dtCicloInit
) h ON h.fk_canavial=t.idCanavial AND h.dtCicloInit=t.dtCicloInit
   AND COALESCE(m.simulado,t.modoPadrao)=1 AND r.fk_canavial IS NULL;

SELECT amostra, simulado, referencia, alturaAtual, progressoMeta, ritmoDiario, idadeMaxSegundos
FROM vw_dash_kpis ORDER BY idCanavial, idAmostra;
