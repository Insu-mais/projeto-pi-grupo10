const SEGUNDOS_POR_DIA = 86400;
function media(valores) { return Array.isArray(valores)&&valores.length ? valores.reduce((a,v)=>a+Number(v),0)/valores.length : null; }
function cv(valores) { if(!Array.isArray(valores)||valores.length<2)return null; const m=media(valores);return m>0?Math.sqrt(media(valores.map(v=>(Number(v)-m)**2)))/m*100:null; }
function calcularDiasEntre(inicio,fim){return inicio&&fim?(Date.parse(fim+'T00:00:00Z')-Date.parse(inicio+'T00:00:00Z'))/1000/SEGUNDOS_POR_DIA:0;}
function comparar(grupos,pontos,ciclo,modo){
 const selecionados=grupos.filter(g=>g.ciclo===ciclo&&Number(g.simulado)===Number(modo));const controles=selecionados.filter(g=>g.idInsumo===null);
 const mapas=new Map(selecionados.map(g=>[Number(g.id),new Map()]));
 for(const p of pontos){const m=mapas.get(Number(p.idAmostra));if(m&&p.altura!==null&&Number.isFinite(Number(p.altura)))m.set(p.dia,Number(p.altura));}
 const participantes=selecionados.filter(g=>mapas.get(Number(g.id)).size>=2);
 const datas=participantes.length?[...mapas.get(Number(participantes[0].id)).keys()].filter(d=>participantes.every(g=>mapas.get(Number(g.id)).has(d))).sort():[];
 const inicio=datas[0]||null,fim=datas.at(-1)||null,dias=calcularDiasEntre(inicio,fim),controle=controles.length===1?controles[0]:null;
 const crescimento=g=>{const m=mapas.get(Number(g.id));return m&&dias>0&&m.has(inicio)&&m.has(fim)?m.get(fim)-m.get(inicio):null;};
 const cc=controle?crescimento(controle):null;
 const linhas=selecionados.map(g=>{const m=mapas.get(Number(g.id)),c=crescimento(g);return {...g,altura:dias>0&&m?.has(fim)?m.get(fim):null,crescimento:c,ritmo:c===null?null:c/dias,ganho:g.idInsumo===null||c===null||cc===null?null:c-cc,pontos:datas.filter(d=>m?.has(d)).map(d=>({dia:d,altura:m.get(d)}))};});
 const lider=campo=>linhas.filter(g=>g.idInsumo!==null&&g[campo]!==null&&Number.isFinite(g[campo])).sort((a,b)=>campo==='cv'?a[campo]-b[campo]:b[campo]-a[campo])[0]||null;
 return {inicio,fim,dias,grupos:linhas,controle:controle?.id??null,controleAmbiguo:controles.length!==1,maiorGanho:lider('ganho'),maiorRitmo:lider('ritmo'),maiorUniformidade:lider('cv')};
}
module.exports={cv,media,comparar};
