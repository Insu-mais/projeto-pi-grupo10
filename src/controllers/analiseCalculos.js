const DIA = 86400;
const media = a => a.length ? a.reduce((s,n)=>s+n,0)/a.length : null;
function cv(a){const m=media(a);return a.length>=2 && m>0 ? Math.sqrt(media(a.map(n=>(n-m)**2)))/m*100 : null;}
// Um dia só é comparável quando todos os colmos da coorte possuem leitura.
function comparar(grupos, pontos, ciclo, modo){
    const selecionados=grupos.filter(g=>g.ciclo===ciclo && Number(g.simulado)===modo);
    const controles=selecionados.filter(g=>g.idInsumo===null);
    const tratados=selecionados.filter(g=>g.idInsumo!==null);
    const mapa=new Map(selecionados.map(g=>[Number(g.id),new Map()]));
    for(const p of pontos){const m=mapa.get(Number(p.idAmostra));if(m&&p.altura!==null&&Number.isFinite(Number(p.altura)))m.set(p.dia,Number(p.altura));}
    const participantes=selecionados.filter(g=>mapa.get(Number(g.id)).size>=2);
    const datas=participantes.length ? [...mapa.get(Number(participantes[0].id)).keys()].filter(d=>participantes.every(g=>mapa.get(Number(g.id)).has(d))).sort() : [];
    const inicio=datas[0]||null, fim=datas.at(-1)||null;
    const dias=inicio&&fim?(Date.parse(fim+'T00:00:00Z')-Date.parse(inicio+'T00:00:00Z'))/1000/DIA:0;
    const controle=controles.length===1?controles[0]:null;
    const crescimento=g=>{const m=mapa.get(Number(g.id));return dias>0&&m.has(inicio)&&m.has(fim)?m.get(fim)-m.get(inicio):null;};
    const gc=controle?crescimento(controle):null;
    const linhas=selecionados.map(g=>{const m=mapa.get(Number(g.id));const c=crescimento(g);return {...g,altura:dias>0&&m.has(fim)?m.get(fim):null,crescimento:c,ritmo:c===null?null:c/dias,ganho:g.idInsumo===null||c===null||gc===null?null:c-gc,pontos:datas.filter(d=>m.has(d)).map(d=>({dia:d,altura:m.get(d)}))};});
    const lider=campo=>linhas.filter(g=>g.idInsumo!==null&&g[campo]!==null&&Number.isFinite(g[campo])).sort((a,b)=>campo==='cv'?a[campo]-b[campo]:b[campo]-a[campo])[0]||null;
    return {inicio,fim,dias,grupos:linhas,controle:controle?.id??null,controleAmbiguo:controles.length!==1,maiorGanho:lider('ganho'),maiorRitmo:lider('ritmo'),maiorUniformidade:lider('cv')};
}
module.exports={cv,media,comparar};
