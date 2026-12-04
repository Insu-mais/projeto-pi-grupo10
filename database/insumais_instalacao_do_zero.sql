SET NAMES utf8mb4;
CREATE DATABASE insumais
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE insumais;

CREATE TABLE cliente (
    id INT PRIMARY KEY AUTO_INCREMENT,
    razaoSocial VARCHAR(255) NOT NULL,
    cnpj CHAR(14) NOT NULL UNIQUE,
    ativo TINYINT NOT NULL DEFAULT 1,
    dtCadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usuario (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_cliente INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    senhaHash VARCHAR(255) NOT NULL,
    perfil VARCHAR(20) NOT NULL DEFAULT 'ANALISTA',
    ativo TINYINT NOT NULL DEFAULT 1,
    dtCriacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id)
);

CREATE TABLE canavial (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_cliente INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    metaAltura DECIMAL(6,1) NOT NULL,
    ativo TINYINT NOT NULL DEFAULT 1,
    dtCadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id)
);

CREATE TABLE insumo (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_cliente INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    descricao VARCHAR(255) DEFAULT NULL,
    ativo TINYINT NOT NULL DEFAULT 1,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),
    UNIQUE (fk_cliente, nome)
);

CREATE TABLE amostra (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_canavial INT NOT NULL,
    fk_insumo INT DEFAULT NULL,
    nome VARCHAR(100) NOT NULL,
    dtCicloInit DATE NOT NULL,
    dtColeta DATE DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'EM_ANDAMENTO',
    FOREIGN KEY (fk_canavial) REFERENCES canavial(id),
    FOREIGN KEY (fk_insumo) REFERENCES insumo(id)
);

CREATE TABLE colmo (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_amostra INT NOT NULL,
    identificacao VARCHAR(50) NOT NULL,
    distanciaSolo DECIMAL(6,1) NOT NULL,
    dtInstalacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ativo TINYINT NOT NULL DEFAULT 1,
    simulado TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (fk_amostra) REFERENCES amostra(id),
    UNIQUE (fk_amostra, identificacao)
);

