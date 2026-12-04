const database=require('../database/config');
const MARCADOR='ARDUINO-AO-VIVO-01';
async function listar(req,res){try{const id=req.usuario?.idCliente;if(!id)return res.status(400).json({mensagem:'Cliente não identificado no token.'});return res.json(await database.executar(`SELECT ca.id,ca.nome,ca.metaAltura,EXISTS(SELECT 1 FROM amostra a JOIN colmo c ON c.fk_amostra=a.id WHERE a.fk_canavial=ca.id AND c.identificacao=? AND c.simulado=0) AS aoVivo,EXISTS(SELECT 1 FROM amostra a JOIN colmo c ON c.fk_amostra=a.id WHERE a.fk_canavial=ca.id AND c.simulado=1 AND c.ativo=1) AS temSimulados FROM canavial ca WHERE ca.fk_cliente=? AND ca.ativo=1 ORDER BY ca.id`,[MARCADOR,id]));}catch(e){console.error(e);return res.status(500).json({mensagem:'Erro ao listar canaviais'});}}
async function aoVivo(req,res){
    const id=req.usuario?.idCliente, canavial=Number(req.params.id);
    if(!id || !Number.isSafeInteger(canavial)||canavial<=0)return res.status(400).json({mensagem:'Canavial inválido.'});
    try{
        const [c]=await database.executar(`SELECT c.id,c.distanciaSolo,c.identificacao FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial WHERE ca.id=? AND ca.fk_cliente=? AND ca.ativo=1 AND c.ativo=1 AND c.simulado=0 AND c.identificacao=? AND a.status='EM_ANDAMENTO'`,[canavial,id,MARCADOR]);
        if(!c)return res.status(404).json({mensagem:'Sensor físico não encontrado neste canavial.'});
        const linhas=await database.executar(`SELECT CAST(id AS CHAR) AS id,distancia,altura,UNIX_TIMESTAMP(dtLeitura) AS ts,TIMESTAMPDIFF(SECOND,dtLeitura,NOW()) AS idadeSegundos FROM leitura WHERE fk_colmo=? ORDER BY dtLeitura DESC,id DESC LIMIT 60`,[c.id]);
        const ultima=linhas[0]||null;
        return res.json({referencia:Number(c.distanciaSolo),identificacao:c.identificacao,online:!!ultima&&Number(ultima.idadeSegundos)>=0&&Number(ultima.idadeSegundos)<=10,ultima,pontos:linhas.reverse()});
    }catch(e){console.error(e.code||e.message);return res.status(500).json({mensagem:'Não foi possível consultar as leituras físicas.'});}
}
module.exports={listar,aoVivo};
