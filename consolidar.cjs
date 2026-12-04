'use strict';
// Gera uma cópia limpa, sem modificar o repositório original nem publicar commits.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const MAIN = '4675c1682c9b703d9b861fe729f0a4b5842ba32b';
const ARNOLD = '9e1d92627d0c3f08f8ae9ffee15d0c076c4bc4b9';
const URL = 'https://github.com/Insu-mais/projeto-pi-grupo10.git';
const pacote = __dirname;
function cmd(args, opts={}) {return cp.execFileSync('git',args,{maxBuffer:32*1024*1024, ...opts});}
function must(ok,msg){if(!ok)throw Error(msg);}
function transformSql(sql, views){
    sql=sql.replace(/\r\n/g,'\n');
    const boundary=sql.indexOf('-- database/seed_cliente_usuario_dash.sql');
    const opt=sql.indexOf('-- OPCIONAL: demo-meta-opcional.sql');
    must(boundary>0&&opt>boundary,'SQL Arnold fora da estrutura esperada.');
    const schema=sql.slice(0,boundary).replace(/-- Fluxo:[\s\S]*?-- =====================================================================\n\n/, '-- Instalação em banco NOVO. Não apaga dados.\n-- Para banco existente, use as migrações separadas.\n-- =====================================================================\n\n');
    const seedOriginal=sql.slice(boundary,opt);
    // As leituras do seed não são medições físicas. Mantenha meta e coorte no mesmo modo.
    let seed=seedOriginal.replace(/\(físicos\)/gi,'(simulados)').replace(/tratamento físico/gi,'tratamento simulado').replace(/simulado\s*=\s*0/g,'simulado = 1').replace(/(210\.0, 1, )0(?=\))/g,(_,a)=>a+'1').replace(/(DATE_ADD\(@dt_inicio_simulado, INTERVAL 30 DAY\),\s*\n\s*)0,/, (_,a)=>a+'1,');
    // Não distribuir um login de demonstração com senha conhecida. O usuário fica desativado até configurar a senha localmente.
    seed=seed.replace(/'scrypt:[a-f0-9]+:[a-f0-9]+'/i,"'DEMO_DESATIVADO'").replace(/('ADMIN',\s*\n\s*)1(\s*\n\s*\);)/,(_,a,b)=>a+'0'+b);
    must(!/scrypt:[a-f0-9]+:/i.test(seed)&&/'DEMO_DESATIVADO'/.test(seed),'Não foi possível neutralizar a credencial demo.');
    must(!/210\.0, 1, 0|simulado\s*=\s*0|DATE_ADD\(@dt_inicio_simulado, INTERVAL 30 DAY\),\s*0,/.test(seed),'Seed ainda contém medições marcadas como físicas.');
    // Não dependa de LAST_INSERT_ID de um INSERT que eventualmente não inseriu registro.
    seed=seed.replace('SET @id_meta = LAST_INSERT_ID();','SET @id_meta = (SELECT id FROM meta WHERE fk_amostra = @id_amostra_alvo AND status = \'VIGENTE\');');
    // O comentário antigo dizia DROP + CREATE, mas não havia DROP. Mantenha a instalação não destrutiva.
    const init='-- Insu+ | instalação inicial: execute somente em um banco novo.\n-- Não contém DROP. Para atualizar dados existentes, use as migrações.\n'+schema.trim()+'\n\n'+views.trim()+'\n';
    return {init,seed:'-- SOMENTE DEMONSTRAÇÃO: executar uma vez após a instalação, em ambiente separado.\n-- Todos os colmos e a meta deste script são simulados.\n-- Conta demo desativada até executar npm run demo:ativar.\nUSE insumais;\n\n'+seed.trim()+'\n'};
}
function install(repo, dest, refs={main:MAIN,arnold:ARNOLD}){
    const g=(a,opts={})=>cmd(['-C',repo,...a],opts);
    must(!fs.existsSync(dest),'Pasta de destino já existe: '+dest);
    const files=g(['ls-tree','-r','--name-only','-z',refs.main]).toString('utf8').split('\0').filter(Boolean);
    const excluded=p=>/(^|\/)node_modules\//.test(p)||/^\.env(?:\..*)?$/.test(p)||p.endsWith('.bak')||p==='LEIA-ME.txt'||p==='instrucoes.md'||p==='atualizar-links-suporte.cjs'||p==='database/demo-meta-opcional.sql'||p==='database/insertpadrãopopulardash.sql'||p==='database/script_insumais.sql'||/public\/dashboard\/dash-detalhes[ABC]\.html$/.test(p)||['public/css/dash-detalhes.css','public/css/dash-insumos.css','public/dashboard/dash-telas.js'].includes(p);
    const staging=fs.mkdtempSync(path.join(path.dirname(dest),'.insu-consolidacao-'));
    const read=p=>fs.readFileSync(path.join(staging,p),'utf8');
    const write=(p,c)=>{const f=path.join(staging,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,c);};
    try{
        for(const p of files){if(!excluded(p)){must(!p.split('/').includes('..'),'Caminho inválido');write(p,g(['show',`${refs.main}:${p}`]));}}
        const mainHome=read('public/dashboard/dash-home.html');
        const widget=mainHome.match(/<script\b[^>]*data-jsd-embedded[\s\S]*?<\/script>/i)?.[0];
        must(widget&&widget.includes('jsd-widget.atlassian.com'),'Widget Jira não encontrado na main.');
        // Todos os arquivos novos do pacote são sobrepostos, inclusive as telas dinâmicas.
        function copiarPasta(dir){for(const e of fs.readdirSync(path.join(pacote,dir),{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())copiarPasta(p);else write(p,fs.readFileSync(path.join(pacote,p)));}}
        for(const dir of ['public','src','database','tests'])copiarPasta(dir);
        const sqlArnold=g(['show',`${refs.arnold}:database/init_insumais.sql`]).toString('utf8');
        const views=read('database/2026-12-03-views-dashboard.sql').replace('Execute depois de script_insumais.sql e 2026-12-03-metas.sql.','Execute depois das tabelas originais e 2026-12-03-metas.sql.');
        write('database/2026-12-03-views-dashboard.sql',views);
        const sql=transformSql(sqlArnold,views);
        write('database/init_insumais.sql',sql.init);write('database/seed_demo.sql',sql.seed);
        const { adicionarIndex, adicionarDashboard }=require('./atualizar-links-suporte.cjs');
        write('public/index.html',adicionarIndex(read('public/index.html')));
        const htmlFiles=[...new Set([...files.filter(p=>p.startsWith('public/')&&p.endsWith('.html')&&!excluded(p)), 'public/suporte.html','public/dashboard/dash-suporte.html','public/dashboard/dash-detalhes.html','public/dashboard/dash-gerenciamento.html'])];
        for(const p of htmlFiles){let h=read(p);if(!/data-jsd-embedded/i.test(h)){must(/<\/body>/i.test(h),'HTML sem fechamento body: '+p);h=h.replace(/<\/body>/i,widget+'\n</body>');}write(p,h);}
        // Elimina JS legado apenas quando não há referência nas páginas restantes.
        for(const n of ['main.js','api.js','charts.js','alerts.js']){
            const p='public/dashboard/js/'+n;
            const references=htmlFiles.some(h=>read(h).includes('/js/'+n));
            if(!references)fs.rmSync(path.join(staging,p),{force:true});
        }
        // Mantém endpoints antigos por compatibilidade, mas corrige o isolamento do resumo.
        let dc=read('src/controllers/dashboardController.js');
        const start=dc.indexOf('async function resumo(');
        if(start>=0){let tail=dc.slice(start);const anchor="if (!canavial) return res.status(400).json({ mensagem: 'Informe canavial' });";
            must(tail.includes(anchor),'Não foi possível localizar a validação do resumo.');
            tail=tail.replace(anchor,anchor+"\n        var autorizado = await database.executar('SELECT id FROM canavial WHERE id = ? AND fk_cliente = ?', [canavial, idCliente]);\n        if (!autorizado.length) return res.status(404).json({ mensagem: 'Canavial não encontrado para o cliente.' });");
            write('src/controllers/dashboardController.js',dc.slice(0,start)+tail);
        }
        // A versão publicável nunca contém credenciais .env. O segredo JWT é obrigatório.
        const env='AMBIENTE_PROCESSO=desenvolvimento\nAPP_HOST=localhost\nAPP_PORT=3333\nDB_HOST=localhost\nDB_PORT=3306\nDB_DATABASE=insumais\nDB_USER=\nDB_PASSWORD=\nJWT_SECRET=\nJWT_EXPIRES=8h\nSILENCIO_MIN=60\n';
        write('.env.example',env);write('.env.dev.example',env);
        let ignore=read('.gitignore').replace(/^package-lock\.json\s*$/m,'');write('.gitignore',ignore.trim()+'\n\n# Configuração local\n.env\n.env.*\n!.env.example\n!.env.dev.example\n*.bak\nnode_modules/\n');
        let app=read('app.js');const anchor='var express = require("express");';must(app.includes(anchor),'app.js inesperado');app=app.replace(anchor,"if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {\n    throw new Error('Configure JWT_SECRET com pelo menos 32 caracteres no arquivo de ambiente.');\n}\n\n"+anchor);write('app.js',app);
        for(const p of ['src/controllers/usuarioController.js','src/middleware/auth.js'])write(p,read(p).replace(/process\.env\.JWT_SECRET\s*\|\|\s*'insup-secret-dev'/g,'process.env.JWT_SECRET'));
        const model=read('src/models/usuarioModel.js');must(model.includes('WHERE u.email = ?'),'Modelo de autenticação inesperado');write('src/models/usuarioModel.js',model.replace('WHERE u.email = ?','WHERE u.email = ? AND u.ativo = 1 AND c.ativo = 1').replace('c.razaoSocial AS nome','u.nome AS nomeUsuario, c.razaoSocial AS razaoSocial, c.razaoSocial AS nome'));
        let usuarioController=read('src/controllers/usuarioController.js');usuarioController=usuarioController.replace('nome: usuario.nome, perfil:', 'nome: usuario.nomeUsuario || usuario.nome, perfil:');write('src/controllers/usuarioController.js',usuarioController);
        const pkg=JSON.parse(read('package.json'));pkg.scripts.test='node --test';pkg.scripts['demo:ativar']='node scripts/ativar-demo.cjs';write('package.json',JSON.stringify(pkg,null,2)+'\n');
        write('scripts/ativar-demo.cjs',fs.readFileSync(path.join(pacote,'ativar-demo.cjs')));
        write('INSTRUCOES-CONSOLIDADAS.md',fs.readFileSync(path.join(pacote,'INSTRUCOES-CONSOLIDADAS.md')));
        write('README.md',read('README.md')+'\n\n## Instalação da versão consolidada\nConsulte [INSTRUCOES-CONSOLIDADAS.md](INSTRUCOES-CONSOLIDADAS.md) para instalação, migração, testes e demonstração. As instruções antigas de instalação eventualmente presentes acima foram substituídas por esse guia.\n');
        const home=read('public/dashboard/dash-home.html');must(!/grafico-colmo|grafico-produtividade|kpi-diferenca|kpi-pico/.test(home),'Sobrou HTML antigo na visão geral.');
        for(const m of read('public/dashboard/js/metas.js').matchAll(/\$\('([^']+)'\)/g))must(home.includes(`id="${m[1]}"`),'ID ausente na dashboard: '+m[1]);
        const js=[];function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())scan(f);else if(/\.(js|cjs)$/.test(e.name))js.push(f);}}scan(staging);
        for(const f of js)cp.execFileSync(process.execPath,['--check',f],{stdio:'pipe'});
        cp.execFileSync(process.execPath,['--test'],{cwd:staging,stdio:'inherit'});
        // Associa a pasta nova ao histórico da main sem alterar seu conteúdo nem o repositório original.
        cmd(['-C',staging,'init','-q']);
        cmd(['-C',staging,'fetch','--no-tags',repo,refs.main],{stdio:'pipe'});
        cmd(['-C',staging,'symbolic-ref','HEAD','refs/heads/consolidacao-final-v2']);
        cmd(['-C',staging,'reset','--mixed','FETCH_HEAD'],{stdio:'pipe'});
        cmd(['-C',staging,'remote','add','origin',URL]);
        fs.renameSync(staging,dest);console.log('\nProjeto consolidado:',dest,'\nBranch local: consolidacao-final-v2. Nenhum commit foi publicado.');
    }catch(e){fs.rmSync(staging,{recursive:true,force:true});throw e;}
}
function main(){
    const args=process.argv.slice(2);const repoArg=args[0]&&args[0]!=='--clone'?path.resolve(args[0]):null;
    const dest=path.resolve(args[1]||path.join(pacote,'..','InsuMais-consolidado-v2'));
    let temp=null;let repo=repoArg;
    try{
        if(!repo){temp=fs.mkdtempSync(path.join(os.tmpdir(),'insu-base-'));repo=path.join(temp,'repo');cmd(['clone','--no-checkout',URL,repo],{stdio:'inherit'});}
        must(fs.existsSync(repo),'Pasta de repositório não encontrada.');
        const exists=sha=>{try{cmd(['-C',repo,'cat-file','-e',sha+'^{commit}']);return true;}catch{return false;}};
        if(!exists(MAIN)||!exists(ARNOLD))cmd(['-C',repo,'fetch','origin','main','Arnold'],{stdio:'inherit'});
        must(exists(MAIN)&&exists(ARNOLD),'Os commits de referência não estão disponíveis.');
        fs.mkdirSync(path.dirname(dest),{recursive:true});install(repo,dest);
    }finally{if(temp)fs.rmSync(temp,{recursive:true,force:true});}
}
if(require.main===module){try{main();}catch(e){console.error('Falha na consolidação:',e.message);process.exitCode=1;}}
module.exports={install,transformSql};