CREATE TABLE sensor_demo (
    fk_cliente INT PRIMARY KEY,
    fk_colmo INT NOT NULL UNIQUE,
    ultimaOrigem VARCHAR(12) DEFAULT NULL,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE leitura (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    fk_colmo INT NOT NULL,
    distancia DECIMAL(6,1) NOT NULL,
    altura DECIMAL(6,1) NOT NULL,
    dtLeitura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE sensor_demo_captura (
    fk_leitura BIGINT PRIMARY KEY,
    origem VARCHAR(12) NOT NULL,
    distanciaReal DECIMAL(6,1) DEFAULT NULL,
    alturaReal DECIMAL(6,1) DEFAULT NULL,
    crescimentoAcumulado DECIMAL(6,1) NOT NULL DEFAULT 0,
    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)
);

CREATE TABLE alerta (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_colmo INT NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    mensagem VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ABERTO',
    dtGerado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dtResolvido DATETIME DEFAULT NULL,
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE meta (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_amostra INT NOT NULL,
    fk_usuario INT NOT NULL,
    alturaInicial DECIMAL(8,3) NOT NULL,
    alturaMeta DECIMAL(6,1) NOT NULL,
    dtInicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dtLimite DATETIME NOT NULL,
    simulado TINYINT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'VIGENTE',
    amostraVigente INT GENERATED ALWAYS AS (
        CASE WHEN status = 'VIGENTE' THEN fk_amostra ELSE NULL END
    ) STORED,
    UNIQUE KEY uk_meta_vigente (amostraVigente),
    FOREIGN KEY (fk_amostra) REFERENCES amostra(id),
    FOREIGN KEY (fk_usuario) REFERENCES usuario(id),
    CHECK (alturaMeta > alturaInicial),
    CHECK (dtLimite > dtInicio),
    CHECK (status IN ('VIGENTE', 'SUBSTITUIDA'))
);

CREATE TABLE meta_colmo (
    fk_meta INT NOT NULL,
    fk_colmo INT NOT NULL,
    alturaInicial DECIMAL(6,1) NOT NULL,
    PRIMARY KEY (fk_meta, fk_colmo),
    FOREIGN KEY (fk_meta) REFERENCES meta(id),
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE sensor_relogio (
    fk_canavial INT PRIMARY KEY,
    diaAtual DATETIME NOT NULL,
    dtUltima DATETIME NOT NULL,
    FOREIGN KEY (fk_canavial) REFERENCES canavial(id)
);

CREATE TABLE sensor_dia (
    fk_leitura BIGINT PRIMARY KEY,
    diaSimulado DATETIME NOT NULL,
    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)
);

CREATE SQL SECURITY INVOKER VIEW vw_leitura_relogio AS
SELECT l.id, l.fk_colmo, l.distancia, l.altura,
       COALESCE(s.diaSimulado,l.dtLeitura) AS dtLeitura,
       l.dtLeitura AS dtReal, (s.fk_leitura IS NOT NULL) AS acelerado
FROM leitura l LEFT JOIN sensor_dia s ON s.fk_leitura=l.id;

CREATE SQL SECURITY INVOKER VIEW vw_dash_tratamentos AS
SELECT ca.fk_cliente AS idCliente, ca.id AS idCanavial,
       a.id AS idAmostra, a.nome AS amostra, a.fk_insumo AS idInsumo,
       COALESCE(i.nome, 'Grupo de controle') AS insumo,
       a.dtCicloInit, IF(a.fk_insumo IS NULL, 1, i.ativo) AS insumoAtivo,
       CASE WHEN EXISTS (
           SELECT 1 FROM colmo c WHERE c.fk_amostra = a.id
             AND c.ativo = 1 AND c.simulado = 0
       ) THEN 0 ELSE 1 END AS modoPadrao
FROM amostra a
JOIN canavial ca ON ca.id = a.fk_canavial
LEFT JOIN insumo i ON i.id = a.fk_insumo
WHERE ca.ativo = 1 AND (a.fk_insumo IS NULL OR i.fk_cliente = ca.fk_cliente);

CREATE SQL SECURITY INVOKER VIEW vw_dash_contexto AS
SELECT t.*, m.id AS idMeta, m.alturaInicial, m.alturaMeta, m.dtInicio, m.dtLimite,
       COALESCE(m.simulado, t.modoPadrao) AS simulado,
       COALESCE(m.dtInicio, CAST(t.dtCicloInit AS DATETIME)) AS inicioHistorico,
       COALESCE(r.diaAtual,NOW()) AS agora,
       CASE WHEN m.id IS NULL THEN COALESCE(r.diaAtual,NOW()) ELSE LEAST(COALESCE(r.diaAtual,NOW()), m.dtLimite) END AS referencia
FROM vw_dash_tratamentos t
LEFT JOIN meta m ON m.fk_amostra = t.idAmostra AND m.status = 'VIGENTE'
LEFT JOIN sensor_relogio r ON r.fk_canavial=t.idCanavial AND COALESCE(m.simulado,t.modoPadrao)=1;

CREATE SQL SECURITY INVOKER VIEW vw_dash_colmos AS
SELECT x.idCliente, x.idCanavial, x.idAmostra, x.idMeta, x.simulado,
       x.inicioHistorico, x.referencia, c.id AS idColmo
FROM vw_dash_contexto x
JOIN colmo c ON c.fk_amostra = x.idAmostra AND c.simulado = x.simulado
LEFT JOIN meta_colmo mc ON mc.fk_meta = x.idMeta AND mc.fk_colmo = c.id
WHERE (x.idMeta IS NULL AND c.ativo = 1) OR mc.fk_colmo IS NOT NULL;

CREATE SQL SECURITY INVOKER VIEW vw_dash_ultimas_leituras AS
SELECT c.*, l.altura, l.dtLeitura,
       UNIX_TIMESTAMP(l.dtLeitura) AS ts, UNIX_TIMESTAMP(l.dtReal) AS tsReal,
       CASE WHEN l.acelerado=1 THEN CASE WHEN c.referencia=(SELECT r.diaAtual FROM sensor_relogio r WHERE r.fk_canavial=c.idCanavial) THEN GREATEST(TIMESTAMPDIFF(SECOND,l.dtReal,NOW()), TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440) ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440 END ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia) END AS idadeSegundos
FROM vw_dash_colmos c
LEFT JOIN vw_leitura_relogio l ON l.id = (
    SELECT l2.id FROM vw_leitura_relogio l2
    WHERE l2.fk_colmo = c.idColmo AND l2.dtLeitura <= c.referencia
    ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
);

CREATE SQL SECURITY INVOKER VIEW vw_dash_alturas AS
SELECT idCliente, idCanavial, idAmostra,
       COUNT(*) AS totalColmos,
       SUM(CASE WHEN altura >= 0 THEN 1 ELSE 0 END) AS colmosValidos,
       CASE WHEN COUNT(*) = SUM(CASE WHEN altura >= 0 THEN 1 ELSE 0 END)
            THEN AVG(altura) END AS alturaAtual,
       MAX(idadeSegundos) AS idadeMaxSegundos,
       MAX(ts) AS ultimaLeituraTs
FROM vw_dash_ultimas_leituras
GROUP BY idCliente, idCanavial, idAmostra;

CREATE SQL SECURITY INVOKER VIEW vw_dash_controle AS
SELECT x.idCliente, x.idCanavial, x.idAmostra,
       COUNT(*) AS totalControle,
       SUM(CASE WHEN l.altura >= 0 THEN 1 ELSE 0 END) AS controleValidos,
       CASE WHEN COUNT(*) = SUM(CASE WHEN l.altura >= 0 THEN 1 ELSE 0 END)
            THEN AVG(l.altura) END AS alturaControle,
       MAX(CASE WHEN l.acelerado=1 THEN CASE WHEN x.referencia=x.agora THEN GREATEST(TIMESTAMPDIFF(SECOND,l.dtReal,NOW()),TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia)/1440) ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia)/1440 END ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia) END) AS controleIdadeMaxSegundos,
       CASE WHEN COUNT(*) = SUM(CASE WHEN b.altura >= 0 THEN 1 ELSE 0 END)
            THEN AVG(b.altura) END AS alturaControleInicial,
       MAX(TIMESTAMPDIFF(SECOND,b.dtLeitura,x.dtInicio)/IF(b.acelerado=1,1440,1)) AS controleInicialIdadeSegundos
