// Todas as medidas em centímetros. Variação de leitura, não crescimento biológico acelerado.
const arredondar = n => Math.round(n * 10) / 10;
function alturaSimulada(random = Math.random) { return arredondar(240 + (random() - 0.5) * 4); }
function interpretarSerial(linha) {
    const primeiro = String(linha).split(';')[0].trim();
    if (!/^\d+(?:\.\d+)?$/.test(primeiro)) return null;
    const distancia = Number(primeiro);
    return Number.isFinite(distancia) && distancia > 0 ? distancia : null;
}
function medir(distancia, referencia) {
    if (!Number.isFinite(distancia) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9 || distancia <= 0 || distancia > referencia) return null;
    const d = arredondar(distancia), r = arredondar(referencia);
    if (d <= 0 || d > r) return null;
    return { distancia: d, altura: arredondar(r - d), referencia: r };
}
// Incremento diário de demonstração, em cm/dia simulado. Desacelera perto da maturidade.
function crescerDia(medida, anterior, random = Math.random, teto = 350) {
    const limite = arredondar(Math.min(teto, medida.referencia - 0.1));
    const ultima = anterior ? Number(anterior.altura) : null;
    if (ultima !== null && ultima > medida.referencia - 0.1) return null;
    // Históricos anteriores acima do teto não são reduzidos.
    const maximo = Math.max(limite, ultima ?? medida.altura);
    const base = ultima ?? Math.min(medida.altura, maximo);
    const fator = Math.max(0.15, Math.min(1, (maximo-base)/70));
    const incremento = anterior ? arredondar(Math.max(0.1, (0.6 + random()*1.2)*fator)) : 0;
    const altura = arredondar(Math.min(maximo, base + incremento));
    const realAnterior = anterior?.alturaReal == null ? null : Number(anterior.alturaReal);
    return {altura, distancia:arredondar(medida.referencia-altura), crescimentoAcumulado:arredondar(Number(anterior?.crescimentoAcumulado||0)+altura-base), quedaDetectada:realAnterior!==null && medida.altura<realAnterior};
}
function usaArduino(colmo, modo) { return Number(colmo.padrao)===1 && modo==='hibrido'; }
module.exports = {alturaSimulada, interpretarSerial, medir, crescerDia, usaArduino};
