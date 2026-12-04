const SEGUNDOS_POR_DIA = 86400;

function media(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return null;
  const soma = valores.reduce((acumulador, valor) => acumulador + Number(valor), 0);
  return soma / valores.length;
}

// Coeficiente de variação (em %): mede o quanto os colmos variam em torno da média
function cv(valores) {
  if (!Array.isArray(valores) || valores.length < 2) return null;
  const mediaValor = media(valores);
  if (!mediaValor || mediaValor <= 0) return null;

  const somaQuadradosDiferenca = valores.map((valor) => (Number(valor) - mediaValor) ** 2);
  const variancia = media(somaQuadradosDiferenca);
  return (Math.sqrt(variancia) / mediaValor) * 100;
}

function calcularDiasEntre(dataInicial, dataFinal) {
  if (!dataInicial || !dataFinal) return 0;
  const msInicio = Date.parse(`${dataInicial}T00:00:00Z`);
  const msFim = Date.parse(`${dataFinal}T00:00:00Z`);
  return (msFim - msInicio) / 1000 / SEGUNDOS_POR_DIA;
}

// Um dia só é comparável quando todos os colmos da coorte possuem leitura.
function comparar(grupos, pontos, ciclo, modo) {
  const selecionados = grupos.filter(
    (grupo) => grupo.ciclo === ciclo && Number(grupo.simulado) === Number(modo)
  );
  const controles = selecionados.filter((grupo) => grupo.idInsumo === null);

  // Mapa: idAmostra -> (Map de dia -> altura)
  const leiturasPorAmostra = new Map(
    selecionados.map((grupo) => [Number(grupo.id), new Map()])
  );

  for (const ponto of pontos) {
    const mapaAmostra = leiturasPorAmostra.get(Number(ponto.idAmostra));
    const alturaNum = Number(ponto.altura);
    if (mapaAmostra && ponto.altura !== null && Number.isFinite(alturaNum)) {
      mapaAmostra.set(ponto.dia, alturaNum);
    }
  }

  const participantes = selecionados.filter(
    (grupo) => leiturasPorAmostra.get(Number(grupo.id)).size >= 2
  );

  const datasComparaveis = participantes.length
    ? [...leiturasPorAmostra.get(Number(participantes[0].id)).keys()]
        .filter((dia) => participantes.every((grupo) => leiturasPorAmostra.get(Number(grupo.id)).has(dia)))
        .sort()
    : [];

  const inicio = datasComparaveis[0] || null;
  const fim = datasComparaveis.at(-1) || null;
  const dias = calcularDiasEntre(inicio, fim);

  const controleUnico = controles.length === 1 ? controles[0] : null;

  const calcularCrescimento = (grupo) => {
    const mapaAmostra = leiturasPorAmostra.get(Number(grupo.id));
    if (!mapaAmostra || dias <= 0 || !mapaAmostra.has(inicio) || !mapaAmostra.has(fim)) {
      return null;
    }
    return mapaAmostra.get(fim) - mapaAmostra.get(inicio);
  };

  const crescimentoControle = controleUnico ? calcularCrescimento(controleUnico) : null;

  const linhas = selecionados.map((grupo) => {
    const mapaAmostra = leiturasPorAmostra.get(Number(grupo.id));
    const crescimento = calcularCrescimento(grupo);
    const temAlturaFinal = dias > 0 && mapaAmostra && mapaAmostra.has(fim);
    const alturaFinal = temAlturaFinal ? mapaAmostra.get(fim) : null;
    const ritmoDiario = crescimento === null ? null : crescimento / dias;
    const ganhoSobreControle =
      grupo.idInsumo === null || crescimento === null || crescimentoControle === null
        ? null
        : crescimento - crescimentoControle;

    const pontosGrupo = datasComparaveis
      .filter((dia) => mapaAmostra && mapaAmostra.has(dia))
      .map((dia) => ({ dia, altura: mapaAmostra.get(dia) }));

    return {
      ...grupo,
      altura: alturaFinal,
      crescimento,
      ritmo: ritmoDiario,
      ganho: ganhoSobreControle,
      pontos: pontosGrupo
    };
  });

  // Para 'cv', menor valor significa maior uniformidade; nos demais campos, maior é melhor
  const buscarLider = (campo) => {
    const candidatos = linhas.filter(
      (item) => item.idInsumo !== null && item[campo] !== null && Number.isFinite(item[campo])
    );
    candidatos.sort((a, b) => (campo === 'cv' ? a[campo] - b[campo] : b[campo] - a[campo]));
    return candidatos[0] || null;
  };

  return {
    inicio,
    fim,
    dias,
    grupos: linhas,
    controle: controleUnico?.id ?? null,
    controleAmbiguo: controles.length !== 1,
    maiorGanho: buscarLider('ganho'),
    maiorRitmo: buscarLider('ritmo'),
    maiorUniformidade: buscarLider('cv')
  };
}

module.exports = { cv, media, comparar };