FROM vw_dash_contexto x
JOIN amostra a ON a.fk_canavial = x.idCanavial AND a.fk_insumo IS NULL
              AND a.dtCicloInit = x.dtCicloInit
JOIN colmo c ON c.fk_amostra = a.id AND c.ativo = 1 AND c.simulado = x.simulado
LEFT JOIN vw_leitura_relogio l ON l.id = (
    SELECT l2.id FROM vw_leitura_relogio l2
    WHERE l2.fk_colmo = c.id AND l2.dtLeitura <= x.referencia
    ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
)
LEFT JOIN vw_leitura_relogio b ON b.id=(SELECT l3.id FROM vw_leitura_relogio l3 WHERE l3.fk_colmo=c.id AND l3.dtLeitura BETWEEN x.dtCicloInit AND x.dtInicio ORDER BY l3.dtLeitura DESC,l3.id DESC LIMIT 1)
WHERE x.idInsumo IS NOT NULL AND x.idMeta IS NOT NULL
AND (SELECT COUNT(*) FROM amostra ac WHERE ac.fk_canavial=x.idCanavial AND ac.fk_insumo IS NULL AND ac.dtCicloInit=x.dtCicloInit)=1
GROUP BY x.idCliente, x.idCanavial, x.idAmostra;

CREATE SQL SECURITY INVOKER VIEW vw_dash_alertas AS
SELECT t.idCliente, t.idCanavial, t.idAmostra,
       al.id, al.tipo, al.mensagem, al.dtGerado, c.identificacao
FROM vw_dash_tratamentos t
JOIN colmo c ON c.fk_amostra = t.idAmostra
JOIN alerta al ON al.fk_colmo = c.id
JOIN vw_dash_contexto x ON x.idAmostra=t.idAmostra AND c.simulado=x.simulado
WHERE al.status = 'ABERTO';

