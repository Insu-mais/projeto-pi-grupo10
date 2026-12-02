-- =====================================================================
-- Insu+ — BANCO v3 (Versao 1o semestre)
-- Recria as tabelas do zero localmente, mantendo a estrutura das 8 tabelas.
-- =====================================================================

-- use insumais;--

DROP TABLE IF EXISTS alerta;
DROP TABLE IF EXISTS leitura;
DROP TABLE IF EXISTS historico;
DROP TABLE IF EXISTS sensor;
DROP TABLE IF EXISTS colmo;
DROP TABLE IF EXISTS amostra;
DROP TABLE IF EXISTS canavial;
DROP TABLE IF EXISTS insumo;
DROP TABLE IF EXISTS usuario;
DROP TABLE IF EXISTS cliente;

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

CREATE TABLE leitura (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    fk_colmo INT NOT NULL,
    distancia DECIMAL(6,1) NOT NULL,
    altura DECIMAL(6,1) NOT NULL,
    dtLeitura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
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


