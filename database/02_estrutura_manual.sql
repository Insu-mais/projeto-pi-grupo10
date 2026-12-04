-- Modelo para um cliente já cadastrado pelo site. Edite os valores antes de executar.
-- Execute uma vez por experimento, não a cada nova leitura.
USE insumais;
SET @cliente = NULL; -- substitua pelo ID do cliente (consulte abaixo)
SET @ciclo = CURDATE(); -- substitua pela data real de início do ciclo
SET @nome_canavial = 'Canavial de apresentação';
SET @nome_insumo = 'Insumo A';
SET @meta_referencia = 180.0;
SET @distancia_solo = 210.0; -- cm, substitua pela distância real de cada sensor ao solo
SET @simulado = 1; -- 1 = dados de demonstração; 0 = medições reais, mesmo digitadas à mão

-- Descubra o ID antes de preencher @cliente:
SELECT id, razaoSocial FROM cliente;
-- BLOCO OPCIONAL: remova os comentários /* e */ após preencher os parâmetros.
/*
START TRANSACTION;
INSERT INTO canavial (fk_cliente, nome, metaAltura)
VALUES (@cliente, @nome_canavial, @meta_referencia);
SET @canavial = LAST_INSERT_ID();

-- Reutiliza o insumo caso o mesmo cliente já o tenha cadastrado.
INSERT INTO insumo (fk_cliente, nome, tipo) VALUES (@cliente, @nome_insumo, 'Fertilizante')
ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id);
SET @insumo = LAST_INSERT_ID();

INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@canavial, NULL, 'Controle', @ciclo);
SET @controle = LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@canavial, @insumo, 'Tratamento A', @ciclo);
SET @tratamento = LAST_INSERT_ID();

INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, simulado)
VALUES (@controle, 'CTRL-01', @distancia_solo, @simulado),
       (@tratamento, 'A-01', @distancia_solo, @simulado);
COMMIT;
SELECT id, fk_amostra, identificacao, distanciaSolo FROM colmo
WHERE fk_amostra IN (@controle, @tratamento);
*/
-- Para mais tratamentos, cadastre-os em Gerenciamento ou repita o padrão
-- de insumo/amostra/colmo no mesmo canavial e ciclo. Apenas um controle por ciclo.