CREATE SQL SECURITY INVOKER VIEW vw_dash_kpis AS
SELECT x.*,
       COALESCE(h.totalColmos, 0) AS totalColmos,
       COALESCE(h.colmosValidos, 0) AS colmosValidos,
       h.alturaAtual, h.idadeMaxSegundos, h.ultimaLeituraTs,
       ctrl.alturaControle, ctrl.controleIdadeMaxSegundos, ctrl.alturaControleInicial, ctrl.controleInicialIdadeSegundos,
       CASE WHEN x.idMeta IS NOT NULL THEN
         100.0000000000 * (h.alturaAtual - x.alturaInicial) / NULLIF(x.alturaMeta - x.alturaInicial, 0)
       END AS progressoMeta,
       CASE WHEN x.idMeta IS NOT NULL THEN
         LEAST(100, GREATEST(0, 100.0000000000 * TIMESTAMPDIFF(SECOND, x.dtInicio, x.referencia)
           / NULLIF(TIMESTAMPDIFF(SECOND, x.dtInicio, x.dtLimite), 0)))
       END AS progressoEsperado,
       CASE WHEN x.idMeta IS NOT NULL AND TIMESTAMPDIFF(SECOND, x.dtInicio, x.referencia) >= 86400 THEN
         (h.alturaAtual - x.alturaInicial) * 86400.0000000000 / NULLIF(TIMESTAMPDIFF(SECOND, x.dtInicio, x.referencia), 0)
       END AS ritmoDiario,
       CASE WHEN x.idMeta IS NOT NULL THEN
         (x.alturaMeta - x.alturaInicial) * 86400.0000000000 / NULLIF(TIMESTAMPDIFF(SECOND, x.dtInicio, x.dtLimite), 0)
       END AS ritmoPlanejado,
       (h.alturaAtual - x.alturaInicial) - (ctrl.alturaControle - ctrl.alturaControleInicial) AS ganhoSobreControle,
       COALESCE(al.total, 0) AS alertasAbertos
FROM vw_dash_contexto x
LEFT JOIN vw_dash_alturas h ON h.idAmostra = x.idAmostra
LEFT JOIN vw_dash_controle ctrl ON ctrl.idAmostra = x.idAmostra
LEFT JOIN (
    SELECT idAmostra, COUNT(*) AS total FROM vw_dash_alertas GROUP BY idAmostra
) al ON al.idAmostra = x.idAmostra;

CREATE SQL SECURITY INVOKER VIEW vw_dash_evolucao AS
WITH porDia AS (
    SELECT c.idCliente, c.idCanavial, c.idAmostra, c.idColmo,
           DATE(l.dtLeitura) AS dia, l.altura, l.dtLeitura,
           ROW_NUMBER() OVER (PARTITION BY c.idAmostra, c.idColmo, DATE(l.dtLeitura)
                             ORDER BY l.dtLeitura DESC, l.id DESC) AS ordem
    FROM vw_dash_colmos c JOIN vw_leitura_relogio l ON l.fk_colmo = c.idColmo
    WHERE l.dtLeitura BETWEEN c.inicioHistorico AND c.referencia AND l.altura >= 0
), medias AS (
    SELECT idCliente, idCanavial, idAmostra, dia, MAX(dtLeitura) AS dtPonto,
           AVG(altura) AS alturaMedia, COUNT(*) AS colmosMedidos
    FROM porDia WHERE ordem = 1
    GROUP BY idCliente, idCanavial, idAmostra, dia
)
SELECT d.idCliente, d.idCanavial, d.idAmostra, d.dia,
       UNIX_TIMESTAMP(d.dtPonto) AS ts, d.alturaMedia, d.colmosMedidos
FROM medias d
JOIN vw_dash_contexto x ON x.idAmostra = d.idAmostra
JOIN vw_dash_alturas h ON h.idAmostra = d.idAmostra
WHERE d.colmosMedidos = h.totalColmos AND (x.idMeta IS NULL OR d.dtPonto > x.dtInicio)
UNION ALL
SELECT x.idCliente, x.idCanavial, x.idAmostra, DATE(x.dtInicio),
       UNIX_TIMESTAMP(x.dtInicio), x.alturaInicial, COALESCE(h.totalColmos, 0)
FROM vw_dash_contexto x
LEFT JOIN vw_dash_alturas h ON h.idAmostra = x.idAmostra
WHERE x.idMeta IS NOT NULL;

