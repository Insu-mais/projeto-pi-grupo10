// Funções utilitárias de validação e erros HTTP.
// Mantém as mesmas regras usadas pelos controllers originais para não alterar comportamento.

function erroHttp(status, mensagem) {
    return Object.assign(new Error(mensagem), { status });
}

function idPositivo(v) {
    return /^\d+$/.test(String(v)) && Number.isSafeInteger(Number(v)) && Number(v) > 0;
}

function texto(v, max, required = true) {
    if (typeof v !== 'string' || v.trim().length > max || (required && !v.trim())) {
        throw erroHttp(400, 'Texto inválido.');
    }
    return v.trim();
}

function decimalPositivaUmaCasa(v) {
    const n = Number(v);
    if (
        v === '' ||
        v === null ||
        !Number.isFinite(n) ||
        n <= 0 ||
        n > 99999.9 ||
        Math.abs(n * 10 - Math.round(n * 10)) > 1e-7
    ) {
        throw erroHttp(400, 'Informe medida positiva com uma casa decimal.');
    }
    return n;
}

function dataISO(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw erroHttp(400, 'Data inválida.');
    const dt = new Date(v);
    if (!Number.isFinite(dt.getTime())) throw erroHttp(400, 'Data inválida.');
    if (dt.toISOString().slice(0, 10) !== v) throw erroHttp(400, 'Data inválida.');
    return v;
}

function bool01(v) {
    if (!([0, 1, '0', '1', true, false].includes(v))) throw erroHttp(400, 'Valor inválido.');
    return Number(v);
}

module.exports = {
    erroHttp,
    idPositivo,
    texto,
    decimalPositivaUmaCasa,
    dataISO,
    bool01,
};

