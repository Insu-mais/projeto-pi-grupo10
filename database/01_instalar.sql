-- =====================================================================
-- Insu+ | Instalação completa: 14 tabelas e 11 views
-- =====================================================================
-- MySQL 8.0.16+. Não apaga dados nem migra colunas de bancos antigos.

CREATE DATABASE IF NOT EXISTS insumais
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE insumais;

CREATE TABLE IF NOT EXISTS cliente (
    id INT PRIMARY KEY AUTO_INCREMENT,
    razaoSocial VARCHAR(255) NOT NULL,
    cnpj CHAR(14) NOT NULL UNIQUE,
    ativo TINYINT NOT NULL DEFAULT 1,
    dtCadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS usuario (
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

CREATE TABLE IF NOT EXISTS canavial (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_cliente INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    metaAltura DECIMAL(6,1) NOT NULL,
    ativo TINYINT NOT NULL DEFAULT 1,
    dtCadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id)
);

CREATE TABLE IF NOT EXISTS insumo (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_cliente INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    descricao VARCHAR(255) DEFAULT NULL,
    ativo TINYINT NOT NULL DEFAULT 1,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),
    UNIQUE (fk_cliente, nome)
);

CREATE TABLE IF NOT EXISTS amostra (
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

CREATE TABLE IF NOT EXISTS colmo (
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

CREATE TABLE IF NOT EXISTS sensor_demo (
    fk_cliente INT PRIMARY KEY,
    fk_colmo INT NOT NULL UNIQUE,
    ultimaOrigem VARCHAR(12) DEFAULT NULL,
    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE IF NOT EXISTS leitura (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    fk_colmo INT NOT NULL,
    distancia DECIMAL(6,1) NOT NULL,
    altura DECIMAL(6,1) NOT NULL,
    dtLeitura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE IF NOT EXISTS sensor_demo_captura (
    fk_leitura BIGINT PRIMARY KEY,
    origem VARCHAR(12) NOT NULL,
    distanciaReal DECIMAL(6,1) DEFAULT NULL,
    alturaReal DECIMAL(6,1) DEFAULT NULL,
    crescimentoAcumulado DECIMAL(6,1) NOT NULL DEFAULT 0,
    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)
);

CREATE TABLE IF NOT EXISTS alerta (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fk_colmo INT NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    mensagem VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ABERTO',
    dtGerado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dtResolvido DATETIME DEFAULT NULL,
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

CREATE TABLE IF NOT EXISTS meta (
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

CREATE TABLE IF NOT EXISTS meta_colmo (
    fk_meta INT NOT NULL,
    fk_colmo INT NOT NULL,
    alturaInicial DECIMAL(6,1) NOT NULL,
    PRIMARY KEY (fk_meta, fk_colmo),
    FOREIGN KEY (fk_meta) REFERENCES meta(id),
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);

-- =====================================================================
-- Insu+ | relógio de demonstração (migração não destrutiva)
USE insumais;
CREATE TABLE IF NOT EXISTS sensor_relogio (
    fk_canavial INT PRIMARY KEY,
    diaAtual DATETIME NOT NULL,
    dtUltima DATETIME NOT NULL,
    FOREIGN KEY (fk_canavial) REFERENCES canavial(id)
);
CREATE TABLE IF NOT EXISTS sensor_dia (
    fk_leitura BIGINT PRIMARY KEY,
    diaSimulado DATETIME NOT NULL,
    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)
);
CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_leitura_relogio AS
SELECT l.id, l.fk_colmo, l.distancia, l.altura,
       COALESCE(s.diaSimulado,l.dtLeitura) AS dtLeitura,
       l.dtLeitura AS dtReal, (s.fk_leitura IS NOT NULL) AS acelerado
FROM leitura l LEFT JOIN sensor_dia s ON s.fk_leitura=l.id;

-- Insu+ | Views da visão geral por tratamento (dashboard)
-- =====================================================================
USE insumais;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_tratamentos AS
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

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_contexto AS
SELECT t.*, m.id AS idMeta, m.alturaInicial, m.alturaMeta, m.dtInicio, m.dtLimite,
       COALESCE(m.simulado, t.modoPadrao) AS simulado,
       COALESCE(m.dtInicio, CAST(t.dtCicloInit AS DATETIME)) AS inicioHistorico,
       COALESCE(r.diaAtual,NOW()) AS agora,
       CASE WHEN m.id IS NULL THEN COALESCE(r.diaAtual,NOW()) ELSE LEAST(COALESCE(r.diaAtual,NOW()), m.dtLimite) END AS referencia
FROM vw_dash_tratamentos t
LEFT JOIN meta m ON m.fk_amostra = t.idAmostra AND m.status = 'VIGENTE'
LEFT JOIN sensor_relogio r ON r.fk_canavial=t.idCanavial AND COALESCE(m.simulado,t.modoPadrao)=1;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_colmos AS
SELECT x.idCliente, x.idCanavial, x.idAmostra, x.idMeta, x.simulado,
       x.inicioHistorico, x.referencia, c.id AS idColmo
FROM vw_dash_contexto x
JOIN colmo c ON c.fk_amostra = x.idAmostra AND c.simulado = x.simulado
LEFT JOIN meta_colmo mc ON mc.fk_meta = x.idMeta AND mc.fk_colmo = c.id
WHERE (x.idMeta IS NULL AND c.ativo = 1) OR mc.fk_colmo IS NOT NULL;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_ultimas_leituras AS
SELECT c.*, l.altura, l.dtLeitura,
       UNIX_TIMESTAMP(l.dtLeitura) AS ts, UNIX_TIMESTAMP(l.dtReal) AS tsReal,
       CASE WHEN l.acelerado=1 THEN CASE WHEN c.referencia=(SELECT r.diaAtual FROM sensor_relogio r WHERE r.fk_canavial=c.idCanavial) THEN GREATEST(TIMESTAMPDIFF(SECOND,l.dtReal,NOW()), TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440) ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440 END ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia) END AS idadeSegundos
FROM vw_dash_colmos c
LEFT JOIN vw_leitura_relogio l ON l.id = (
    SELECT l2.id FROM vw_leitura_relogio l2
    WHERE l2.fk_colmo = c.idColmo AND l2.dtLeitura <= c.referencia
    ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
);

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_alturas AS
SELECT idCliente, idCanavial, idAmostra,
       COUNT(*) AS totalColmos,
       SUM(CASE WHEN altura >= 0 THEN 1 ELSE 0 END) AS colmosValidos,
       CASE WHEN COUNT(*) = SUM(CASE WHEN altura >= 0 THEN 1 ELSE 0 END)
            THEN AVG(altura) END AS alturaAtual,
       MAX(idadeSegundos) AS idadeMaxSegundos,
       MAX(ts) AS ultimaLeituraTs
FROM vw_dash_ultimas_leituras
GROUP BY idCliente, idCanavial, idAmostra;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_controle AS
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

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_alertas AS
SELECT t.idCliente, t.idCanavial, t.idAmostra,
       al.id, al.tipo, al.mensagem, al.dtGerado, c.identificacao
FROM vw_dash_tratamentos t
JOIN colmo c ON c.fk_amostra = t.idAmostra
JOIN alerta al ON al.fk_colmo = c.id
JOIN vw_dash_contexto x ON x.idAmostra=t.idAmostra AND c.simulado=x.simulado
WHERE al.status = 'ABERTO';

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_kpis AS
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

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_evolucao AS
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

CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_ritmo_diario AS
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
