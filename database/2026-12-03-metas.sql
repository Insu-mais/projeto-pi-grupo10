-- Executar no banco insumais existente (MySQL 8.0.16+).
-- Não apaga tabelas nem altera metas antigas de canavial.
USE insumais;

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
    -- Somente uma meta vigente por amostra; as anteriores ficam no histórico.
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

-- Fixa o conjunto de colmos e as alturas iniciais usados em cada meta.
CREATE TABLE IF NOT EXISTS meta_colmo (
    fk_meta INT NOT NULL,
    fk_colmo INT NOT NULL,
    alturaInicial DECIMAL(6,1) NOT NULL,
    PRIMARY KEY (fk_meta, fk_colmo),
    FOREIGN KEY (fk_meta) REFERENCES meta(id),
    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)
);