CREATE SQL SECURITY INVOKER VIEW vw_dash_ritmo_diario AS
WITH pontos AS (
    SELECT idCliente, idCanavial, idAmostra, ts AS fim, alturaMedia,
           LAG(ts) OVER (PARTITION BY idAmostra ORDER BY ts) AS inicio,
           LAG(alturaMedia) OVER (PARTITION BY idAmostra ORDER BY ts) AS alturaAnterior
    FROM vw_dash_evolucao
)
SELECT idCliente, idCanavial, idAmostra, inicio, fim,
       (fim - inicio) / 86400.0000000000 AS dias,
       (alturaMedia - alturaAnterior) * 86400.0000000000 / NULLIF(fim - inicio, 0) AS ritmo
FROM pontos WHERE fim - inicio >= 43200;

START TRANSACTION;

SET @v_hash = 'scrypt:a49ada7cb69d35ed2961ea4a63917805:9c43eab82437b85d8918a5c0cbb4bd714fcde0a5649fe3a153e5c05b3084afcf8fb3afc10f1e6182078db0219037d23746cba3bcff80fe62b8676de19960548f';

SET @v_agora = NOW();
SET @v_inicio = DATE_SUB(@v_agora, INTERVAL 20 DAY);
SET @v_inicio_sensor = DATE_SUB(@v_agora, INTERVAL 2 DAY);

INSERT INTO cliente (razaoSocial, cnpj)
VALUES ('Insu+ Demonstração', '00000000000000');
SET @v_cliente = LAST_INSERT_ID();

INSERT INTO usuario (fk_cliente, nome, email, senhaHash, perfil)
VALUES (@v_cliente, 'Administrador Demo', 'admin@insuplus.test', @v_hash, 'ADMIN');
SET @v_admin = LAST_INSERT_ID();
INSERT INTO usuario (fk_cliente, nome, email, senhaHash, perfil)
VALUES (@v_cliente, 'Analista Demo', 'analista@insuplus.test', @v_hash, 'ANALISTA');

INSERT INTO canavial (fk_cliente, nome, metaAltura)
VALUES (@v_cliente, 'Talhão Principal - Demo', 180.0);
SET @v_canavial = LAST_INSERT_ID();

INSERT INTO insumo (fk_cliente, nome, tipo, descricao)
VALUES (@v_cliente, 'Nitrogênio Teste', 'NITROGENIO', 'Tratamento fictício com nitrogênio');
SET @v_nitro = LAST_INSERT_ID();
INSERT INTO insumo (fk_cliente, nome, tipo, descricao)
VALUES (@v_cliente, 'Fosfato Teste', 'FOSFATO', 'Tratamento fictício com fosfato');
SET @v_fosfo = LAST_INSERT_ID();

INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@v_canavial, NULL, 'Controle', DATE(@v_inicio));
SET @v_ctrl = LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@v_canavial, @v_nitro, 'Amostra Nitrogênio', DATE(@v_inicio));
SET @v_am_nitro = LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@v_canavial, @v_fosfo, 'Amostra Fosfato', DATE(@v_inicio));
SET @v_am_fosfo = LAST_INSERT_ID();

INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, dtInstalacao, simulado)
VALUES (@v_ctrl, 'CTRL-01', 210.0, @v_inicio, 1),
       (@v_ctrl, 'CTRL-02', 210.0, @v_inicio, 1),
       (@v_am_nitro, 'NIT-01', 210.0, @v_inicio, 1),
       (@v_am_nitro, 'NIT-02', 210.0, @v_inicio, 1),
       (@v_am_fosfo, 'FOS-01', 210.0, @v_inicio, 1),
       (@v_am_fosfo, 'FOS-02', 210.0, @v_inicio, 1);
SELECT id INTO @v_col_nitro FROM colmo
WHERE fk_amostra = @v_am_nitro AND identificacao = 'NIT-01';

INSERT INTO leitura (fk_colmo, distancia, altura, dtLeitura)
SELECT dados.idColmo, dados.distanciaSolo - dados.altura, dados.altura,
       DATE_ADD(@v_inicio, INTERVAL dados.dia DAY)
