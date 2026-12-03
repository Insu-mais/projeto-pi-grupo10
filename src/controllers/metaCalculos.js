// Funções puras: os dados chegam do MySQL; os resultados não são persistidos.
const DIA = 86400;
const media = valores => valores.length ? valores.reduce((s, v) => s + Number(v), 0) / valores.length : null;

function calcular(meta, atual, agora, referencia, tolerancia = 2) {
    if (!meta) return null;
    const inicial = Number(meta.alturaInicial);
    const alvo = Number(meta.alturaMeta);
    const inicio = Number(meta.inicio);
    const limite = Number(meta.limite);
    const total = (limite - inicio) / DIA;
    const decorridos = Math.max(0, (referencia - inicio) / DIA);
    const restantes = Math.max(0, (limite - agora) / DIA);
    const necessario = (alvo - inicial) / total;
    const esperado = Math.min(100, decorridos / total * 100);
    const base = { inicial, alvo, total, decorridos, restantes, necessario, esperado,
        progresso: null, ritmo: null, ritmoRestante: null, projetada: null, desvio: null,
        status: 'SEM_DADOS' };
    if (atual === null || !Number.isFinite(atual)) return base;
    const progresso = (atual - inicial) / (alvo - inicial) * 100;
    const ritmo = decorridos >= 1 ? (atual - inicial) / decorridos : null;
    const ritmoRestante = restantes > 0 ? Math.max(0, alvo - atual) / restantes : null;
    const projetada = ritmo === null ? null : Math.max(0, atual + ritmo * restantes);
    const desvio = progresso - esperado;
    let status = 'DENTRO';
    if (agora >= limite) status = atual >= alvo ? 'ATINGIDA_NO_PRAZO' : 'PRAZO_VENCIDO';
    else if (atual >= alvo) status = 'ATINGIDA';
    else if (desvio < -tolerancia) status = 'ABAIXO';
    else if (desvio > tolerancia) status = 'ACIMA';
    return { ...base, progresso, ritmo, ritmoRestante, projetada, desvio, status };
}

function intervalos(pontos) {
    return pontos.slice(1).map((p, i) => {
        const anterior = pontos[i];
        const dias = (p.ts - anterior.ts) / DIA;
        return { inicio: anterior.ts, fim: p.ts, dias, ritmo: dias >= 0.5 ? (p.altura - anterior.altura) / dias : null };
    }).filter(p => p.ritmo !== null);
}
module.exports = { calcular, media, intervalos, DIA };
