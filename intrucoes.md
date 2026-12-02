# Insu+ — Arquitetura v3 (banco, dashboard e plano de entrega)

Apresentação: **sexta, 04/12/2026, à tarde.** Congelamento do código: **quinta à noite.**
Este documento foi escrito para ser entregue ao grupo e ao agente de IA que ajuda com banco e back-end. Ele é a **fonte única de decisões**: se algo não estiver aqui, pergunte antes de inventar.

---

## 1. Decisões fechadas

* Produto = **informação de crescimento**. A decisão (qual insumo usar) é sempre do cliente. **Nenhuma métrica de lucro/custo** no dashboard.
* Usuários são só **funcionários dos clientes** (sem super admin). Perfis: `ADMIN`, `GESTOR`, `ANALISTA`. Cada usuário vê **apenas os canaviais da própria empresa**.
* O **raio saiu** de tudo. Só altura (cm).
* **Um sensor por colmo**; só existe **um sensor real** (Arduino + HC-SR04 pela porta serial). O sensor mede **distância** do ponto fixo até o topo da cana; a altura é calculada.
* Alcance do sensor é **parâmetro** (MVP acadêmico; o grupo pode superestimar o alcance e deve explicar isso na apresentação).
* **Meta** = altura fixa em cm, cadastrada pelo cliente **por canavial**.
* **Controle** = amostra **sem insumo**.
* **Insumos são cadastrados pelo cliente** (nome livre + tipo de uma lista fixa).
* Gravação de leitura a cada **30 min** (mediana das medições do intervalo). Alerta de sensor após **1 hora** sem leitura.
* **Exclusão lógica**: nunca apagar de verdade; usar `ativo`/`status`.
* Alertas aparecem **na dashboard** (e-mail fica para o futuro). Tipos: `META_ATINGIDA`, `SENSOR_SEM_LEITURA`, `QUEDA_BRUSCA`. Estagnação fica para depois.
* Cadastro: razão social, CNPJ, **nome**, e-mail, senha. Login: e-mail e senha. Recuperação de senha fora do escopo.
* A calculadora financeira do site **não será alterada** e é independente da dashboard.
* Banco **recriado do zero** (dados antigos eram de teste).



---

## 2. Banco de dados (8 tabelas)

Versão simplificada para o nível de 1º semestre, mantendo as 8 tabelas e suas relações principais, sem recursos avançados que ainda não foram vistos em aula (como `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`, `ENUM`, `ON DELETE RESTRICT`, `INDEX`, colunas geradas ou `CHECK`). As validações de tipo/perfil, regras de negócio, prevenção de alerta aberto duplicado e preenchimento de `dtResolvido` ao resolver ficam no back-end.

Convenções: chaves `id INT PRIMARY KEY AUTO_INCREMENT`; altura/distância em **cm**, `DECIMAL(6,1)`; datas com `CURRENT_TIMESTAMP` quando aplicável.

| Tabela | Colunas | Regras |
| --- | --- | --- |
| `cliente` | id, razaoSocial, cnpj CHAR(14), ativo, dtCadastro | cnpj `UNIQUE` |
| `usuario` | id, fk_cliente, nome, email, senhaHash, perfil VARCHAR(20) (ADMIN, GESTOR, ANALISTA), ativo, dtCriacao | email `UNIQUE` no sistema; senha **sempre hash (bcrypt)** |
| `canavial` | id, fk_cliente, nome, metaAltura (cm), ativo, dtCadastro | metaAltura > 0 (validado no back-end) |
| `insumo` | id, fk_cliente, nome, tipo VARCHAR(30) (NITROGENIO, FOSFATO, POTASSIO, NPK, ORGANICO, OUTRO), descricao (opcional), ativo | `UNIQUE (fk_cliente, nome)`; descrição é só informativa |
| `amostra` | id, fk_canavial, fk_insumo (**NULL = controle**), nome, dtCicloInit DATE, dtColeta DATE NULL, status VARCHAR(20) (EM_ANDAMENTO, ENCERRADA) | dtCicloInit = início do ciclo da cana (plantio/rebrota) |
| `colmo` | id, fk_amostra, identificacao, distanciaSolo (cm), dtInstalacao, ativo, simulado | `UNIQUE (fk_amostra, identificacao)`; colmo já contém o sensor; `simulado=1` = dado semeado sem sensor ao vivo |
| `leitura` | id BIGINT, fk_colmo, distancia, altura, dtLeitura (preenchida pelo servidor) | **altura = distanciaSolo − distancia**, calculada e **gravada na inserção** |
| `alerta` | id, fk_colmo, tipo VARCHAR(30) (META_ATINGIDA, SENSOR_SEM_LEITURA, QUEDA_BRUSCA), mensagem, status VARCHAR(20) (ABERTO, RESOLVIDO), dtGerado, dtResolvido NULL, fk_usuario_resolveu NULL | não duplicar alerta ABERTO do mesmo tipo para o mesmo colmo (validado no back-end); `dtResolvido` preenchida ao resolver |

