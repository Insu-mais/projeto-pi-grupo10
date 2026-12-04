# Insu+ | Tecnologia aplicada ao agronegócio

Versão local consolidada do projeto acadêmico do Grupo 10. Site institucional, calculadora, autenticação, suporte Jira, dashboard de metas e comparação de insumos, gerenciamento e aquisição de dados Data Acquino.

## Instalação

Requisitos: Node.js 20+, MySQL 8.0.16+ e conexão com a VM. Na raiz, execute `npm install` e `npm install --prefix dat-acqu-ino`. Copie `.env.example` para `.env` e configure host, usuário, senha, porta do MySQL e uma chave JWT própria de pelo menos 32 caracteres. Configure também as variáveis JIRA_* para o suporte. Não publique o `.env`.

Banco novo: execute `database/01_instalar.sql`. Banco existente: faça backup; confirme que as 10 tabelas anteriores são compatíveis e execute `database/05_integracao_sensores.sql`. O script de instalação não apaga tabelas existentes. Se faltarem `meta` e `meta_colmo`, instale suas definições do script 01 antes da migração.

Em um CMD, `npm start`. Em outro, `npm start --prefix dat-acqu-ino`. Acesse http://localhost:3333. Configure a porta serial e altura do equipamento de acordo com a instalação real. Para clientes anteriores, `node scripts/provisionar-sensor-demo.js ID_CLIENTE`.

## Coleta e dashboard

Cadastro cria conjunto padrão reservado. No modo híbrido, o Arduino alimenta apenas o colmo padrão; os demais colmos novos são simulados. Cada rodada de 60 segundos representa um dia de cultivo simulado. A data de coleta real é preservada; o banco registra a data virtual e a origem. O crescimento acumulado não diminui, estabiliza no limite de maturidade e registra alertas para queda física. A simulação é demonstrativa, não evidência de eficácia agrícola.

Acesse Gerenciamento para cadastrar outros canaviais, tratamentos e colmos. A comparação exige grupos com cobertura em datas comuns. O suporte envia chamados por `/serviceDesk/tickets` quando o Jira está configurado. O modo `simulado` permite testar sem Arduino; mantenha `hibrido` para a demonstração física.

## Validação

`npm test` executa os testes automatizados. O MySQL, Arduino, Jira e navegador ainda precisam de validação no ambiente final. Veja `CONSOLIDACAO.md` para as diferenças de recuperação e os arquivos removidos.
