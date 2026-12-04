-- Exemplos para validação manual no Workbench. Não altera registros.
USE insumais;
-- Descobrir os IDs existentes antes de preencher os parâmetros.
SELECT idCliente, idCanavial, idAmostra, insumo, amostra FROM vw_dash_tratamentos;
-- Troque os valores abaixo pelos IDs do seu ambiente de teste.
SET @cliente = 1;
SET @canavial = 1;
SET @amostra = 2;
SET @silencio_segundos = 3600;

-- Seletor de tratamentos.
SELECT idAmostra, insumo, amostra FROM vw_dash_tratamentos
WHERE idCliente = @cliente AND idCanavial = @canavial AND insumoAtivo = 1;

-- Quatro KPIs, validando atualidade antes de exibir valores observados.
SELECT insumo,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos THEN ROUND(progressoMeta, 2) END AS progressoMetaPct,
       ROUND(progressoEsperado, 2) AS progressoEsperadoPct,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos THEN ROUND(ritmoDiario, 2) END AS ritmoCmDia,
       ROUND(ritmoPlanejado, 2) AS ritmoPlanejadoCmDia,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos AND controleIdadeMaxSegundos <= @silencio_segundos AND controleInicialIdadeSegundos <= @silencio_segundos
            THEN ROUND(ganhoSobreControle, 2) END AS ganhoControleCm,
       alertasAbertos, totalColmos, colmosValidos
FROM vw_dash_kpis WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra;

-- Gráfico 1: evolução da altura (inclui altura inicial registrada na meta).
SELECT dia, ts, alturaMedia, colmosMedidos FROM vw_dash_evolucao
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY ts;

-- Gráfico 2: média de crescimento por intervalo, em cm/dia.
SELECT FROM_UNIXTIME(inicio) AS inicio, FROM_UNIXTIME(fim) AS fim, dias, ritmo
FROM vw_dash_ritmo_diario
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY fim;

-- Lista de alertas do tratamento escolhido.
SELECT id, tipo, mensagem, dtGerado, identificacao FROM vw_dash_alertas
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY dtGerado DESC;

-- Diagnóstico adicional da Main: distingue tempo real e virtual, sem alterar registros.
SELECT c.id AS idColmo, c.identificacao, c.simulado, l.id AS idLeitura,
       l.dtReal AS dataColetaReal, l.dtLeitura AS dataCultivo, l.acelerado,
       l.altura, cap.origem, cap.alturaReal, cap.crescimentoAcumulado
FROM vw_leitura_relogio l
JOIN colmo c ON c.id = l.fk_colmo
JOIN amostra a ON a.id = c.fk_amostra
JOIN canavial cv ON cv.id = a.fk_canavial
LEFT JOIN sensor_demo_captura cap ON cap.fk_leitura = l.id
WHERE cv.fk_cliente = @cliente AND cv.id = @canavial AND a.id = @amostra
ORDER BY l.dtReal DESC, l.id DESC LIMIT 60;
