// Interpretação dos indicadores existentes; não altera fórmulas nem dados.
(function () {
    const numero = n => n !== null && n !== undefined && Number.isFinite(Number(n));
    const fmt = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const resultado = (texto, estado = 'neutro') => ({ texto, estado });

    function visaoGeral(p) {
        const m = p.metricas;
        if (!m) return resultado('Sem meta definida. Cadastre uma meta para acompanhar o crescimento planejado.');
        if (m.status === 'SEM_DADOS' || !numero(m.progresso)) return resultado('Leituras insuficientes ou desatualizadas. Registre medições recentes de todos os colmos monitorados.', 'atencao');
        if (m.status === 'ATINGIDA_NO_PRAZO') return resultado('Meta atingida no prazo, conforme as medições disponíveis.', 'positivo');
        if (m.status === 'PRAZO_VENCIDO') return resultado('O prazo terminou sem atingir a altura desejada.', 'atencao');
        if (m.status === 'ATINGIDA') return resultado('A altura desejada já foi atingida.', 'positivo');
        const texto = { ACIMA: 'Crescimento acima do planejado.', DENTRO: 'Crescimento dentro do esperado.', ABAIXO: 'Crescimento abaixo do planejado.' }[m.status] || 'Acompanhe as medições do tratamento.';
        let complemento = '';
        let estado = m.status === 'ABAIXO' ? 'atencao' : m.status === 'ACIMA' ? 'positivo' : 'neutro';
        if (numero(m.projetada) && numero(m.alvo) && m.restantes > 0) {
            if (m.projetada < m.alvo) {
                complemento = ` Mantido o ritmo atual, a projeção fica ${fmt(m.alvo - m.projetada)} cm abaixo da meta.`;
                estado = 'atencao';
            } else complemento = ' Mantido o ritmo atual, a projeção indica que a meta poderá ser atingida no prazo.';
        }
        return resultado(texto + complemento, estado);
    }

    function comparacao(p) {
        if (!(p.dias > 0)) return resultado('Ainda não há medições suficientes em datas comuns para comparar os tratamentos.', 'atencao');
        const nome = g => g.nome === g.insumo ? g.insumo : `${g.insumo} · ${g.nome}`;
        const g = p.maiorGanho;
        const r = p.maiorRitmo;
        const ritmo = r && numero(r.ritmo) ? ` Maior crescimento diário entre os insumos: ${nome(r)} (${fmt(r.ritmo)} cm/dia).` : '';
        if (p.controleAmbiguo || !g || !numero(g.ganho)) return resultado('Não há grupo de controle comparável para calcular o ganho.' + ritmo, 'atencao');
        if (g.ganho < 0) return resultado(`Nenhum insumo superou o crescimento do controle no período. Maior ganho relativo: ${nome(g)} (${fmt(g.ganho)} cm).` + ritmo, 'atencao');
        if (Number(g.ganho) === 0) return resultado(`Nenhum insumo superou o controle; o maior ganho relativo foi de 0 cm (${nome(g)}).` + ritmo);
        const empate = (p.grupos || []).filter(x => x.idInsumo !== null && numero(x.ganho) && Number(x.ganho) === Number(g.ganho));
        const lideres = empate.length > 1 ? empate.map(nome).join(', ') : nome(g);
        return resultado(`${lideres}: maior ganho observado sobre o controle (+${fmt(g.ganho)} cm) no período comum.` + ritmo, 'positivo');
    }
    const api = { visaoGeral, comparacao };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else window.InsuConclusoes = api;
})();
