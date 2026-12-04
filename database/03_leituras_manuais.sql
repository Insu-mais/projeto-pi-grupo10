-- Apenas colmos de produção física que não usam o coletor demonstrativo.
USE insumais;
SELECT ca.fk_cliente,ca.nome AS canavial,a.nome AS tratamento,c.id AS idColmo,c.identificacao,c.distanciaSolo,c.simulado FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial WHERE c.ativo=1;
SET @colmo=NULL; SET @altura=NULL; SET @data=NULL;
/*
INSERT INTO leitura (fk_colmo,distancia,altura,dtLeitura)
SELECT id,distanciaSolo-@altura,@altura,@data FROM colmo WHERE id=@colmo AND ativo=1 AND simulado=0 AND @altura BETWEEN 0 AND distanciaSolo AND @data<=NOW() AND NOT EXISTS(SELECT 1 FROM leitura l WHERE l.fk_colmo=colmo.id AND l.dtLeitura=@data);
*/
