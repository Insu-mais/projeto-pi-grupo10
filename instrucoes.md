# Insu+ — Situação Atual, Alinhamento de KPIs e Escopo da Dashboard

## 1) Objetivo desta etapa

Entregar a **tela da dashboard (`dash-home.html`) 100% funcional, coerente e navegável** para a apresentação, com dados reais vindos da API/MySQL a partir de **carga mockada/semeada diretamente no banco** (sem depender de telas ou formulários de cadastro de canavial, insumo, amostra ou colmo estarem prontos no site).

## 2) O que já está funcionando (Base destravada)

1. **Autenticação e Sessão:**

   * `POST /usuarios/autenticar` validando senha com `.trim()` e retornando JWT com `idUsuario`, `idCliente` (`fk_cliente`) e `nome`.

2. **Isolamento por Cliente (`fk_cliente`):**

   * `GET /canaviais` retorna apenas os canaviais do cliente logado.

   * As rotas do dashboard (`kpis`, `evolucao`, `resumo`, `alertas`) validam `WHERE id = ? AND fk_cliente = ?`, bloqueando acesso a canaviais de outros clientes.

3. **Encadeamento de Dados no Banco:**

   * Estrutura validada: `cliente` → `canavial` / `insumo` → `amostra` → `colmo` → `leitura` e `alerta`.

   * Com o dataset mínimo inserido no MySQL, a tela já carrega dados reais ao selecionar o canavial.

4. **Header do Dashboard (repaginação):**
    * O header agora exibe o nome do cliente logado (campo `nome` do JWT) em `dash-home.html`, `dash-insumos.html` e páginas de detalhes (`dash-detalhesA/B/C`).
    * `dash-home.html` atualiza via `public/dashboard/js/main.js`; as demais páginas atualizam via script lendo `localStorage.usuarioLogado`.

## 3) Entendimento e Ajuste das 4 KPIs na Tela

Para que a dashboard faça sentido imediato para o usuário (analista/gestor) sem ambiguidades visuais, cada card cruza dados específicos e deve ter **título, valor e subtítulo alinhados**:

| Card na Tela | O que responde ao usuário | Dados cruzados no banco | Ajuste necessário | 
| ----- | ----- | ----- | ----- | 
| **1. Tratamento com maior ganho** (`#kpi-lider-name`, `#kpi-lider-desc`) | Qual insumo está performando melhor no canavial selecionado em comparação ao Controle (`fk_insumo IS NULL`). | `canavial` → `amostra` (agrupada por `fk_insumo`) → `colmo` → `leitura` (`altura`, `dtLeitura`). | Hoje retorna `null` (`—`). Ajustar `dashboardController.js:kpis()` para retornar `{ nome, ganhoCm }` (ou o de maior altura com aviso *"Sem amostra controle"* caso não haja controle). | 
| **2. Colmos na meta** (`#kpi-colmos-meta`) | Quantos colmos monitorados já atingiram ou passaram da `metaAltura` do canavial na última leitura (`X de Y`). | `canavial.metaAltura` × última `leitura.altura` de cada `colmo` do canavial. | No `dash-home.html`, o título atual diz *"Ganho de altura sobre o controle"*, mas exibe `X de Y` colmos na meta. **Corrigir o `<h4>` para `"Colmos na meta"`** e o subtítulo para `"atingiram a meta"`. | 
| **3. Alertas abertos** (`#kpi-alertas`) | Quantos eventos exigem atenção agora (`status = 'ABERTO'`). | `alerta` (`status = 'ABERTO'`) → `colmo` → `amostra` → `canavial`. | Manter contagem e exibir lista logo abaixo para consulta e resolução (`ADMIN` / `GESTOR`). | 
| **4. Sensores com leitura recente** (`#kpi-sensores`) | Quantos sensores reais ativos (`ativo = 1` e `simulado = 0`) enviaram leitura dentro de `SILENCIO_MIN` (`X de Y`). | `colmo` (`ativo = 1`, `simulado = 0`) × última `leitura.dtLeitura` vs. `SILENCIO_MIN`. | Manter cálculo e deixar claro no subtítulo: `"ativos com leitura recente"`. | 

### Ajustes de coerência visual na `dash-home.html`

* **Badge de demonstração (`#badge-demo`):** Remover o texto fixo *"Dados demonstrativos."* do subtítulo principal da página para que a sinalização fique exclusivamente no badge `#badge-demo` quando `temDadosSimulados` for verdadeiro (`colmo.simulado = 1`).

