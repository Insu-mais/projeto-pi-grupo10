const db=require('../database/config');
const {cv,media,comparar}=require('./analiseCalculos');
const id=v=>/^\d+$/.test(String(v))&&Number(v)>0&&Number.isSafeInteger(Number(v));
const falha=(status,message)=>Object.assign(new Error(message),{status});
const proteger=fn=>async(req,res)=>{try{if(!id(req.usuario?.idCliente))throw falha(401,'Sessão inválida.');await fn(req,res);}catch(e){if(!e.status)console.error(e);res.status(e.status||500).json({mensagem:e.status?e.message:'Não foi possível consultar os dados.'});}};
const num=v=>v===null||v===undefined?null:Number(v);
const silencio=Math.max(1,Number(process.env.SILENCIO_MIN)||60)*60;
const validos=rows=>rows.filter(r=>r.altura!==null&&Number(r.altura)>=0&&r.idade!==null&&Number(r.idade)>=0&&Number(r.idade)<=silencio);
async function snapshot(fn){const c=await db.pool.getConnection();try{await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');await c.beginTransaction();const r=await fn(async(sql,args)=>(await c.execute(sql,args))[0]);await c.commit();return r;}catch(e){await c.rollback();throw e;}finally{c.release();}}
const comparacao=proteger(async(req,res)=>{
    if(!id(req.query.canavial))throw falha(400,'Informe o canavial.');
    const args=[req.usuario.idCliente,Number(req.query.canavial)];
    const result=await snapshot(async q=>{
        if(!(await q('SELECT id FROM canavial WHERE fk_cliente=? AND id=? AND ativo=1',args)).length)throw falha(404,'Canavial não encontrado.');
        const grupos=await q(`SELECT idAmostra AS id, amostra AS nome, idInsumo, insumo, DATE_FORMAT(dtCicloInit,'%Y-%m-%d') AS ciclo, modoPadrao AS simulado FROM vw_dash_tratamentos WHERE idCliente=? AND idCanavial=? AND insumoAtivo=1 ORDER BY dtCicloInit DESC, insumo, idAmostra`,args);
        const ciclos=[...new Set(grupos.map(g=>g.ciclo))];const ciclo=req.query.ciclo||ciclos[0]||null;
        if(ciclo&&!ciclos.includes(ciclo))throw falha(400,'Ciclo não encontrado.');
        const modos=[...new Set(grupos.filter(g=>g.ciclo===ciclo).map(g=>Number(g.simulado)))].sort();
        const modo=req.query.modo===undefined?modos[0]??0:Number(req.query.modo);
        if(![0,1].includes(modo)||modos.length&&!modos.includes(modo))throw falha(400,'Modo de dados inválido.');
        const gs=grupos.filter(g=>g.ciclo===ciclo&&Number(g.simulado)===modo);
        if(!gs.length)return {ciclos,ciclo,modos,modo,grupos:[],inicio:null,fim:null};
        // Coorte atual e mesmo ciclo/modo: uma leitura por colmo por dia, cobertura integral.
        const pts=await q(`WITH coorte AS (
            SELECT t.idAmostra,c.id FROM vw_dash_tratamentos t JOIN colmo c ON c.fk_amostra=t.idAmostra AND c.ativo=1 AND c.simulado=t.modoPadrao
            WHERE t.idCliente=? AND t.idCanavial=? AND t.dtCicloInit=? AND t.modoPadrao=? AND t.insumoAtivo=1
        ), porDia AS (
            SELECT c.idAmostra,c.id,DATE(l.dtLeitura) dia,l.altura,ROW_NUMBER() OVER(PARTITION BY c.id,DATE(l.dtLeitura) ORDER BY l.dtLeitura DESC,l.id DESC) rn
            FROM coorte c JOIN vw_leitura_relogio l ON l.fk_colmo=c.id WHERE l.dtLeitura>=? AND l.dtLeitura<=COALESCE((SELECT r.diaAtual FROM sensor_relogio r JOIN amostra a ON a.fk_canavial=r.fk_canavial WHERE a.id=c.idAmostra AND l.acelerado=1),NOW())
        ), totais AS (SELECT idAmostra,COUNT(*) total FROM coorte GROUP BY idAmostra)
        SELECT p.idAmostra,DATE_FORMAT(p.dia,'%Y-%m-%d') dia,AVG(p.altura) altura,COUNT(*) medidos FROM porDia p JOIN totais t ON t.idAmostra=p.idAmostra
        WHERE p.rn=1 AND p.altura>=0 GROUP BY p.idAmostra,p.dia,t.total HAVING COUNT(*)=t.total ORDER BY p.dia`,[...args,ciclo,modo,ciclo]);
        const atuais=await q(`SELECT t.idAmostra,c.id,l.altura,CASE WHEN t.modoPadrao=1 AND NOT EXISTS(SELECT 1 FROM sensor_relogio r WHERE r.fk_canavial=t.idCanavial) THEN TIMESTAMPDIFF(SECOND,l.dtLeitura,x.agora) ELSE TIMESTAMPDIFF(SECOND,l.dtReal,NOW()) END idade FROM vw_dash_tratamentos t JOIN vw_dash_contexto x ON x.idAmostra=t.idAmostra JOIN colmo c ON c.fk_amostra=t.idAmostra AND c.ativo=1 AND c.simulado=t.modoPadrao LEFT JOIN vw_leitura_relogio l ON l.id=(SELECT l2.id FROM vw_leitura_relogio l2 WHERE l2.fk_colmo=c.id AND l2.dtLeitura BETWEEN t.dtCicloInit AND x.agora ORDER BY l2.dtLeitura DESC,l2.id DESC LIMIT 1) WHERE t.idCliente=? AND t.idCanavial=? AND t.dtCicloInit=? AND t.modoPadrao=? AND t.insumoAtivo=1`,[...args,ciclo,modo]);
        const metas=await q('SELECT idAmostra,simulado,progressoMeta,totalColmos,colmosValidos,idadeMaxSegundos FROM vw_dash_kpis WHERE idCliente=? AND idCanavial=? AND dtCicloInit=?',[...args,ciclo]);
        for(const g of gs){const r=atuais.filter(a=>Number(a.idAmostra)===Number(g.id));const v=validos(r);g.cv=r.length===v.length?cv(v.map(a=>Number(a.altura))):null;g.cobertura={total:r.length,medidos:v.length};const m=metas.find(a=>Number(a.idAmostra)===Number(g.id));g.progresso=m&&Number(m.simulado)===modo&&Number(m.totalColmos)>0&&Number(m.totalColmos)===Number(m.colmosValidos)&&m.idadeMaxSegundos!==null&&Number(m.idadeMaxSegundos)<=silencio?num(m.progressoMeta):null;}
        const [relogio]=await q("SELECT fk_canavial FROM sensor_relogio WHERE fk_canavial=?",[args[1]]);return {ciclos,ciclo,modos,modo,acelerado:modo===1&&Boolean(relogio),...comparar(gs,pts,ciclo,modo)};
    });res.json(result);
});
const detalhes=proteger(async(req,res)=>{
    if(!id(req.query.canavial)||!id(req.query.amostra))throw falha(400,'Informe o tratamento.');
    const args=[req.usuario.idCliente,Number(req.query.canavial),Number(req.query.amostra)];
    const result=await snapshot(async q=>{
        const [g]=await q('SELECT idAmostra AS id,amostra AS nome,insumo,simulado,idMeta,alturaMeta,UNIX_TIMESTAMP(referencia) referencia FROM vw_dash_contexto WHERE idCliente=? AND idCanavial=? AND idAmostra=?',args);if(!g)throw falha(404,'Tratamento não encontrado.');
        const rows=await q(`SELECT v.idColmo AS id,c.identificacao,v.altura,v.ts,v.idadeSegundos AS idade,c.ativo,mc.alturaInicial FROM vw_dash_ultimas_leituras v JOIN colmo c ON c.id=v.idColmo LEFT JOIN meta_colmo mc ON mc.fk_meta=v.idMeta AND mc.fk_colmo=c.id WHERE v.idCliente=? AND v.idCanavial=? AND v.idAmostra=? ORDER BY c.identificacao`,args);
        const vv=validos(rows), completa=rows.length>0&&vv.length===rows.length, valores=vv.map(a=>Number(a.altura));
        const historico=await q(`SELECT m.id,m.alturaInicial,m.alturaMeta,DATE_FORMAT(m.dtInicio,'%Y-%m-%d %H:%i') inicio,DATE_FORMAT(m.dtLimite,'%Y-%m-%d %H:%i') limite,m.status,m.simulado FROM meta m JOIN amostra a ON a.id=m.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial WHERE ca.fk_cliente=? AND ca.id=? AND a.id=? ORDER BY m.dtInicio DESC,m.id DESC`,args);
        return {grupo:g,colmos:rows.map(r=>({...r,altura:num(r.altura),recente:vv.includes(r)})),altura:completa?media(valores):null,cv:completa?cv(valores):null,crescimento:completa&&g.idMeta!==null&&vv.every(r=>r.alturaInicial!==null)?media(vv.map(r=>Number(r.altura)-Number(r.alturaInicial))):null,atingiram:completa&&g.idMeta!==null?valores.filter(v=>v>=Number(g.alturaMeta)).length:null,historico,referencia:Number(g.referencia)};
    });res.json(result);
});
module.exports={comparacao,detalhes};
