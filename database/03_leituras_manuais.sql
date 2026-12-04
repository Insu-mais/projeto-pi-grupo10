-- Execute a consulta abaixo para localizar os IDs. Não cria dados automaticamente.
USE insumais;
SELECT ca.fk_cliente AS cliente, ca.nome AS canavial, a.nome AS tratamento,
       c.id AS idColmo, c.identificacao, c.distanciaSolo, c.simulado
FROM colmo c JOIN amostra a ON a.id = c.fk_amostra
JOIN canavial ca ON ca.id = a.fk_canavial
WHERE c.ativo = 1 ORDER BY ca.id, a.id, c.id;

-- Modelo: insira a ALTURA medida em cm e a data/hora real de medição.
-- A distância até o topo é calculada: distância ao solo - altura.
-- Edite as variáveis e descomente o bloco para inserir UMA leitura.
SET @colmo = NULL;
SET @altura = NULL;
SET @data = NULL; -- exemplo de formato: '2026-12-04 09:00:00'
/*
INSERT INTO leitura (fk_colmo, distancia, altura, dtLeitura)
SELECT id, distanciaSolo - @altura, @altura, @data
FROM colmo WHERE id = @colmo AND ativo = 1
AND @altura BETWEEN 0 AND distanciaSolo
AND @data <= NOW()
AND NOT EXISTS (SELECT 1 FROM leitura l WHERE l.fk_colmo = colmo.id AND l.dtLeitura = @data);
SELECT ROW_COUNT() AS leituras_inseridas;
*/
-- Repita para todos os colmos do controle e dos tratamentos em cada dia.
-- Não invente datas ou valores; use dados de demonstração identificados como tais.
-- Cadastre a meta pelo site para registrar automaticamente meta_colmo.
