-- Modelo opcional; prefira os cadastros no site. Execute apenas depois de preencher o ID.
USE insumais;
SELECT id,razaoSocial FROM cliente;
SET @cliente=NULL;
/*
START TRANSACTION;
INSERT INTO canavial (fk_cliente,nome,metaAltura) VALUES (@cliente,'Canavial de apresentação',350);
SET @canavial=LAST_INSERT_ID();
INSERT INTO insumo (fk_cliente,nome,tipo) VALUES (@cliente,'Insumo A','Fertilizante') ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id);
SET @insumo=LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial,fk_insumo,nome,dtCicloInit) VALUES (@canavial,NULL,'Controle',CURRENT_DATE);
SET @controle=LAST_INSERT_ID();
INSERT INTO amostra (fk_canavial,fk_insumo,nome,dtCicloInit) VALUES (@canavial,@insumo,'Tratamento A',CURRENT_DATE);
SET @tratamento=LAST_INSERT_ID();
INSERT INTO colmo (fk_amostra,identificacao,distanciaSolo,simulado) VALUES (@controle,'CTRL-01',400,1),(@tratamento,'A-01',400,1);
COMMIT;
*/