Relações: cliente 1:N usuario, canavial, insumo · canavial 1:N amostra · insumo 1:N amostra · amostra 1:N colmo · colmo 1:N leitura, alerta.

**Isolamento por cliente:** toda consulta da dashboard chega até `canavial.fk_cliente` e compara com o cliente **do login** (nunca com parâmetro enviado pelo navegador).

---

## 3. Parâmetros (arquivo .env, nunca fixos no código)

| Parâmetro | Padrão |
| --- | --- |
| INTERVALO_GRAVACAO_MIN | 30 |
| INTERVALO_MEDICAO_S | 5 |
| MIN_MEDICOES_VALIDAS | 3 (por janela de gravação) |
| ALCANCE_MAX_CM | ajustável ao cenário da apresentação |
| SILENCIO_MIN | 60 (reduzir na demo, ex.: 2) |
| QUEDA_BRUSCA_CM | 10 |
| JANELA_CRESCIMENTO_DIAS | 7 |
| DEMO_MODE / DEMO_INTERVALO_S | false / 10 |
| COLMO_AO_VIVO_ID, PORTA_SERIAL | definidos na instalação |



---

## 4. Regras de alerta

* **META_ATINGIDA:** ao gravar uma leitura, se `altura >= canavial.metaAltura` e não houver alerta ABERTO desse tipo para o colmo. Mensagem: "Colmo X atingiu a meta de Y cm".
* **QUEDA_BRUSCA:** se `altura < altura da leitura anterior − QUEDA_BRUSCA_CM`. Mensagem neutra: "Queda brusca de altura detectada no colmo X (de A para B cm)". Não afirmar a causa.
* **SENSOR_SEM_LEITURA:** verificação **periódica** (a cada poucos minutos, no back-end) para colmos `ativo=1` e `simulado=0` cuja última leitura é mais antiga que SILENCIO_MIN (ou inexistente). Não nasce de inserção, porque o problema é não chegar dado.
* **Resolver:** `ADMIN` e `GESTOR`. Preenche status, dtResolvido e fk_usuario_resolveu.



---

## 5. Leitor da serial e modo demonstração

1. O Arduino mede a distância a cada INTERVALO_MEDICAO_S e envia pela serial.
2. O programa Node lê a serial e agrupa as medições da janela. Descarta leituras inválidas (zero, acima de ALCANCE_MAX_CM, resultando em altura negativa).
3. Se a janela tiver pelo menos MIN_MEDICOES_VALIDAS, calcula a **mediana**, calcula `altura = distanciaSolo − mediana` e grava **uma** linha em `leitura` (dtLeitura do servidor).
4. Em seguida roda as regras META_ATINGIDA e QUEDA_BRUSCA.
5. O colmo alimentado vem da configuração (COLMO_AO_VIVO_ID).
6. **DEMO_MODE:** a janela de gravação passa a DEMO_INTERVALO_S e o programa pode somar/subtrair valores sorteados (Math.random) à altura para cruzar a meta (alerta bom) ou provocar uma queda (alerta ruim). **O sorteio existe somente neste programa, só com DEMO_MODE ligado.** Nunca na API ou no banco.
7. Calibração do colmo ao vivo: ajustar `distanciaSolo` para que a primeira leitura real fique perto da última altura semeada (o sensor é lido numa bancada, em escala).
8. Se a gravação no banco falhar, registrar o erro no log e tentar na próxima janela (sem travar o programa).



---

## 6. Dashboard

Estrutura (de cima para baixo): cabeçalho com nome da empresa, **seletor de canavial** e selo "dados de demonstração" (aparece quando o canavial tem colmos `simulado=1`) → 4 KPIs → gráfico de linhas → tabela-resumo → lista de alertas.

