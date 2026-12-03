// Execute na raiz do projeto depois de copiar a pasta public.
// Acrescenta os links de suporte sem substituir o conteúdo das páginas existentes.
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const pub = path.join(root, 'public');
const index = path.join(pub, 'index.html');
const dashboard = path.join(pub, 'dashboard');
function atualizar(arquivo, editar) {
    const original = fs.readFileSync(arquivo, 'utf8');
    const novo = editar(original);
    if (novo === original) console.log('Sem alteração:', path.relative(root, arquivo));
    else { fs.writeFileSync(arquivo, novo, 'utf8'); console.log('Atualizado:', path.relative(root, arquivo)); }
}
function adicionarIndex(html) {
    const footer = /<footer\b[^>]*>[\s\S]*?<\/footer>/i;
    const match = footer.exec(html);
    if (!match) throw Error('Rodapé não encontrado em public/index.html.');

    // Remove o link do header caso a versão anterior já tenha sido aplicada.
    const nav = /<a\b[^>]*href=["'](?:\/|\.\/)?suporte\.html["'][^>]*>\s*(?:<p\b[^>]*>\s*)?SUPORTE\s*(?:<\/p>\s*)?<\/a>/gi;
    const antes = html.slice(0, match.index).replace(nav, '');
    let rodape = match[0];
    const depois = html.slice(match.index + match[0].length);
    const link = /<a\b[^>]*href=["'](?:\/|\.\/)?suporte\.html["'][^>]*>/i;
    if (!link.test(rodape)) {
        const contato = /(<p\s+class=["']p-green2["']>CONTATO<\/p>)/i;
        if (!contato.test(rodape)) throw Error('Seção CONTATO não encontrada no rodapé.');
        rodape = rodape.replace(contato, '$1\n                <a data-insu-suporte-footer href="/suporte.html" class="p-white" style="font-size:15px;color:white">Central de suporte</a>');
    }
    return antes + rodape + depois;
}
function adicionarDashboard(html) {
    if (/href=["'](?:\.\/)?dash-suporte\.html["']/i.test(html)) return html;
    const sair = /(<div\s+class=["']row-side-bar["']>\s*<img\b[^>]*icone-sair\.png[^>]*>)/i;
    if (!sair.test(html)) throw Error('Item SAIR não encontrado.');
    return html.replace(sair, '<div class="row-side-bar">\n                    <img src="../assets/icone-suporte.svg" alt="">\n                    <a href="dash-suporte.html">SUPORTE</a>\n                </div>\n                $1');
}
if (require.main === module) {
    try {
        if (!fs.existsSync(index)) throw Error('public/index.html não encontrado. Copie o script para a raiz do projeto original.');
        if (!fs.existsSync(path.join(pub, 'suporte.html')) || !fs.existsSync(path.join(dashboard, 'dash-suporte.html'))) throw Error('Copie os novos arquivos de suporte primeiro.');
        const arquivos = ['dash-home.html','dash-insumos.html','dash-detalhesA.html','dash-detalhesB.html','dash-detalhesC.html'];
        // Valida todos os alvos antes de gravar, evitando atualização parcial por estrutura inesperada.
        adicionarIndex(fs.readFileSync(index,'utf8'));
        for (const nome of arquivos) { const file=path.join(dashboard,nome); if(fs.existsSync(file)) adicionarDashboard(fs.readFileSync(file,'utf8')); }
        atualizar(index, adicionarIndex);
        for (const nome of arquivos) { const file=path.join(dashboard,nome); if(fs.existsSync(file)) atualizar(file, adicionarDashboard); else console.log('Não encontrado (ignorado):',nome); }
        console.log('Links de suporte instalados.');
    } catch (erro) { console.error(erro.message); process.exitCode = 1; }
}
module.exports = { adicionarIndex, adicionarDashboard };
