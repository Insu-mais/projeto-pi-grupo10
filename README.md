# Insu+ | Tecnologia aplicada ao agronegócio

Projeto acadêmico do Grupo 10 da São Paulo Tech School. Acompanha o crescimento de cana-de-açúcar e compara tratamentos com um grupo de controle. Nesta versão as medições são inseridas manualmente no MySQL; a integração automática de sensores não é necessária à demonstração.

## Como executar

1. Instale Node.js LTS, npm e MySQL 8.0.16 ou posterior. Na raiz do projeto, execute `npm install` com acesso à internet uma vez. O Chart.js 4.4.7 é instalado pelo npm e servido pelo Express em `/vendor/chart.js`; não depende de CDN durante a execução. O pacote npm e o lock precisam ser confirmados na primeira instalação.
2. Na VM Linux, execute `mysql -u root -p < database/01_instalar.sql` (ou `sudo mysql < database/01_instalar.sql`). Se a aplicação roda no Windows e o banco na VM, use o IP da VM na configuração abaixo. Veja [instruções de banco](database/LEIA-ME.md).
3. Copie `.env.example` para `.env.dev` (configuração atualmente selecionada em `app.js`), preencha as credenciais e configure um `JWT_SECRET` próprio. Se usar produção, configure `.env` e selecione o ambiente em `app.js`. Não publique esses arquivos. Para gerar uma chave aleatória: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
4. Execute `npm start` e acesse `http://localhost:3333`. Crie a conta da empresa pelo site. O primeiro usuário recebe o perfil ADMIN.
5. Cadastre a estrutura em Gerenciamento e insira as leituras reais ou de demonstração conforme `database/LEIA-ME.md`. A comparação requer pelo menos duas datas em comum; o cálculo de ritmo da meta requer 24 horas desde seu início. Não há geração automática de dados.
6. Execute `npm test` para os testes automatizados.

## Estrutura

- `public/`: site institucional, login, cadastro, dashboard, suporte, imagens e CSS.
- `src/`: controllers, models, rotas, middleware JWT e conexão MySQL.
- `database/`: instalação SQL unificada, modelos de inserção manual e consultas.
- `tests/`: cálculos, contratos de API, gerenciamento e apresentação.

## Banco

10 tabelas: cliente, usuario, canavial, insumo, amostra, colmo, leitura, alerta, meta e meta_colmo. As 10 views originais fornecem os indicadores da dashboard. A instalação não remove dados existentes e não inclui seed ou reset automático.

## Demonstração

- Visão geral: progresso, crescimento diário, ganho sobre o controle, alertas, gráficos e resumo expansível da meta.
- Insumos: dois indicadores comparativos, dois gráficos, conclusão automática e tabela simplificada.
- Gerenciamento: cadastros, usuários e histórico de metas. Detalhes individuais continuam disponíveis por rota direta autenticada, sem link nas telas principais.
- Suporte: formulário Jira externo, requer internet. A coleta automatizada de sensores não está integrada nesta versão.

As conclusões são condicionais em JavaScript sobre indicadores da API, não inteligência artificial nem recomendação agronômica. Projeções são estimativas. A dashboard mantém rolagem quando necessário e diferencia dados medidos e demonstrativos.

## Rotas principais

- `POST /usuarios/cadastrar`, `POST /usuarios/autenticar`
- `GET /canaviais`, `GET /dashboard/tratamentos`, `GET /dashboard/tratamento`
- `GET /dashboard/comparacao`, `GET /dashboard/detalhes`, `POST /dashboard/meta`
- `GET/POST/PATCH /dashboard/gerenciamento/:tipo` (PATCH acrescenta `/:id`)
- `GET /alertas`, `PATCH /alertas/:id/resolver`

## Validação desta entrega

36 testes automatizados aprovados. O MySQL real, o navegador e a instalação da nova dependência não puderam ser executados neste ambiente. O registry npm estava inacessível. Execute `npm install` antes de utilizar a aplicação e confira o carregamento dos gráficos. A interface ainda pode ter rolagem conforme resolução, zoom e volume de dados. O pacote não contém credenciais nem node_modules.