**Definições**

* *Dia do ciclo* = dias desde `amostra.dtCicloInit`.
* *Altura diária do colmo* = média das leituras do dia.
* *Altura do insumo no dia D* = média das alturas diárias dos colmos das amostras desse insumo.
* *Dia comparável* = último dia do ciclo em que **todas** as amostras comparadas têm dados.
* Grupos comparados: **por insumo** (amostras do mesmo insumo agrupadas); controle = amostras sem insumo.



**KPIs (topo)**

1. **Insumo com maior ganho sobre o controle:** nome e ganho em cm no dia comparável. Sem controle: mostrar o de maior altura e avisar que falta o controle.
2. **Colmos na meta:** x de y (última altura >= metaAltura).
3. **Alertas abertos.**
4. **Sensores com leitura recente:** x de y (colmos `ativo=1` e `simulado=0`, leitura dentro de SILENCIO_MIN).



**Gráfico de linhas (Chart.js):** eixo X = dia do ciclo; uma linha por insumo (altura do insumo no dia); controle cinza tracejado; linha horizontal da meta (dataset constante); legenda clicável para esconder séries.

**Tabela-resumo por insumo:** nº de colmos · altura mín–máx (última altura de cada colmo) · ganho sobre o controle (dia comparável) · crescimento cm/dia (últimos JANELA_CRESCIMENTO_DIAS dias) · colmos na meta. Não há KPI isolado de "altura média".

**Lista de alertas abertos:** tipo, mensagem, data, amostra; botão "resolver" só para ADMIN/GESTOR.

**Estados vazios:** sem controle → aviso; sem leituras → mensagem "sem dados no período".

**Removido do mockup:** custo/retorno, kg aplicados, cards de "melhores insumos", tela por nutriente (vira agrupamento por `tipo`, fase 3), "altura final em junho".

---

## 7. Contrato da API (ajustar nomes ao padrão que o projeto já usa)

Todas as rotas (exceto cadastro/login) exigem login. O `idCliente` e o `perfil` vêm **da sessão/token**. Usar **consultas parametrizadas** (nunca concatenar texto do usuário no SQL).

| Rota | Quem | Entrada | Saída |
| --- | --- | --- | --- |
| POST /usuarios/cadastrar | público | razaoSocial, cnpj, nome, email, senha | cria cliente + usuário ADMIN (em transação) |
| POST /usuarios/login | público | email, senha | idUsuario, idCliente, nome, perfil, token |
| GET /canaviais | todos | — | [{id, nome, metaAltura}] |
| POST /canaviais | ADMIN, GESTOR | nome, metaAltura | id |
| GET /insumos | todos | — | [{id, nome, tipo, descricao}] |
| POST /insumos | ADMIN, GESTOR | nome, tipo, descricao? | id |
| GET /dashboard/kpis?canavial= | todos | — | {insumoLider:{nome, ganhoCm, diaComparavel}|null, semControle, colmosNaMeta:{atingiram,total}, alertasAbertos, sensores:{comLeituraRecente,total}, temDadosSimulados} |
| GET /dashboard/evolucao?canavial= | todos | — | {metaAltura, series:[{insumo, controle, pontos:[{diaCiclo, altura}]}]} |
| GET /dashboard/resumo?canavial= | todos | — | [{insumo, controle, colmos, alturaMin, alturaMax, ganhoSobreControle, cmPorDia, colmosNaMeta}] |
| GET /alertas?canavial=&status= | todos | — | [{id, tipo, mensagem, dtGerado, colmo, amostra, status}] |
| PATCH /alertas/:id/resolver | ADMIN, GESTOR | — | ok |

Fase 2 (se houver tempo): POST /amostras, GET /amostras, POST /colmos, POST /usuarios (ADMIN), rotas de desativar.

---

## 8. Permissões

| Ação | ADMIN | GESTOR | ANALISTA |
| --- | --- | --- | --- |
| Ver dashboard e alertas | ✔ | ✔ | ✔ |
| Resolver alerta | ✔ | ✔ | — |
| Cadastrar canavial, insumo, amostra, colmo | ✔ | ✔ | — |
| Gerenciar usuários | ✔ | — | — |

Verificar no **servidor** (middleware). Esconder botões no front é só visual.

---

## 9. Carga de demonstração