* **Textos dos gráficos:** Substituir textos estáticos antigos (*"janeiro a junho"*, *"O Insumo A encerrou junho..."*) por descrições dinâmicas ou neutras condizentes com o ciclo monitorado.

## 4) Novo Escopo das Próximas Instruções (Foco: Dashboard Funcional com Dados Mockados)

### O que FICA FORA deste momento (não gastar tempo agora)

* Criação ou integração de formulários web para cadastrar canaviais, insumos, amostras ou colmos.

* Tela interna de gerenciamento de usuários ou seletores de perfil no cadastro público.

### O que ENTRA no foco imediato (ordem de execução)

#### Etapa 1 — Ajuste Simples de Perfil no Back-end (`usuarioModel.js` e `usuarioController.js`)

* **Cadastro público (`POST /usuarios/cadastrar`):** Ao criar a empresa (`cliente`) + primeiro usuário na transação, passar `'ADMIN'` explicitamente no `INSERT INTO usuario (fk_cliente, nome, email, senhaHash, perfil)` para que o criador da conta não nasça como `ANALISTA` por `DEFAULT`.

* **Autenticação (`POST /usuarios/autenticar`):** Incluir `u.perfil` no `SELECT` do `usuarioModel.autenticar` e incluir `perfil: usuario.perfil` no payload do JWT e no retorno JSON do `usuarioController.autenticar`.

* **Perfis `GESTOR` e `ANALISTA`:** Neste momento, são criados via **carga mockada/SQL** diretamente na tabela `usuario` (com `senhaHash` válido) para testar diferentes níveis de acesso sem precisar construir tela de usuários agora.

#### Etapa 2 — Alinhamento Visual e de KPIs no Front-end (`dash-home.html` e `main.js`)

* Corrigir o título/descrição do card **Colmos na meta** para bater com o dado `X de Y`.

* Limpar textos estáticos desatualizados dos gráficos e do subtítulo da página.

* Garantir que o seletor de canavial carregue automaticamente o primeiro canavial do cliente logado (evitando `404` por ID fixo `1`) e atualize KPIs, gráficos, tabela-resumo e alertas ao trocar de opção.

#### Etapa 3 — Ajuste do `insumoLider` no Back-end (`dashboardController.js`)

* Implementar o cálculo do tratamento líder na rota `GET /dashboard/kpis?canavial=<id>`:

  * Calcular a média da última altura por insumo e comparar com a média da amostra controle (`fk_insumo IS NULL`).

  * Retornar `{ nome, ganhoCm }` quando houver controle, ou `{ nome, ganhoCm: null, semControle: true }` destacando o tratamento de maior altura quando não houver controle.

#### Etapa 4 — Script SQL de Carga Mockada Completa por Canavial

* Criar um script SQL reutilizável (parametrizado por `@id_cliente` / `@id_canavial`) que gere um cenário rico e realista sem precisar de formulários:

  * **1 amostra Controle** (`fk_insumo = NULL`) + **2 ou 3 tratamentos** (ex.: Nitrogênio, Fosfato, Potássio).

  * **Múltiplos colmos** misturando cenários: colmos acima da meta, colmos abaixo da meta, colmos semeados (`simulado = 1`) e colmos ao vivo (`simulado = 0`, incluindo ao menos 1 recente e 1 silencioso para validar os KPIs).

  * **Histórico de leituras** ao longo de vários dias do ciclo para formar curvas claras no gráfico de evolução, barras consistentes na comparação e métricas preenchidas na tabela-resumo (`alturaMin`, `alturaMax`, `ganhoSobreControle`, `cmPorDia`, `colmosNaMeta`).

  * **Alertas variados** (`META_ATINGIDA`, `QUEDA_BRUSCA`, `SENSOR_SEM_LEITURA`) nos status `ABERTO` e `RESOLVIDO`.

#### Etapa 5 — Validação Ponta a Ponta da Tela

* Testar login com o usuário do cliente mockado.

* Conferir todos os blocos da tela sem erros no console:

  1. Seletor de canavial e badge de demonstração;

  2. Os 4 cards de KPI;

  3. Abas de gráficos (Evolução e Comparação);

  4. Tabela-resumo por insumo;

  5. Lista de alertas abertos e botão **Resolver** (respeitando permissão `ADMIN`/`GESTOR` vs. `ANALISTA`).