FROM (
    SELECT c.id AS idColmo, c.distanciaSolo, d.dia,
           ROUND(CASE c.fk_amostra
               WHEN @v_ctrl THEN 95 + 41 * d.dia / 20
               WHEN @v_am_nitro THEN 112 + 73 * d.dia / 20
               WHEN @v_am_fosfo THEN 104 + 60 * d.dia / 20
           END + IF(RIGHT(c.identificacao, 2) = '01', -2, 2), 1) AS altura
    FROM colmo c
    CROSS JOIN (SELECT 0 AS dia UNION ALL SELECT 4 UNION ALL SELECT 8
                UNION ALL SELECT 12 UNION ALL SELECT 16 UNION ALL SELECT 20) d
    WHERE c.fk_amostra IN (@v_ctrl, @v_am_nitro, @v_am_fosfo)
) dados
ORDER BY dados.idColmo, dados.dia;

INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta,
                  dtInicio, dtLimite, simulado, status)
SELECT c.fk_amostra, @v_admin, AVG(l.altura), 180.0, @v_inicio,
       DATE_ADD(@v_inicio, INTERVAL 30 DAY), 1, 'VIGENTE'
FROM colmo c JOIN leitura l ON l.fk_colmo = c.id AND l.dtLeitura = @v_inicio
WHERE c.fk_amostra IN (@v_ctrl, @v_am_nitro, @v_am_fosfo)
GROUP BY c.fk_amostra;

INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial)
SELECT m.id, c.id, l.altura
FROM meta m JOIN colmo c ON c.fk_amostra = m.fk_amostra
JOIN leitura l ON l.fk_colmo = c.id AND l.dtLeitura = m.dtInicio
WHERE m.fk_amostra IN (@v_ctrl, @v_am_nitro, @v_am_fosfo) AND m.status = 'VIGENTE';

INSERT INTO alerta (fk_colmo, tipo, mensagem, status, dtGerado, dtResolvido)
VALUES (@v_col_nitro, 'META_ATINGIDA', 'Demo: NIT-01 ultrapassou 180 cm.', 'ABERTO', @v_agora, NULL),
       (@v_col_nitro, 'SENSOR_INATIVO', 'Demo: interrupção de teste resolvida.', 'RESOLVIDO',
        DATE_SUB(@v_agora, INTERVAL 5 DAY), DATE_SUB(@v_agora, INTERVAL 4 DAY));

INSERT INTO canavial (fk_cliente, nome, metaAltura)
VALUES (@v_cliente, 'Canavial de demonstração', 350.0);
SET @v_sensor_canavial = LAST_INSERT_ID();
INSERT INTO insumo (fk_cliente, nome, tipo, descricao)
VALUES (@v_cliente, 'Insumo padrão - sensor', 'DEMONSTRACAO', 'Coleta automática Data Acquino.');
SET @v_sensor_insumo = LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit)
VALUES (@v_sensor_canavial, @v_sensor_insumo, 'Amostra do sensor', DATE(@v_inicio_sensor));
SET @v_sensor_amostra = LAST_INSERT_ID();
INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, dtInstalacao, simulado)
VALUES (@v_sensor_amostra, 'SENSOR-DEMO-01', 400.0, @v_inicio_sensor, 1);
SET @v_sensor_colmo = LAST_INSERT_ID();
INSERT INTO sensor_demo (fk_cliente, fk_colmo, ultimaOrigem)
VALUES (@v_cliente, @v_sensor_colmo, 'SIMULADO');
INSERT INTO sensor_relogio (fk_canavial, diaAtual, dtUltima)
VALUES (@v_sensor_canavial, @v_agora, @v_agora);

INSERT INTO leitura (fk_colmo, distancia, altura, dtLeitura)
VALUES (@v_sensor_colmo, 280.0, 120.0, DATE_SUB(@v_agora, INTERVAL 2 MINUTE)),
       (@v_sensor_colmo, 278.0, 122.0, DATE_SUB(@v_agora, INTERVAL 1 MINUTE)),
       (@v_sensor_colmo, 276.0, 124.0, @v_agora);