* Script que gera os dados com **datas relativas ao dia da execução**, podendo ser **apagado e recriado** (tocando só no cliente de demonstração). Rodar de novo na quinta à noite e na sexta de manhã.
* 1 cliente "demo" com **3 usuários** (um por perfil, senha conhecida pelo grupo).
* 1 canavial com meta (ex.: 180 cm), 4 amostras: **controle**, nitrogênio, fosfato, potássio; ~5 colmos por amostra, ~90 dias, 1 a 4 leituras/dia, curvas de crescimento com ruído (controle abaixo dos insumos; valores ajustáveis).
* Colmos semeados com `simulado=1`.
* 1 **colmo ao vivo** (`simulado=0`) numa das amostras, com histórico semeado terminando ~10 cm abaixo da meta, alimentado pelo leitor.
* Alguns alertas já existentes em estados variados (abertos e resolvidos).



---

## 10. Plano em fases

**Fase 1 — essencial (meta: quarta à noite, mais formulários na quinta de manhã)**

1. Banco v3 + carga de demonstração *(agente)*
2. Cadastro e login com hash e perfil na sessão *(agente)*
3. Leitor da serial + gravação + modo demo *(agente + 1 pessoa com o Arduino)*
4. Motor de alertas (META_ATINGIDA, QUEDA_BRUSCA e verificação de silêncio) *(agente)*
5. Rotas da dashboard e de alertas *(agente)*
6. Front da dashboard (seletor, KPIs, linhas, tabela, alertas), começando com JSON de exemplo do contrato *(grupo)*
7. Formulários de canavial (com meta) e de insumo *(grupo, rotas pelo agente)*



**Fase 2 — se sobrar tempo (quinta à tarde)**
Formulário de amostra · gráfico de barras do ganho sobre o controle · esconder botões por perfil · botões de desativar (exclusão lógica) · tela de usuários · formulário de colmo.

**Fase 3 — depois da apresentação**
Estagnação · detalhe do colmo · filtros de período e amostra · validação de CNPJ por dígitos · validar que o insumo é do mesmo cliente do canavial · e-mail de alertas · recuperação de senha.

**Calendário**

* **Qua 02/12:** manhã = itens 1, 2 e layout do front; tarde = itens 3, 5 e ligar o front; noite = checkpoint (login → dashboard com dados da carga).
* **Qui 03/12:** manhã = itens 4 e 7; tarde = Fase 2 conforme sobra; **noite = congelar**, regerar a carga, backup e ensaio.
* **Sex 04/12:** manhã = só ensaio e regerar a carga; tarde = apresentação.



**Critérios de aceite da Fase 1**

* Dois clientes diferentes: um não vê canavial, insumo ou alerta do outro.
* O cadastro cria cliente + usuário ADMIN; senha nunca em texto puro.
* O leitor grava exatamente 1 leitura por janela e descarta janelas com poucas medições válidas.
* Alertas não duplicam (validado no back-end antes de inserir); resolver muda o status, preenche `dtResolvido` e registra quem resolveu.
* A dashboard mostra o selo de demonstração e trata a falta de controle.
* ANALISTA não consegue resolver alerta nem cadastrar (testar chamando a rota direto).



---

## 11. Regras para o agente de IA

1. Seguir este documento. **Não alterar o modelo de dados** sem perguntar.
2. Consultas **parametrizadas**; `idCliente` sempre da sessão.
3. Senhas com bcrypt. Parâmetros em .env.
4. Sem Math.random fora do leitor em DEMO_MODE.
5. Explicar cada arquivo gerado em linguagem simples: o grupo precisa entender o código para a arguição.
6. Entregar em passos pequenos, cada um com um jeito de testar (consulta, chamada de rota ou resultado esperado).



## 12. Riscos e plano B

* **Serial/Arduino falha no dia:** usar a carga de demonstração e mostrar vídeo ou prints do fluxo funcionando.
* **Carga com data antiga:** regerar antes de apresentar.
* **Muito código gerado sem entendimento:** reservar quinta à noite para cada pessoa explicar o seu pedaço.
* **Pergunta da banca sobre lucro:** a calculadora do site é um simulador ilustrativo; a dashboard mostra apenas dado medido.
* **Pergunta sobre o alcance do sensor:** o protótipo usa HC-SR04; a versão final usaria sensor de maior alcance.