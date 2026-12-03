-- =====================================================================
-- Insu+ — INSERTS PADRÃO PARA POPULAR DASHBOARD DE NOVO USUÁRIO
-- Altere apenas o valor de @fk_cliente para o fk_cliente do usuário criado
-- =====================================================================

-- USE nome_do_seu_banco;

use insumais;


select * from usuario;

SET @fk_cliente = 6; -- <-- ALTERE AQUI PARA O fk_cliente DO NOVO USUÁRIO

-- 1. CANAVIAL (meta = 180.0 cm)
INSERT INTO canavial (fk_cliente, nome, metaAltura, ativo)
VALUES (@fk_cliente, 'Talhão Principal', 180.0, 1);

SET @id_canavial = LAST_INSERT_ID();

-- 2. INSUMOS DO CLIENTE
INSERT INTO insumo (fk_cliente, nome, tipo, descricao, ativo) VALUES
(@fk_cliente, 'Nitrogênio Teste', 'NITROGENIO', 'Tratamento com nitrogênio', 1),
(@fk_cliente, 'Fosfato Teste', 'FOSFATO', 'Tratamento com fosfato', 1);

SELECT id INTO @id_ins_nitro
FROM insumo
WHERE fk_cliente = @fk_cliente AND nome = 'Nitrogênio Teste'
ORDER BY id DESC LIMIT 1;

SELECT id INTO @id_ins_fosfo
FROM insumo
WHERE fk_cliente = @fk_cliente AND nome = 'Fosfato Teste'
ORDER BY id DESC LIMIT 1;

-- 3. AMOSTRAS (fk_insumo NULL = Controle; demais = tratamentos)
INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit, dtColeta, status) VALUES
(@id_canavial, NULL, 'Controle', DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 'EM_ANDAMENTO'),
(@id_canavial, @id_ins_nitro, 'Amostra Nitrogênio', DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 'EM_ANDAMENTO'),
(@id_canavial, @id_ins_fosfo, 'Amostra Fosfato', DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 'EM_ANDAMENTO');

SELECT id INTO @id_am_ctrl
FROM amostra
WHERE fk_canavial = @id_canavial AND fk_insumo IS NULL
ORDER BY id DESC LIMIT 1;

SELECT id INTO @id_am_nitro
FROM amostra
WHERE fk_canavial = @id_canavial AND fk_insumo = @id_ins_nitro
ORDER BY id DESC LIMIT 1;

SELECT id INTO @id_am_fosfo
FROM amostra
WHERE fk_canavial = @id_canavial AND fk_insumo = @id_ins_fosfo
ORDER BY id DESC LIMIT 1;

-- 4. COLMOS (simulado = 1 para aparecer no selo de demonstração; simulado = 0 para sensor real)
INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, ativo, simulado) VALUES
(@id_am_ctrl, 'CTRL-01', 210.0, 1, 1),
(@id_am_nitro, 'NIT-01', 210.0, 1, 1),
(@id_am_fosfo, 'FOS-01', 210.0, 1, 1);

SELECT id INTO @id_col_ctrl
FROM colmo
WHERE fk_amostra = @id_am_ctrl AND identificacao = 'CTRL-01'
ORDER BY id DESC LIMIT 1;

SELECT id INTO @id_col_nitro
FROM colmo
WHERE fk_amostra = @id_am_nitro AND identificacao = 'NIT-01'
ORDER BY id DESC LIMIT 1;

SELECT id INTO @id_col_fosfo
FROM colmo
WHERE fk_amostra = @id_am_fosfo AND identificacao = 'FOS-01'
ORDER BY id DESC LIMIT 1;

-- 5. LEITURAS (altura = distanciaSolo - distancia)
INSERT INTO leitura (fk_colmo, distancia, altura, dtLeitura) VALUES
-- Controle (fica em 136.0 cm)
(@id_col_ctrl, 115.0, 95.0, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(@id_col_ctrl, 92.0, 118.0, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(@id_col_ctrl, 74.0, 136.0, DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
-- Nitrogênio (passa da meta de 180.0 cm -> 185.0 cm)
(@id_col_nitro, 98.0, 112.0, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(@id_col_nitro, 58.0, 152.0, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(@id_col_nitro, 25.0, 185.0, DATE_SUB(NOW(), INTERVAL 10 MINUTE)),
-- Fosfato (fica em 164.0 cm)
(@id_col_fosfo, 106.0, 104.0, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(@id_col_fosfo, 70.0, 140.0, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(@id_col_fosfo, 46.0, 164.0, DATE_SUB(NOW(), INTERVAL 12 MINUTE));

-- 6. ALERTA ABERTO
INSERT INTO alerta (fk_colmo, tipo, mensagem, status, dtGerado, dtResolvido) VALUES
(@id_col_nitro, 'META_ATINGIDA', 'Colmo NIT-01 atingiu a meta de 180.0 cm', 'ABERTO', DATE_SUB(NOW(), INTERVAL 10 MINUTE), NULL);

-- CONFERÊNCIA RÁPIDA (mostra o ID do canavial para usar na URL ?canavial=...)
SELECT @fk_cliente AS fk_cliente_usado,
       @id_canavial AS id_canavial_gerado,
       COUNT(DISTINCT a.id) AS total_amostras,
       COUNT(DISTINCT c.id) AS total_colmos,
       COUNT(l.id) AS total_leituras
FROM canavial ca
LEFT JOIN amostra a ON a.fk_canavial = ca.id
LEFT JOIN colmo c ON c.fk_amostra = a.id
LEFT JOIN leitura l ON l.fk_colmo = c.id
WHERE ca.id = @id_canavial;


