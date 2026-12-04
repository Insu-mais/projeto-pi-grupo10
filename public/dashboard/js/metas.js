// Visão geral de uma amostra por vez. Aproveita a sessão da Insu+.
document.addEventListener('DOMContentLoaded', async () => {
    const $ = id => document.getElementById(id);
    if (!Auth.ensure()) return;
    const usuario = Auth.getUser() || {};
    const texto = (id, v) => { $(id).textContent = v; };
    const fmt = n => n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const medida = (n, u) => n === null || n === undefined ? '—' : `${fmt(n)} ${u}`;
    const sinal = n => n === null || n === undefined ? '—' : `${n > 0 ? '+' : ''}${fmt(n)}`;
    const dias = s => s / 86400;
    const estado = { SEM_DADOS:'Leituras insuficientes ou desatualizadas', DENTRO:'Dentro do esperado', ABAIXO:'Abaixo do esperado', ACIMA:'Acima do esperado', ATINGIDA:'Meta atingida', ATINGIDA_NO_PRAZO:'Meta atingida no prazo', PRAZO_VENCIDO:'Prazo encerrado sem atingir a meta' };
    let versao = 0, painel = null, graficoMeta = null, graficoRitmo = null;
    texto('dash-usuario-nome', usuario.nomeUsuario || usuario.nome || 'usuário');
    texto('dash-usuario-cliente', usuario.razaoSocial || usuario.nome || 'Cliente');
    texto('dash-usuario-perfil', usuario.perfil || '—');
    $('sair').addEventListener('click', e => { e.preventDefault(); Auth.logout(); });

    async function request(path, opts = {}) {
        const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Auth.getToken() } });
        if (res.status === 401) { Auth.logout(); throw new Error('Sessão expirada.'); }
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body && body.mensagem || 'Não foi possível consultar a API.');
        return body;
    }
    const filtros = () => new URLSearchParams({ canavial: $('select-canavial').value, amostra: $('select-tratamento').value });
    function preencher(select, itens, rotulo, selecionado) {
        select.replaceChildren();
        for (const item of itens) { const op = document.createElement('option'); op.value = item.id; op.textContent = rotulo(item); select.append(op); }
        if (itens.some(i => String(i.id) === String(selecionado))) select.value = String(selecionado);
        select.disabled = !itens.length;
    }
    function limpar() {
        painel = null; $('painel-meta').hidden = true; $('form-meta').hidden = true;
        if (graficoMeta) { graficoMeta.destroy(); graficoMeta = null; }
        if (graficoRitmo) { graficoRitmo.destroy(); graficoRitmo = null; }
    }
    function status(msg, alerta = false) { texto('mensagem-painel', msg); $('mensagem-painel').classList.toggle('estado-alerta', alerta); }
    async function carregarGrupos(escolhido) {
        const v = ++versao; limpar(); $('atualizar').disabled = true; $('select-tratamento').disabled = true; $('select-tratamento').replaceChildren();
        status('Carregando tratamentos...');
        try {
            const itens = await request('/dashboard/tratamentos?' + new URLSearchParams({ canavial: $('select-canavial').value }));
            if (v !== versao) return;
            preencher($('select-tratamento'), itens, i => itens.filter(x => x.idInsumo === i.idInsumo).length > 1 ? `${i.insumo} — ${i.amostra}` : i.insumo, escolhido);
            if (!itens.length) { status('Nenhum tratamento cadastrado neste canavial.'); return; }
            await carregarPainel();
        } catch (e) { if (v === versao) status(e.message, true); }
    }
    async function carregarPainel() {
        if (!$('select-tratamento').value) return;
        const v = ++versao; limpar(); $('atualizar').disabled = true; status('Carregando dados do tratamento...');
        const query = filtros();
        try {
            const p = await request('/dashboard/tratamento?' + query);
            if (v !== versao) return;
            painel = p;
            history.replaceState(null, '', '?' + query); Insu.nav($('select-canavial').value,$('select-tratamento').value);
            $('painel-meta').hidden = false;
            renderizar(p);
            status('');
        } catch (e) { if (v === versao) { limpar(); status(e.message, true); } }
        finally { if (v === versao) $('atualizar').disabled = false; }
    }
    function renderizar(p) {
        const m = p.metricas;
        texto('grupo-nome', `${p.grupo.insumo} · ${p.grupo.nome}`);
        texto('meta-contexto-texto', p.meta ? `Meta: ${fmt(m.alvo)} cm · prazo: ${p.meta.dataLimite.split('-').reverse().join('/')} · ${p.cobertura.medidos}/${p.cobertura.total} colmos com leitura recente` : `${p.cobertura.medidos}/${p.cobertura.total} colmos com leitura recente · nenhuma meta vigente`);
        $('badge-demo').hidden = !p.simulado; texto('badge-demo', p.sensorDemo ? (p.sensorOrigem === 'HIBRIDO' ? 'Arduino físico + crescimento simulado' : p.sensorOrigem === 'SERIAL' ? 'Demonstração · Arduino físico' : p.sensorOrigem === 'SIMULADO' ? 'Demonstração · Math.random()' : 'Demonstração · aguardando coleta') : 'Dados de demonstração'); if(p.acelerado) $('badge-demo').textContent += ' · 1 min real = 1 dia simulado'; if(p.ultimaLeitura!==null&&p.ultimaLeitura!==undefined) $('meta-contexto-texto').textContent+=' · Última leitura: '+new Date((p.ultimaLeituraReal ?? p.ultimaLeitura)*1000).toLocaleString('pt-BR'); if(p.acelerado && p.diaVirtual!=null) $('meta-contexto-texto').textContent+=' · Data do cultivo simulado: '+new Date(p.diaVirtual*1000).toLocaleDateString('pt-BR'); if(p.meta&&p.referencia>=p.meta.limite) $('meta-contexto-texto').textContent+=' · Retrato no fim do prazo';
        $('editar-meta').hidden = !p.podeEditar;
        texto('editar-meta', p.meta ? 'Nova meta' : 'Definir meta');
        texto('kpi-progresso', m && m.progresso !== null ? `${fmt(m.progresso)}%` : '—');
        const barra = m && m.progresso !== null ? Math.max(0, Math.min(100, m.progresso)) : 0;
        $('progresso-barra').style.width = barra + '%'; $('progresso-trilho').setAttribute('aria-valuenow', barra); $('progresso-esperado').style.display=m?'block':'none'; $('progresso-esperado').style.left=(m?Math.max(0,Math.min(100,m.esperado)):0)+'%';
        texto('kpi-progresso-desc', !m ? 'Defina uma meta com prazo.' : `${estado[m.status]} · esperado: ${fmt(m.esperado)}%`);
        $('kpi-progresso-desc').classList.toggle('estado-alerta', Boolean(m && ['ABAIXO','PRAZO_VENCIDO','SEM_DADOS'].includes(m.status)));
        const ritmo = m ? m.ritmo : p.ritmoSemMeta;
        texto('kpi-ritmo', medida(ritmo,'cm/dia'));
        texto('kpi-ritmo-desc', m ? `Planejado: ${medida(m.necessario,'cm/dia')} · ${ritmo === null ? (p.acelerado ? 'Aguardando um dia simulado (1 min) e leituras válidas' : 'Aguardando 24 h e leituras válidas') : `${sinal((ritmo/m.necessario-1)*100)}% vs. planejado`}` : 'Média desde a primeira leitura disponível.');
        // Tendência recente: somente intervalos observados na última semana, sem inventar leituras.
        const ultimos=p.pontos.filter(x=>x.ts>=p.referencia-7*86400&&x.ts<=p.referencia);
        if(ultimos.length>=2){const primeiro=ultimos[0],ultimo=ultimos.at(-1),duracao=(ultimo.ts-primeiro.ts)/86400;if(duracao>=1){const recente=(ultimo.altura-primeiro.altura)/duracao;$('kpi-ritmo-desc').textContent+=` · Recente (${fmt(duracao)} d): ${medida(recente,'cm/dia')}`;}}
        texto('kpi-ganho-titulo', p.sensorDemo ? 'Altura demonstrativa' : 'Ganho sobre o controle');
        texto('kpi-ganho', p.ganhoSobreControle === null ? '—' : `${sinal(p.ganhoSobreControle)} cm`);
        texto('kpi-ganho-desc', p.grupo.controle ? 'Grupo de referência' : p.ganhoSobreControle === null ? 'Exige meta e controle comparável com leituras inicial e final.' : 'Diferença de crescimento durante a meta.');
        if (p.sensorDemo) { texto('kpi-ganho', medida(p.alturaSensorAtual,'cm')); texto('kpi-ganho-desc', 'Altura com crescimento simulado quando aplicável'); }
        texto('kpi-alertas', p.alertas.length + (p.avisos||[]).length);
        const dados = [ ['Altura inicial', m ? medida(m.inicial,'cm') : '—'], ['Altura observada', medida(p.alturaAtual,'cm')], ['Altura desejada', m ? medida(m.alvo,'cm') : '—'], ['Prazo restante', m ? medida(m.restantes,'dias') : '—'], ['Ritmo necessário a partir de hoje', m ? medida(m.ritmoRestante,'cm/dia') : '—'], ['Altura projetada no prazo', m ? medida(m.projetada,'cm') : '—'], ['Cobertura de leituras', `${p.cobertura.medidos} de ${p.cobertura.total}`], ['Tipo de dados', p.simulado ? 'Simulados' : 'Físicos'] ];
        $('resumo-meta-dados').replaceChildren();
        for (const [nome,valor] of dados) { const div = document.createElement('div'); const label = document.createElement('small'); label.textContent = nome; const strong = document.createElement('strong'); strong.textContent = valor; div.append(label,strong); $('resumo-meta-dados').append(div); }
        let situacao = !m ? 'Cadastre uma meta para acompanhar o planejamento.' : estado[m.status] + '.';
        if (m && m.projetada !== null && m.restantes > 0 && m.progresso < 100) situacao += m.projetada < m.alvo ? ` Meta em risco: mantendo o ritmo atual, a estimativa ficará ${fmt(m.alvo-m.projetada)} cm abaixo do objetivo.` : ' Mantendo o ritmo atual, a meta poderá ser atingida dentro do prazo.';
        texto('situacao-meta', situacao);
        $('situacao-meta').classList.toggle('estado-alerta', Boolean(m && (['ABAIXO','PRAZO_VENCIDO','SEM_DADOS'].includes(m.status) || (m.projetada !== null && m.projetada < m.alvo))));
        const conclusao=InsuConclusoes.visaoGeral(p); texto('conclusao-meta',conclusao.texto); $('conclusao-meta').dataset.estado=conclusao.estado; renderAlertas(p); renderGraficos(p);
    }
    function renderAlertas(p) {
        const lista = $('alertas-meta'); lista.replaceChildren();
        if (!p.alertas.length && !(p.avisos||[]).length) { lista.textContent = 'Nenhuma ocorrência para este grupo.'; return; }
        for (const aviso of p.avisos||[]) { const div=document.createElement('div'); div.className='alerta-meta-item'; const t=document.createElement('p'); t.textContent=aviso+' (aviso calculado, não persistido)'; div.append(t); lista.append(div); }
        for (const a of p.alertas) {
            const div = document.createElement('div'); div.className = 'alerta-meta-item';
            const info = document.createElement('div'); const h = document.createElement('strong'); h.textContent = a.tipo;
            const msg = document.createElement('p'); msg.textContent = a.mensagem;
            const data = document.createElement('small'); data.textContent = `${a.identificacao} · ${new Date(a.dtGerado).toLocaleString('pt-BR')}`;
            info.append(h,msg,data); div.append(info);
            if (p.podeEditar) {
                const b = document.createElement('button'); b.type='button'; b.className='botao-meta'; b.textContent='Resolver';
                b.onclick=async()=>{ b.disabled=true; try { await request(`/alertas/${a.id}/resolver`,{method:'PATCH'}); await carregarPainel(); } catch(e) { status(e.message,true); b.disabled=false; } }; div.append(b);
            }
            lista.append(div);
        }
    }
    let visaoSensorMinuto = false;
    $('alternar-graficos-sensor').onclick = () => {
        if (!painel?.sensorDemo) return;
        visaoSensorMinuto = !visaoSensorMinuto;
        renderGraficos(painel);
    };
    function renderGraficos(p) {
        if (graficoMeta) { graficoMeta.destroy(); graficoMeta = null; }
        if (graficoRitmo) { graficoRitmo.destroy(); graficoRitmo = null; }
        const porMinuto = p.sensorDemo && visaoSensorMinuto;
        $('alternar-graficos-sensor').hidden = !p.sensorDemo;
        texto('alternar-graficos-sensor', porMinuto ? 'Ver evolução da meta' : 'Ver capturas por dia simulado');
        const m=p.metricas;
        if (typeof Chart === 'undefined') { texto('grafico-meta-msg','Chart.js não carregado. Verifique a conexão.'); texto('grafico-ritmo-msg','Chart.js não carregado.'); return; }
        const origem = p.meta ? p.meta.inicio : (p.pontos[0]?.ts ?? p.referencia);
        const x = ts => dias(ts-origem);
        const cor='#176945', plano='#84978a';
        texto('grafico-meta-titulo', porMinuto ? 'Evolução por dia simulado' : 'Evolução da meta');
        texto('grafico-meta-subtitulo', porMinuto ? 'Altura demonstrativa e altura física, quando disponível' : 'Altura medida, planejada e projetada (cm)');
        const observado = p.pontos.map(v=>({x:x(v.ts),y:v.altura}));
        const series = [{label:'Observado',data:observado,borderColor:cor,backgroundColor:cor,tension:0,pointRadius:2}];
        if(m) {
            series.push({label:'Planejado',data:[{x:0,y:m.inicial},{x:m.total,y:m.alvo}],borderColor:plano,borderDash:[5,4],pointRadius:0});
            series.push({label:'Meta',data:[{x:0,y:m.alvo},{x:m.total,y:m.alvo}],borderColor:'#b5852d',borderDash:[3,3],pointRadius:0});
            if(m.projetada!==null && m.restantes>0 && p.alturaAtual!==null) series.push({label:'Projetado',data:[{x:x(p.referencia),y:p.alturaAtual},{x:m.total,y:m.projetada}],borderColor:cor,borderDash:[5,4],pointRadius:0});
        }
        if (porMinuto) {
            const pontos = p.sensorPontos || [];
            const base = pontos[0]?.ts ?? p.referencia;
            graficoMeta = new Chart($('grafico-meta'), {type:'line',data:{datasets:[{label:'Altura demonstrativa (cm)',data:pontos.map(v=>({x:(v.ts-base)/86400,y:v.altura})),borderColor:cor,backgroundColor:cor,pointRadius:3,tension:0},{label:'Altura física (cm)',data:pontos.map(v=>({x:(v.ts-base)/86400,y:v.alturaReal})),borderColor:plano,borderDash:[5,4],pointRadius:2,spanGaps:false,tension:0}]},options:{...opcoesVisuais,scales:{x:{...eixo,type:'linear',min:0,title:{display:true,text:'Dias simulados desde a primeira leitura'}},y:{...eixo,title:{display:true,text:'Altura (cm)'}}}}});
        } else graficoMeta = new Chart($('grafico-meta'),{type:'line',data:{datasets:series},options:{responsive:true,maintainAspectRatio:false,scales:{x:{type:'linear',min:0,title:{display:true,text:'Dias desde '+(m?'a meta':'a primeira leitura')}},y:{title:{display:true,text:'Altura (cm)'}}}}});
        if (porMinuto) {
            const pontos = p.sensorPontos || [];
            const base = pontos[0]?.ts ?? p.referencia;
            const taxas = pontos.slice(1).flatMap((v,i) => {
                const anterior = pontos[i], minutos = (v.ts-anterior.ts)/86400;
                return minutos > 0 ? [{x:(v.ts-base)/86400,y:(v.altura-anterior.altura)/minutos}] : [];
            });
            texto('grafico-ritmo-titulo','Ritmo por dia simulado');
            texto('grafico-ritmo-subtitulo','Crescimento em cm/dia simulado entre capturas');
            graficoRitmo = new Chart($('grafico-ritmo'),{type:'bar',data:{datasets:[{label:'Crescimento demonstrativo',data:taxas,backgroundColor:cor}]},options:{...opcoesVisuais,scales:{x:{...eixo,type:'linear',min:0,title:{display:true,text:'Dias simulados desde a primeira leitura'}},y:{...eixo,beginAtZero:true,title:{display:true,text:'cm/dia simulado'}}}}});
            texto('grafico-meta-msg',pontos.length ? 'Crescimento acelerado de demonstração. A linha física preserva a captura original.' : 'Aguardando a primeira leitura da Data Acquino.');
            texto('grafico-ritmo-msg',taxas.length ? 'Uma coleta por minuto equivale a um dia simulado; não representa crescimento em tempo real.' : 'Aguardando duas leituras com horários distintos.');
            return;
        }
        texto('grafico-ritmo-titulo','Ritmo de crescimento');
        texto('grafico-ritmo-subtitulo','Média em cm/dia entre medições disponíveis');
        const barras=p.intervalos.map(i=>({x:x(i.fim),y:i.ritmo}));
        const ds=[{label:'Crescimento observado',data:barras,backgroundColor:barras.map(b=>!m||b.y>=m.necessario?cor:'#a2b6a8')}];
        if(m) ds.push({type:'line',label:'Ritmo planejado',data:[{x:0,y:m.necessario},{x:m.total,y:m.necessario}],borderColor:'#b5852d',borderDash:[5,4],pointRadius:0});
        graficoRitmo=new Chart($('grafico-ritmo'),{type:'bar',data:{datasets:ds},options:{responsive:true,maintainAspectRatio:false,scales:{x:{type:'linear',min:0,title:{display:true,text:'Dia final do intervalo'}},y:{title:{display:true,text:'cm/dia'}}}}});
        texto('grafico-meta-msg', observado.length ? 'Projeção linear: estimativa, não garantia. Dias sem cobertura completa não são considerados.' : 'Sem histórico suficiente para exibir o crescimento.');
        texto('grafico-ritmo-msg', barras.length ? 'Intervalos sem leitura são considerados pela duração real, não como crescimento zero.' : 'São necessários pelo menos dois pontos com intervalo suficiente.');
    }
    $('editar-meta').onclick=()=>{ $('form-meta').hidden=false; texto('mensagem-form',''); $('altura-meta').focus(); };
    $('cancelar-meta').onclick=()=>{ $('form-meta').hidden=true; };
    $('form-meta').onsubmit=async e=>{
        e.preventDefault(); const q=filtros(); const v=versao;
        $('salvar-meta').disabled=true; texto('mensagem-form','Salvando...');
        try { await request('/dashboard/meta?'+q,{method:'POST',body:JSON.stringify({alturaMeta:Number($('altura-meta').value),dataLimite:$('data-limite').value})}); if(v===versao){ $('form-meta').reset(); await carregarPainel(); } }
        catch(e){ if(v===versao) texto('mensagem-form',e.message); }
        finally { $('salvar-meta').disabled=false; }
    };
    $('select-canavial').onchange=()=>carregarGrupos();
    $('select-tratamento').onchange=carregarPainel;
    $('atualizar').onclick=carregarPainel;
    try {
        const qs=new URLSearchParams(location.search);
        const lista=await request('/canaviais'); preencher($('select-canavial'),lista,c=>c.nome,qs.get('canavial'));
        if(lista.length) await carregarGrupos(qs.get('amostra')); else status('Nenhum canavial cadastrado para este cliente.');
    } catch(e){ status(e.message,true); }
    setInterval(()=>{if(!document.hidden && $('form-meta').hidden && !$('atualizar').disabled && $('select-tratamento').value) carregarPainel();},60000);
});