INSERT INTO sensor_dia (fk_leitura, diaSimulado)
SELECT id, DATE_ADD(@v_inicio_sensor, INTERVAL TIMESTAMPDIFF(MINUTE, DATE_SUB(@v_agora, INTERVAL 2 MINUTE), dtLeitura) DAY)
FROM leitura WHERE fk_colmo = @v_sensor_colmo;
INSERT INTO sensor_demo_captura (fk_leitura, origem, distanciaReal, alturaReal, crescimentoAcumulado)
SELECT id, 'SIMULADO', NULL, NULL, altura - 120.0
FROM leitura WHERE fk_colmo = @v_sensor_colmo;
INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta, dtInicio, dtLimite, simulado)
VALUES (@v_sensor_amostra, @v_admin, 120.0, 350.0, @v_inicio_sensor,
        DATE_ADD(@v_inicio_sensor, INTERVAL 30 DAY), 1);
SET @v_meta_sensor = LAST_INSERT_ID();
INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial)
VALUES (@v_meta_sensor, @v_sensor_colmo, 120.0);


COMMIT;

SELECT TABLE_TYPE, COUNT(*) AS quantidade
FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'insumais'
GROUP BY TABLE_TYPE;

SET @cliente = (SELECT id FROM cliente WHERE cnpj = '00000000000000' AND razaoSocial = 'Insu+ Demonstração' LIMIT 1);
SET @canavial = (SELECT MIN(id) FROM canavial WHERE fk_cliente = @cliente AND nome = 'Talhão Principal - Demo');
SET @amostra = (SELECT MIN(id) FROM amostra WHERE fk_canavial = @canavial AND nome = 'Amostra Nitrogênio');
SET @silencio_segundos = 3600;

SELECT c.id AS idCliente, c.razaoSocial, u.nome, u.email, u.perfil
FROM cliente c JOIN usuario u ON u.fk_cliente = c.id
WHERE c.id = @cliente;

SELECT ca.id AS idCanavial, ca.nome,
       COUNT(DISTINCT a.id) AS amostras, COUNT(DISTINCT c.id) AS colmos,
       COUNT(DISTINCT l.id) AS leituras
FROM canavial ca
LEFT JOIN amostra a ON a.fk_canavial = ca.id
LEFT JOIN colmo c ON c.fk_amostra = a.id
LEFT JOIN leitura l ON l.fk_colmo = c.id
WHERE ca.fk_cliente = @cliente
GROUP BY ca.id, ca.nome;

SELECT * FROM vw_dash_tratamentos WHERE idCliente = @cliente ORDER BY idCanavial, idAmostra;

SELECT amostra, insumo, alturaInicial, alturaAtual, alturaMeta,
       ROUND(progressoMeta, 2) AS progressoPct,
       ROUND(ritmoDiario, 2) AS crescimentoCmDia,
       ROUND(ganhoSobreControle, 2) AS ganhoSobreControleCm,
       totalColmos, colmosValidos, alertasAbertos
FROM vw_dash_kpis
WHERE idCliente = @cliente AND idCanavial = @canavial
ORDER BY idAmostra;

SELECT idAmostra, insumo, amostra FROM vw_dash_tratamentos
WHERE idCliente = @cliente AND idCanavial = @canavial AND insumoAtivo = 1;

SELECT insumo,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos THEN ROUND(progressoMeta, 2) END AS progressoMetaPct,
       ROUND(progressoEsperado, 2) AS progressoEsperadoPct,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos THEN ROUND(ritmoDiario, 2) END AS ritmoCmDia,
       ROUND(ritmoPlanejado, 2) AS ritmoPlanejadoCmDia,
       CASE WHEN idadeMaxSegundos <= @silencio_segundos AND controleIdadeMaxSegundos <= @silencio_segundos AND controleInicialIdadeSegundos <= @silencio_segundos
            THEN ROUND(ganhoSobreControle, 2) END AS ganhoControleCm,
       alertasAbertos, totalColmos, colmosValidos
FROM vw_dash_kpis WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra;

SELECT dia, ts, alturaMedia, colmosMedidos FROM vw_dash_evolucao
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY ts;

SELECT FROM_UNIXTIME(inicio) AS inicio, FROM_UNIXTIME(fim) AS fim, dias, ritmo
FROM vw_dash_ritmo_diario
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY fim;

SELECT id, tipo, mensagem, dtGerado, identificacao FROM vw_dash_alertas
WHERE idCliente = @cliente AND idCanavial = @canavial AND idAmostra = @amostra ORDER BY dtGerado DESC;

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
