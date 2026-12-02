## Fase 1 — Banco de dados pronto para as telas essenciais

### Objetivo
Deixar o MySQL do Insu+ pronto para receber o back-end (API Node.js) e o front,
**cobrindo somente as telas essenciais** da apresentação de 04/12/2026:

1. Login
2. Cadastro da empresa (cliente + primeiro usuário)
3. Visão geral do canavial (dash-home)
4. Insumos (lista e comparação)
5. Detalhe do insumo

Tudo que não serve a essas 5 telas fica **fora** da Fase 1 (ver "Fora do escopo").

### O que entregar
1. `script-banco.sql` único, que roda do zero (DROP/CREATE das tabelas na ordem certa).
2. `script-demo.sql` com os dados de demonstração (ver "Dados de demonstração").
3. `views.sql` com as views usadas pela dashboard (ver "Views").
4. Um parágrafo curto explicando o que mudou em relação ao banco anterior.

Não mexer em back-end nem em front nesta fase. Se algo do banco depender de uma
decisão que não está aqui, perguntar antes de assumir.

### Decisões já aprovadas (respeitar)
- Usuários são só funcionários dos clientes (sem super admin).
- Perfis: ADMIN, GESTOR, ANALISTA. O usuário só enxerga os canaviais da própria empresa.
- Cadastro da empresa: razão social, CNPJ, e-mail e senha, mais o nome do usuário. Login só com e-mail e senha.
- Meta = altura fixa em **centímetros**, cadastrada pelo cliente em cada canavial.
- Um sensor por colmo: **colmo e sensor viram uma só tabela**.
- Insumos são cadastrados pelo cliente (nome, tipo, descrição opcional).
- Grupo de controle = amostra **sem insumo**.
- Leitura do Arduino gravada a cada 30 minutos.
- Exclusão **lógica** (campo de status/ativo; nunca apagar de verdade).
- Alertas só na dashboard, de três tipos: `META_ATINGIDA`, `SENSOR_SEM_LEITURA` (1 hora sem leitura) e `QUEDA_BRUSCA`.
- Sem raio, sem custo, sem lucro, sem retorno financeiro em nenhuma tabela ou view.

### Tabelas necessárias (nomes são sugestão; ajustar ao script atual)
| Tabela | Campos principais | Usada por |
|---|---|---|
| cliente | id, razao_social, cnpj (único), ativo | Cadastro |
| usuario | id, cliente_id, nome, email (único), senha (guardar hash), perfil, ativo | Login, Cadastro |
| canavial | id, cliente_id, nome, meta_altura_cm, ativo | Visão geral (seletor), meta nos gráficos |
| insumo | id, cliente_id, nome, tipo, descricao (opcional), ativo | Insumos, Detalhe |
| amostra | id, canavial_id, insumo_id (**NULL = controle**), nome, ativo | Comparação entre tratamentos |
| colmo | id, amostra_id, codigo_sensor (único), ativo | Detalhe, KPI de sensores |
| historico | id, colmo_id, altura_cm, data_hora | Gráficos, KPIs |
| alerta | id, canavial_id, colmo_id (opcional), tipo, mensagem, status (ABERTO/RESOLVIDO), criado_em, resolvido_em | Alertas abertos, KPI de alertas |

A tabela `alerta` é nova se o banco anterior não a tinha. Índices mínimos:
`historico (colmo_id, data_hora)`, `alerta (canavial_id, status)`, `usuario (email)`.

### O que cada tela precisa do banco
- **Login:** buscar usuário ativo por e-mail e devolver id, nome, perfil e cliente.
- **Cadastro da empresa:** inserir `cliente` e o primeiro `usuario` (perfil ADMIN) juntos; se um falhar, nenhum é gravado.
- **Visão geral (por canavial escolhido no seletor):**
  - KPI 1: insumo com maior altura final e quanto % acima do controle.
  - KPI 2: ganho de altura sobre o controle, em cm.
  - KPI 3: quantidade de alertas abertos.
  - KPI 4: sensores com leitura recente (última hora) / total de sensores ativos.
  - Gráfico de evolução: altura média por mês, por insumo e controle.
  - Gráfico de comparação: altura média final por insumo e controle.
  - Tabela-resumo por insumo e lista de alertas abertos.
- **Insumos:** um registro por insumo com altura final, ganho sobre o controle e quantidade de colmos.
- **Detalhe do insumo:** altura por mês contra o controle, colmos do insumo com a última leitura e os alertas dele.

### Views (alimentam o front sem SQL complexo no JS)
- `vw_altura_mensal`: canavial, insumo (ou "Controle"), mês, altura média em cm.
- `vw_resumo_insumo`: canavial, insumo, altura final, ganho sobre o controle em cm e em %, quantidade de colmos, status.
- `vw_kpis_canavial`: os 4 KPIs de cima, uma linha por canavial.
- `vw_alertas_abertos`: alertas com status ABERTO, tipo, mensagem, canavial/insumo e criado_em.
- `vw_colmos_ultima_leitura`: colmo, insumo, última altura e data/hora da última leitura.

### Dados de demonstração
- 1 cliente (Fazenda Boa Vista), 3 usuários (um por perfil), 1 a 2 canaviais com meta cadastrada.
- Controle + Insumos A, B e C com histórico mensal de janeiro a junho (A líder, coerente com a dashboard atual).
- Pelo menos 1 alerta de cada tipo, para a apresentação mostrar os três.
- Valores de leitura que permitam disparar alerta na demo (o grupo usará `Math.random` para elevar a leitura do Arduino).

### Fora do escopo desta fase
Telas de cadastro de canavial/insumo/amostra/colmo (próxima fase), histórico completo de
alertas, gestão de usuários, configuração, recuperação de senha, alerta de estagnação,
e-mail de alerta, calculadora financeira.

### Critérios de pronto
- O script roda do zero sem erro e na ordem correta das chaves estrangeiras.
- Cada view devolve dados coerentes com os números da dashboard de demonstração.
- Um usuário de um cliente não consegue, por nenhuma view, ver dados de outro cliente (toda consulta filtra por `cliente_id`).
- Nada no banco guarda custo, lucro ou raio.