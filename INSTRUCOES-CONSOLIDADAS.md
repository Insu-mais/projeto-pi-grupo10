# Insu+ — dashboard final cumulativa

**Primeiro:** extraia este ZIP, abra o CMD na pasta extraída e execute `node consolidar.cjs --clone` (ou `node consolidar.cjs "C:\caminho\projeto-pi-grupo10"`). O projeto completo será montado na pasta `InsuMais-consolidado-v2`, ao lado da pasta extraída. O ZIP é um pacote de atualização e consolidação, não um clone independente: os arquivos originais são obtidos pelo Git.

Base: `main` (`4675c1682c9b703d9b861fe729f0a4b5842ba32b`) e `Arnold` (`9e1d92627d0c3f08f8ae9ffee15d0c076c4bc4b9`). A branch Davi-Atualização já está incorporada à main. Os arquivos originais e o histórico foram preservados na nova cópia local; o repositório remoto não é modificado pelo consolidador.

## 1. Configuração local (Node.js 20+ / Git / MySQL 8.0.16+)

Na pasta do projeto consolidado, execute pelo CMD:

```cmd
npm install
copy .env.dev.example .env.dev
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edite `.env.dev` com o host, porta, usuário e senha do MySQL; use o valor aleatório do último comando em `JWT_SECRET`. Não publique `.env` nem `.env.dev`. Os arquivos `.example` não possuem senhas. Se já usava um ambiente configurado, recupere os valores a partir da sua cópia original ou do administrador da VM. Para produção, o `app.js` original seleciona `.env` pela variável `ambiente_processo` no início do arquivo; configure o ambiente de acordo com a implantação.

## 2. Banco de dados — escolha apenas uma das opções

### Instalação nova

Execute `database/init_insumais.sql` no MySQL Workbench. O script cria o banco `insumais`, suas 10 tabelas e as 10 views. Ele foi preparado para um banco novo; se o banco já existir, não o execute. Não há DROP de banco/tabelas. Use um usuário com permissão de criação de tabelas e views. O usuário da aplicação deve possuir permissões de leitura e de escrita necessárias às rotas (as views usam SQL SECURITY INVOKER).

### Banco existente, com as 8 ou 10 tabelas

Faça backup. Selecione o banco `insumais` e execute, nesta ordem:

1. `database/2026-12-03-metas.sql` (cria meta e meta_colmo se ainda não existirem).
2. `database/2026-12-03-views-dashboard.sql` (cria ou substitui as 10 views).

Se as tabelas existentes tiverem sido modificadas manualmente, verifique a estrutura antes da migração. O script não ajusta colunas de tabelas preexistentes incompatíveis. Se o nome do banco não for insumais, adapte os USE e a configuração antes de executar. Nunca execute o seed na base real.

### Demonstração (opcional, banco de teste vazio após a instalação nova)

Execute `database/seed_demo.sql` apenas uma vez. Ele preserva as amostras e leituras de demonstração da Arnold, mas as classifica como simuladas (`simulado = 1`), inclusive a meta. A conta demonstrativa começa desativada. Execute:

```cmd
npm run demo:ativar
```

O comando ativa a conta específica de demonstração e gera uma senha aleatória; guarde-a localmente, não no GitHub. A senha não está no SQL. O seed utiliza IDs fixos, portanto não deve ser executado em um banco com registros reais. Os INSERTs de demonstração usam datas relativas à instalação; leituras antigas deixam de aparecer como recentes após o limite de `SILENCIO_MIN`. Não transforme leituras antigas em leituras físicas fictícias.

## 3. Testar

```cmd
npm test
npm start
```

Abra `http://localhost:3333` (ou a porta configurada). Faça login. Selecione um canavial e um grupo na visão geral. Verifique os quatro indicadores, os gráficos, a meta e a lista de alertas. Execute `database/consultas-views-dashboard.sql` para verificar os resultados no Workbench (ajuste os IDs das variáveis da sessão). Os testes automatizados validam cálculos e simulam consultas às views; não substituem a execução real do MySQL. Confirme o carregamento do widget Jira e o formulário de suporte, sem enviar chamados de teste sem autorização da equipe.

