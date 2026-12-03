-- Opcional: usar APENAS em ambiente de demonstração, após popular as amostras.
-- Execute a migração 2026-12-03-metas.sql antes deste arquivo.
USE insumais;
-- Consulte os IDs e escolha uma amostra simulada de seu próprio cliente.
SELECT a.id, a.nome, a.fk_canavial, ca.fk_cliente
FROM amostra a JOIN canavial ca ON ca.id = a.fk_canavial
JOIN colmo c ON c.fk_amostra = a.id
WHERE c.simulado = 1 AND c.ativo = 1
GROUP BY a.id, a.nome, a.fk_canavial, ca.fk_cliente;

-- Substitua NULL pelo ID escolhido. Sem ID, o script não insere nada.
SET @amostra = NULL;
SET @altura_meta = 200.0;

START TRANSACTION;
DROP TEMPORARY TABLE IF EXISTS tmp_meta_demo;
CREATE TEMPORARY TABLE tmp_meta_demo AS
SELECT c.id AS colmo, l.altura, l.dtLeitura
FROM colmo c JOIN leitura l ON l.id = (
    SELECT l2.id FROM leitura l2 WHERE l2.fk_colmo = c.id
    AND l2.dtLeitura <= NOW() AND l2.altura >= 0
    ORDER BY l2.dtLeitura, l2.id LIMIT 1
)
WHERE c.fk_amostra = @amostra AND c.ativo = 1 AND c.simulado = 1;

SET @autor = (SELECT u.id FROM usuario u JOIN canavial ca ON ca.fk_cliente = u.fk_cliente
JOIN amostra a ON a.fk_canavial = ca.id
WHERE a.id = @amostra AND u.ativo = 1 AND u.perfil IN ('ADMIN','GESTOR') ORDER BY u.id LIMIT 1);

INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta, dtInicio, dtLimite, simulado)
SELECT @amostra, @autor, AVG(altura), @altura_meta, MAX(dtLeitura), DATE_ADD(MAX(dtLeitura), INTERVAL 30 DAY), 1
FROM tmp_meta_demo
HAVING COUNT(*) > 0 AND AVG(altura) < @altura_meta
AND @autor IS NOT NULL
AND COUNT(*) = (SELECT COUNT(*) FROM colmo WHERE fk_amostra = @amostra AND ativo = 1 AND simulado = 1)
AND NOT EXISTS (SELECT 1 FROM colmo WHERE fk_amostra = @amostra AND ativo = 1 AND simulado = 0)
AND NOT EXISTS (SELECT 1 FROM meta WHERE fk_amostra = @amostra AND status = 'VIGENTE');
SET @nova_meta = IF(ROW_COUNT() = 1, LAST_INSERT_ID(), NULL);
INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial)
SELECT @nova_meta, colmo, altura FROM tmp_meta_demo WHERE @nova_meta IS NOT NULL;
DROP TEMPORARY TABLE tmp_meta_demo;
COMMIT;
SELECT @nova_meta AS meta_criada; -- NULL indica que nenhuma nova meta foi criada.
