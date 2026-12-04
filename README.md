# Insu+ | Tecnologia aplicada ao agronegócio

Projeto acadêmico do Grupo 10 — SPTech. Monitoramento de crescimento da cana-de-açúcar, comparação de insumos, metas, alertas, gerenciamento, calculadora financeira e suporte Jira.

## Instalação e execução

Requisitos: Node.js 20+, MySQL 8.0.16+ e acesso à instância MySQL configurada (local ou VM).

1. Na raiz, execute `npm install` e `npm install --prefix dat-acqu-ino`.
2. Preserve o `.env` local já configurado. Para outra instalação, copie `.env.example` para `.env`, configure MySQL e Jira e gere uma chave JWT privada com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Somente se o banco ainda não existir, execute `database/insumais_instalacao_do_zero.sql` no Workbench. Se já funciona, não execute novamente nem apague o banco.
4. Execute `npm start` e acesse http://localhost:3333 (ou o endereço configurado no `.env`).

## Demonstração

O SQL de instalação limpa inclui duas contas de teste (`admin@insuplus.test` e `analista@insuplus.test`, senha `InsuDemo@2026`). Não use essas contas em produção. O canavial físico é cadastrado automaticamente pelo coletor ao vivo; selecione-o na Visão Geral. Configure a porta serial e a altura de referência de acordo com o equipamento.

- Captura física: `npm run ao-vivo --prefix dat-acqu-ino`.
- Canaviais demonstrativos: `SENSOR_MODO=simulado npm start --prefix dat-acqu-ino` (somente em banco de testes).
- Consulte `DEMONSTRACAO-ARDUINO.md` para configuração detalhada.

## Estrutura

- `public/`: site, autenticação, dashboard, suporte e assets.
- `src/`: rotas, controladores, modelos, autenticação e acesso ao MySQL.
- `dat-acqu-ino/`: aquisição física e demonstrativa.
- `database/`: instalação limpa, consultas, modelo de leitura manual e recuperação de views/sensores em bancos compatíveis.
- `scripts/`: provisionamento de sensores para clientes existentes.
- `tests/`: testes automatizados (`npm test`).

A dashboard mantém os indicadores principais em destaque e os detalhes em abas. Os dados demonstrativos não representam medições agronômicas reais.

## Segurança e versionamento

Não publique `.env`. Se já estiver rastreado no Git, remova-o do índice com `git rm --cached .env` e renove as credenciais que tenham sido expostas. O histórico Git local foi preservado; não foi criado commit nem alterado o remoto. As dependências geradas (`node_modules`) não acompanham o ZIP: instale-as com npm. O arquivo de lock deve ser versionado para reproduzir a instalação.