## 4. Publicar

A pasta gerada já é um repositório Git local na branch `consolidacao-final-v2`, baseada no commit auditado da `main`. Antes de publicar, execute:

```cmd
git status
git diff --stat
git add -A
git diff --cached --stat
git commit -m "feat: consolida dashboard, views SQL e suporte Jira"
git push -u origin consolidacao-final-v2
```

Se a branch remota com esse nome já existir, use outro nome (`git branch -m consolidacao-final-v3`) antes do push. Abra um pull request para a main, revise as alterações e faça o merge pela equipe. Não use push forçado. A Arnold permanece intacta; a versão consolidada reaproveita o código dela, não registra um merge Git entre os históricos. A branch é baseada na main auditada, então atualizações posteriores devem ser revisadas antes do merge.

Os arquivos `.env` que estavam rastreados na main são removidos da nova versão. A exclusão não apaga o histórico anterior: troque credenciais que tenham sido publicadas e coordene qualquer limpeza de histórico com a equipe.

## 5. Escopo e decisões da versão final

- Visão geral: quatro KPIs compactas e dois gráficos lado a lado no desktop; resumo e formulário de metas abaixo; responsivo em telas menores. Marcador de progresso esperado, tendência recente quando há dados, última leitura e atualização a cada minuto (exceto durante edição).
- Insumos: três KPIs comparativas, dois gráficos, tabela e acesso aos detalhes. Compara apenas grupos do mesmo canavial, data inicial de ciclo e modo físico/simulado; utiliza os dias de cobertura integral comuns. Exige um único grupo de controle para calcular ganho. A visão geral calcula o ganho durante a meta, enquanto a comparação usa seu intervalo comum; os dois períodos podem diferir. Ganho é diferença de crescimento, não prova causal.
- Detalhes: uma página dinâmica no lugar das três páginas fixas, quatro KPIs, barras por colmo, distribuição por quantis, histórico de metas e estado de leituras. O histórico registra metas e estado cadastral, não inventa altura final de metas substituídas: a modelagem original não registra o instante de substituição. Não há gráficos financeiros ou de aplicações fictícias.
- Gerenciamento: consulta e criação/edição de canaviais, insumos, amostras, colmos e usuários, com desativação lógica em vez de exclusão física. Metas são cadastradas pela visão geral e acessíveis no módulo Metas. Administrador e gestor podem editar registros operacionais; apenas administrador gerencia usuários. Analista consulta. As relações experimentais e a calibração dos colmos não são alteradas pela edição, para preservar o histórico.
- A API consulta o perfil e o estado atual da conta a cada requisição autenticada; as sessões antigas não mantêm privilégios revogados. Os nomes da empresa e do usuário são separados. Alertas registrados permanecem resolvíveis; avisos de desempenho e cobertura são calculados a cada consulta, não persistidos. A KPI conta ambos; o modo dos alertas registrados respeita o modo do tratamento.
- São as mesmas 10 tabelas e 10 views atualizadas. Não há DROP nem alterações destrutivas. Para banco existente, execute novamente a migração de views (CREATE OR REPLACE), ainda que a versão anterior já esteja instalada.
- Jira: widget da main mantido em todas as páginas, com central de suporte e link no footer público. O envio real depende das configurações da equipe.
- O site público, login, cadastro e assets da main são preservados. O arquivo consolidar.cjs monta a árvore completa a partir dos commits auditados, não precisa instalar os pacotes anteriores.
- Testes automatizados: cálculos, integração simulada com as views, validações de gerenciamento e layout estático. Não houve execução com MySQL/Arduino real, nem envio de chamados. O pacote é código preparado para integração, não validação de produção.
