// Funções puras: os dados chegam do MySQL; os resultados não são persistidos.
const DIA = 86400;

function media(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return null;
  const soma = valores.reduce((acumulador, valor) => acumulador + Number(valor), 0);
  return soma / valores.length;
}

function classificarStatusMeta({ atual, alvo, agora, limite, desvio, tolerancia }) {
  if (agora >= limite) {
    return atual >= alvo ? 'ATINGIDA_NO_PRAZO' : 'PRAZO_VENCIDO';
  }
  if (atual >= alvo) return 'ATINGIDA';
  if (desvio < -tolerancia) return 'ABAIXO';
  if (desvio > tolerancia) return 'ACIMA';
  return 'DENTRO';
}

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
  const esperado = Math.min(100, (decorridos / total) * 100);

  const resumoBase = {
    inicial,
    alvo,
    total,
    decorridos,
    restantes,
    necessario,
    esperado,
    progresso: null,
    ritmo: null,
    ritmoRestante: null,
    projetada: null,
    desvio: null,
    status: 'SEM_DADOS'
  };

  if (atual === null || !Number.isFinite(atual)) {
    return resumoBase;
  }

  const progresso = ((atual - inicial) / (alvo - inicial)) * 100;
  const ritmo = decorridos >= 1 ? (atual - inicial) / decorridos : null;
  const ritmoRestante = restantes > 0 ? Math.max(0, alvo - atual) / restantes : null;
  const projetada = ritmo === null ? null : Math.max(0, atual + ritmo * restantes);
  const desvio = progresso - esperado;
  const status = classificarStatusMeta({ atual, alvo, agora, limite, desvio, tolerancia });

  return {
    ...resumoBase,
    progresso,
    ritmo,
    ritmoRestante,
    projetada,
    desvio,
    status
  };
}

function intervalos(pontos) {
  return pontos
    .slice(1)
    .map((pontoAtual, indice) => {
      const pontoAnterior = pontos[indice];
      const dias = (pontoAtual.ts - pontoAnterior.ts) / DIA;
      const ritmo = dias >= 0.5 ? (pontoAtual.altura - pontoAnterior.altura) / dias : null;
      return {
        inicio: pontoAnterior.ts,
        fim: pontoAtual.ts,
        dias,
        ritmo
      };
    })
    .filter((intervalo) => intervalo.ritmo !== null);
}

module.exports = { calcular, media, intervalos, DIA };