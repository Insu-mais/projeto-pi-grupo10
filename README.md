<div align="center">
  <img src="public/assets/logo-insu-escuro.png" alt="Logo Insu+" width="180">

  # Insu+ — Inteligência para o campo

  **Monitoramento do crescimento da cana-de-açúcar e apoio à decisão sobre insumos.**

  ![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
  ![Express](https://img.shields.io/badge/Express-4-404040?logo=express&logoColor=white)
  ![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
  ![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
  ![Arduino](https://img.shields.io/badge/Arduino-HC--SR04-00979D?logo=arduino&logoColor=white)
  ![Chart.js](https://img.shields.io/badge/Chart.js-4.4.7-FF6384?logo=chartdotjs&logoColor=white)
  ![Licença](https://img.shields.io/badge/Licen%C3%A7a-MIT-176945)

  Projeto de Pesquisa e Inovação • Grupo 10 • São Paulo Tech School (SPTech)
</div>

---

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Problema e proposta](#problema-e-proposta)
- [Funcionalidades](#funcionalidades)
- [Arquitetura da solução](#arquitetura-da-solução)
- [Tecnologias](#tecnologias)
- [Modelagem do banco de dados](#modelagem-do-banco-de-dados)
- [Indicadores e regras de negócio](#indicadores-e-regras-de-negócio)
- [Calculadora financeira](#calculadora-financeira)
- [Instalação e configuração](#instalação-e-configuração)
- [Integração com Arduino](#integração-com-arduino)
- [Demonstração do sistema](#demonstração-do-sistema)
- [API e endpoints](#api-e-endpoints)
- [Suporte e Jira](#suporte-e-jira)
- [Segurança e permissões](#segurança-e-permissões)
- [Estrutura de diretórios](#estrutura-de-diretórios)
- [Testes e validação](#testes-e-validação)
- [Solução de problemas](#solução-de-problemas)
- [Limitações e evolução](#limitações-e-evolução)
- [Equipe e licença](#equipe-e-licença)

## Sobre o projeto

O **Insu+** é uma solução acadêmica de tecnologia aplicada ao agronegócio, desenvolvida pelo Grupo 10 da São Paulo Tech School. O projeto integra aquisição de dados por sensores ultrassônicos, armazenamento relacional, análise de indicadores e visualização em dashboards web para apoiar o acompanhamento do crescimento da cana-de-açúcar.

A plataforma permite organizar experimentos em canaviais, registrar tratamentos com diferentes insumos, acompanhar amostras e colmos, estabelecer metas de altura e comparar o desempenho com um grupo de controle. O objetivo é transformar medições periódicas em informações úteis para pesquisadores, gestores e produtores.

O sistema oferece um ambiente de demonstração com dados fictícios e um modo independente de aquisição física com Arduino, permitindo apresentar a arquitetura completa sem depender de vários dispositivos conectados simultaneamente.

### Objetivos

- Automatizar a aquisição de medidas de altura em uma bancada experimental.
- Centralizar o histórico de crescimento, os insumos e as amostras em um banco de dados.
- Acompanhar metas e identificar desvios por meio de indicadores explicáveis.
- Comparar tratamentos sob condições de análise equivalentes.
- Oferecer uma estimativa financeira ilustrativa de cenários de produção.
- Disponibilizar gerenciamento de usuários e atendimento por chamados.

### Público-alvo

Pesquisadores agrícolas, profissionais de empresas sucroenergéticas, gestores de experimentos e produtores interessados em monitorar o desenvolvimento de amostras de cana-de-açúcar.

## Problema e proposta

O acompanhamento manual de amostras pode dificultar a consolidação de históricos e a identificação rápida de diferenças de crescimento. A dispersão das informações também dificulta a comparação de tratamentos e a avaliação de metas durante o ciclo de cultivo.

O Insu+ propõe uma cadeia integrada: medir, registrar, consultar, analisar e apoiar a decisão. A altura da planta é utilizada como variável observada; não deve ser confundida com produtividade em toneladas por hectare ou com comprovação de eficácia agronômica.

```mermaid
flowchart TD
    A[Definir canavial, amostras e insumos] --> B[Instalar e calibrar sensor]
    B --> C[Registrar medições de distância]
    C --> D[Calcular altura e armazenar histórico]
    D --> E[Acompanhar KPIs, metas e alertas]
    E --> F[Comparar tratamentos e grupo de controle]
    F --> G[Avaliar cenários financeiros]
    G --> H[Apoiar a decisão do pesquisador]
```

A solução valoriza sustentabilidade, uso responsável de recursos, inovação, usabilidade e decisões orientadas por dados. Esses são objetivos do projeto, não resultados de impacto comprovados em campo.

## Funcionalidades

### Site institucional

A página inicial apresenta a proposta, o problema, o funcionamento da solução, os valores do projeto, a calculadora financeira e os caminhos para cadastro, login e suporte.

### Cadastro e autenticação

- Cadastro separado do nome completo do usuário e da razão social da empresa.
- CNPJ com 14 dígitos, e-mail e senha; o cadastro público exige ao menos oito caracteres, maiúscula, minúscula, número e caractere especial.
- Validação visual dos requisitos de senha e confirmação em tempo real.
- Login com emissão de token JWT.
- Criação transacional da empresa, do primeiro administrador e do conjunto demonstrativo reservado.
- Exibição do nome pessoal na saudação e da razão social e perfil no cabeçalho da dashboard.

O CNPJ identifica uma empresa única no banco. Para adicionar usuários de uma empresa existente, utilize o Gerenciamento com uma conta ADMIN, em vez de cadastrar outra empresa pelo formulário público. A validação atual do CNPJ confere o formato, não os dígitos verificadores oficiais.

### Visão geral do canavial

A página `public/dashboard/dash-home.html` permite selecionar canavial e tratamento, acompanhar as principais KPIs, consultar a evolução da meta e o ritmo de crescimento, acessar detalhes e verificar alertas.

A interface segue uma hierarquia visual: números prioritários em destaque, descrições curtas e referências interpretativas nos cartões, gráficos organizados em abas e detalhes complementares disponíveis sob demanda. Alertas de risco são destacados em vermelho. A versão desktop foi projetada para reduzir a necessidade de rolagem; em telas pequenas, a adaptação pode exigir rolagem para preservar a leitura.

### Comparação de insumos

A página `dash-insumos.html` permite comparar amostras do mesmo canavial, ciclo e modo de coleta. Considera datas compartilhadas e cobertura dos colmos, apresenta crescimento, ritmo, uniformidade e ganho sobre o controle quando houver dados suficientes. Um grupo de controle é representado por uma amostra sem insumo associado.

### Detalhes do tratamento

A página `dash-detalhes.html` apresenta informações por colmo, cobertura das leituras, altura, uniformidade, crescimento em relação à meta e histórico de metas. Valores indisponíveis não devem ser interpretados como zero.

### Metas e alertas

ADMIN e GESTOR podem definir uma altura-alvo e prazo na Visão Geral. O início registra a altura média e o conjunto de colmos considerado. Uma nova meta substitui a anterior, que permanece no histórico. O sistema combina alertas persistidos no banco com avisos calculados a partir da cobertura, do ritmo e da projeção.

### Gerenciamento

A página `dash-gerenciamento.html` organiza canaviais, insumos, amostras, colmos, metas e usuários. Permite listar, cadastrar e editar registros de acordo com as permissões. A desativação lógica preserva históricos; amostras podem ser encerradas. Metas são cadastradas/substituídas pela Visão Geral. Colmos cadastrados por essa interface são demonstrativos; a bancada física possui provisionamento próprio.

### Central de chamados

O formulário público (`suporte.html`) e a área de suporte autenticada na dashboard (`dash-suporte.html`) enviam solicitações à integração Jira. O cliente informa e-mail, título e descrição e recebe a identificação do chamado quando a API externa confirma sua criação.

## Arquitetura da solução

A aplicação web utiliza arquitetura cliente-servidor, com frontend estático, API HTTP em Express, controladores, modelos, middleware de autenticação e banco de dados MySQL. A aquisição serial é executada em processos separados da aplicação web.

```mermaid
flowchart LR
    subgraph CAMPO[Coleta física]
      S[HC-SR04] --> A[Arduino Uno]
      A -->|Serial USB| D[Data Acquino ao-vivo.js]
    end
    SIM[Coletor demonstrativo main.js] -->|INSERT de dados simulados| DB[(MySQL insumais)]
    D -->|INSERT de leitura física| DB
    subgraph SERVIDOR[Aplicação Node.js / Express]
      API[Rotas HTTP] --> AUTH[Middleware JWT]
      AUTH --> CTRL[Controladores e modelos]
      CTRL -->|SQL parametrizado e views| DB
      API --> SD[Controlador Service Desk]
    end
    B[Navegador HTML CSS JS Chart.js] <-->|HTTP e JSON| API
    SD -->|HTTPS| J[Jira REST API]
```

A Data Acquino grava diretamente no MySQL; a dashboard não precisa acessar a porta serial nem consultar diretamente o Arduino. O Express entrega páginas estáticas e fornece endpoints que consultam as medições. O gráfico utiliza Chart.js disponibilizado localmente por `/vendor/chart.js`.

### Fluxo de aquisição física

1. O HC-SR04 mede a distância entre o sensor e o objeto abaixo dele.
2. O Arduino transmite a distância em centímetros pela porta serial USB.
3. `dat-acqu-ino/ao-vivo.js` interpreta e valida a linha, calcula a altura e grava o registro.
4. A API Express consulta as últimas 60 leituras do canavial físico autorizado.
5. A Visão Geral consulta a API a cada dois segundos enquanto a aba está visível e o modo físico está selecionado.

### Fluxo demonstrativo

O processo `dat-acqu-ino/main.js` atualiza colmos simulados ativos, utiliza um relógio virtual por canavial e registra a origem das medições. A demonstração permite observar o comportamento de várias amostras em um período comprimido. Não se trata de crescimento real medido em campo.

### Implantação

O servidor MySQL pode estar no mesmo computador ou em uma máquina virtual Linux. A aplicação web e o coletor devem apontar para a mesma instância e base `insumais`. O coletor físico deve ser executado em um ambiente que consiga acessar a porta USB serial. A topologia local/VM depende da infraestrutura disponível; o repositório não contém uma implantação automatizada de produção.

## Tecnologias

| Camada | Tecnologia | Finalidade |
|---|---|---|
| Interface | HTML5, CSS3, JavaScript puro | Páginas, validação, interação e layout |
| Gráficos | Chart.js 4.4.7 | Evolução, ritmo e visualização das medições |
| Backend | Node.js 20+ e Express 4 | Servidor HTTP, rotas e regras de negócio |
| Persistência | MySQL 8.0.16+ | Tabelas, integridade referencial, views e consultas |
| Driver | mysql2/promise | Pool de conexões, transações e parâmetros SQL |
| Configuração | dotenv | Variáveis de ambiente |
| Autenticação | jsonwebtoken e Node.js crypto | JWT HS256 e hash scrypt com salt |
| Hardware | Arduino Uno e HC-SR04 | Protótipo de medição ultrassônica |
| Comunicação | SerialPort 10.4.x | Leitura de dados via USB serial |
| Atendimento | Jira REST API v3 | Criação de chamados |
| Testes | node:test | Testes automatizados de lógica e integração simulada |
| Versionamento | Git e GitHub | Histórico e colaboração |

## Modelagem do banco de dados

O banco `insumais` possui **14 tabelas e 11 views**. Todas as medições de distância e altura são expressas em centímetros. A estrutura separa clientes, usuários, experimentos, medições, metas e informações específicas de demonstração.

```mermaid
erDiagram
    CLIENTE ||--o{ USUARIO : possui
    CLIENTE ||--o{ CANAVIAL : possui
    CLIENTE ||--o{ INSUMO : cadastra
    CANAVIAL ||--o{ AMOSTRA : contem
    INSUMO o|--o{ AMOSTRA : trata
    AMOSTRA ||--o{ COLMO : agrupa
    COLMO ||--o{ LEITURA : recebe
    COLMO ||--o{ ALERTA : gera
    AMOSTRA ||--o{ META : possui
    USUARIO ||--o{ META : define
    META ||--o{ META_COLMO : fixa
    COLMO ||--o{ META_COLMO : integra
    CLIENTE ||--o| SENSOR_DEMO : reserva
    COLMO ||--o| SENSOR_DEMO : identifica
    LEITURA ||--o| SENSOR_DEMO_CAPTURA : detalha
    CANAVIAL ||--o| SENSOR_RELOGIO : possui
    LEITURA ||--o| SENSOR_DIA : associa
```

### Tabelas

| Tabela | Responsabilidade |
|---|---|
| `cliente` | Razão social, CNPJ único, estado e data de cadastro |
| `usuario` | Nome, e-mail único, hash de senha, perfil e vínculo com cliente |
| `canavial` | Área experimental, altura-meta de referência e estado |
| `insumo` | Insumos de cada cliente, tipo, descrição e estado |
| `amostra` | Tratamento, ciclo, canavial e insumo opcional |
| `colmo` | Identificação, distância de referência, estado e modo de coleta |
| `leitura` | Distância, altura, instante real da gravação e colmo |
| `alerta` | Tipo, mensagem, estado e datas de geração/resolução |
| `meta` | Alturas inicial e desejada, prazo, autor e estado |
| `meta_colmo` | Colmos fixados na meta e altura inicial individual |
| `sensor_demo` | Conjunto demonstrativo reservado por cliente e última origem |
| `sensor_demo_captura` | Origem, valores físicos quando disponíveis e crescimento acumulado |
| `sensor_relogio` | Data virtual e instante da última rodada por canavial |
| `sensor_dia` | Associação de uma leitura ao dia de cultivo simulado |

A coluna gerada `meta.amostraVigente`, com índice único, permite somente uma meta `VIGENTE` por amostra. A tabela `meta_colmo` preserva o grupo inicial para que alterações posteriores no cadastro não modifiquem retroativamente a base de comparação.

### Views de análise

| View | Finalidade |
|---|---|
| `vw_leitura_relogio` | Integra a data real da leitura à data virtual quando existente |
| `vw_dash_tratamentos` | Lista os tratamentos disponíveis por cliente e canavial |
| `vw_dash_contexto` | Consolida meta, modo, início do histórico e referência temporal |
| `vw_dash_colmos` | Seleciona os colmos relevantes para o contexto |
| `vw_dash_ultimas_leituras` | Recupera a última leitura e sua idade |
| `vw_dash_alturas` | Calcula cobertura e média de altura |
| `vw_dash_controle` | Obtém alturas de referência e inicial do grupo de controle |
| `vw_dash_alertas` | Lista alertas abertos do tratamento |
| `vw_dash_kpis` | Consolida progresso, ritmos, ganho e alertas |
| `vw_dash_evolucao` | Série histórica diária com cobertura completa e ponto inicial da meta |
| `vw_dash_ritmo_diario` | Calcula o ritmo entre pontos históricos consecutivos |

As views utilizam CTEs e funções de janela do MySQL 8. A ordem de criação das dependências deve ser preservada. O script de instalação reúne a estrutura inteira e os dados de demonstração.

## Indicadores e regras de negócio

As KPIs priorizam valor, significado e contexto de interpretação. As regras abaixo descrevem as implementações em `metaCalculos.js`, `analiseCalculos.js` e nas views SQL.

Considere `H0` = altura média inicial da meta, `H` = altura média observada, `Hm` = altura desejada, `t` = dias decorridos, `T` = duração da meta em dias e `r` = dias restantes.

| Indicador | Fórmula ou regra | Interpretação |
|---|---|---|
| Altura média atual | Soma das alturas válidas / total de colmos considerados | Altura observada do grupo com cobertura suficiente |
| Progresso da meta | `(H - H0) / (Hm - H0) × 100` | Parcela do crescimento necessário já realizada |
| Progresso esperado | `min(100, max(0, t / T × 100))` | Fração do prazo transcorrido |
| Crescimento diário | `(H - H0) / t` | Crescimento médio por dia, disponível após pelo menos um dia |
| Ritmo planejado | `(Hm - H0) / T` | Crescimento diário necessário no plano inicial |
| Ritmo restante | `max(0, Hm - H) / r` | Ritmo necessário para atingir a meta no prazo restante |
| Projeção linear | `max(0, H + ritmo × r)` | Estimativa da altura final caso o ritmo se mantenha |
| Ganho sobre controle | `crescimento do tratamento - crescimento do controle` | Diferença em cm no período comparável |
| Uniformidade (CV) | `desvio-padrão populacional / média × 100` | Menor CV representa menor dispersão relativa; exige ao menos dois valores |
| Cobertura | `colmos válidos / colmos considerados` | Qualidade/completude da observação |
| Alertas | Ocorrências persistidas abertas + avisos calculados | Sinais de atenção no tratamento selecionado |

### Exemplo de acompanhamento

Uma amostra começa com 120 cm, possui meta de 350 cm em 30 dias e apresenta 124 cm após dois dias.

| Indicador | Resultado |
|---|---:|
| Altura observada | 124 cm |
| Crescimento acumulado | 4 cm |
| Progresso realizado | 1,74% |
| Progresso esperado | 6,67% |
| Ritmo observado | 2 cm/dia |
| Ritmo planejado | 7,67 cm/dia |
| Altura ainda necessária | 226 cm |
| Prazo restante | 28 dias |
| Projeção linear | 180 cm |

A comparação entre ritmo observado e planejado sinaliza risco de não cumprir a meta. A projeção é uma estimativa matemática, não uma garantia de altura final.

### Regras de consistência

- Uma meta nova requer altura desejada superior à média inicial, prazo de pelo menos 24 horas e leitura recente de todos os colmos considerados.
- O padrão de atualidade dos indicadores de tratamento é 60 minutos (`SILENCIO_MIN`); medições sem cobertura adequada não são tratadas como crescimento zero.
- A comparação entre tratamentos usa ciclos, modos de dados e datas em comum, com cobertura completa nas observações consideradas.
- O ganho sobre controle depende de um grupo de controle comparável e de leituras suficientes. Não é calculado quando o controle é ausente ou ambíguo.
- Ritmos históricos são calculados pela duração dos intervalos, não pela suposição de crescimento em dias sem medição.
- O painel de aquisição física usa métricas de bancada, não metas agronômicas aceleradas.

## Calculadora financeira

A calculadora está no site institucional (`public/js/calculadora.js`) e simula cenários com base na área plantada, densidade de canas e insumo selecionado. Seus parâmetros são fixos e ilustrativos, não cotações em tempo real.

Para área `A` em hectares e densidade `N` em canas por hectare:

```text
Produção estimada (t) = A × N × 1,2 / 1000
Receita sem insumo    = produção estimada × 107
Custo do insumo       = A × (N / 60000) × 2000
Resultado com insumo  = receita sem insumo × (1 + ganho) - custo do insumo
Variação (%)          = (resultado com insumo - receita sem insumo) / receita sem insumo × 100
```

O código considera 1,2 kg por cana, R$ 107 por tonelada e R$ 2.000 de insumo por 60 mil canas. O ganho é uma hipótese do simulador: nitrogênio `min(0,30 × N/60000, 0,50)`, fosfato `0,35` e potássio `0,30 / max(0,50, N/60000)`.

Embora a interface utilize o termo "lucro", a receita sem insumo e o resultado após o custo do insumo não incluem todos os custos de produção. Os valores não correspondem ao lucro líquido nem a uma recomendação de investimento. A calculadora não utiliza automaticamente as leituras reais da dashboard nem valida a eficácia econômica de um tratamento.

## Instalação e configuração

### Pré-requisitos

- Git (caso utilize o repositório remoto).
- Node.js 20+ e npm.
- MySQL 8.0.16+ (local ou em VM Linux).
- MySQL Workbench ou cliente de linha de comando MySQL.
- Navegador moderno.
- Arduino Uno, HC-SR04, cabo USB e componentes de montagem, somente para coleta física.
- Credenciais Jira, somente para criação efetiva de chamados.

### 1. Obter o projeto

```bash
git clone https://github.com/Insu-mais/projeto-pi-grupo10.git
cd projeto-pi-grupo10
```

Alternativamente, extraia o ZIP atualizado e abra o terminal na pasta que contém `app.js` e `package.json`. O remoto pode não conter todas as alterações presentes no ZIP mais recente; utilize a versão que você pretende apresentar.

### 2. Instalar dependências

```bash
npm install
npm install --prefix dat-acqu-ino
```

O segundo comando instala as dependências da coleta. O coletor também utiliza bibliotecas da raiz, portanto ambas as instalações são necessárias para a demonstração completa. Não versione `node_modules`.

### 3. Configurar o banco

Para uma instalação realmente nova, abra `database/insumais_instalacao_do_zero.sql` no Workbench e execute o arquivo inteiro, ou utilize:

```bash
mysql -u root -p < database/insumais_instalacao_do_zero.sql
```

O script cria `insumais`, as 14 tabelas, 11 views e a base fictícia de teste. Ele foi projetado para banco inexistente; não o execute sobre uma base já em uso. Se o seu banco já funciona, mantenha-o. Não é necessário executar `DROP DATABASE` para atualizar a aplicação.

| Arquivo | Uso |
|---|---|
| `database/insumais_instalacao_do_zero.sql` | Instalação limpa e dados demonstrativos |
| `database/05_integracao_sensores.sql` | Recuperação de views e tabelas de integração em banco compatível, após backup |
| `database/04_consultas.sql` | Consultas para conferir KPIs e registros; ajuste os IDs |
| `database/03_leituras_manuais.sql` | Modelo opcional de inserção manual para colmos físicos antigos |
| `database/LEIA-ME.md` | Orientações complementares do banco |

### 4. Configurar variáveis de ambiente

Em uma instalação nova, copie o modelo:

```bash
cp .env.example .env
```

No PowerShell, utilize `Copy-Item .env.example .env`. Se já possui `.env` funcional, preserve-o e revise somente as configurações necessárias.

Gere um segredo JWT exclusivo e mantenha-o privado:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Exemplo de configuração local (substitua os campos vazios):

```dotenv
AMBIENTE_PROCESSO=desenvolvimento
DB_HOST=127.0.0.1
DB_DATABASE=insumais
DB_USER=
DB_PASSWORD=
DB_PORT=3306
APP_HOST=localhost
APP_PORT=3333
JWT_SECRET=
JWT_EXPIRES=8h
SILENCIO_MIN=60

JIRA_HOST=
JIRA_EMAIL=
JIRA_API_TOKEN=
JIRA_PROJECT_KEY=
JIRA_DEFAULT_ISSUE_TYPE_ID=

SENSOR_CLIENTE_EMAIL=admin@insuplus.test
SENSOR_ALTURA_CM=
SENSOR_PORTA=
SENSOR_CAMPO_SERIAL=0
SENSOR_MODO=simulado
SENSOR_API_PORT=3300
```

| Variável | Descrição |
|---|---|
| `DB_HOST`, `DB_PORT` | Endereço e porta da instância MySQL; em VM, utilize a rede ou encaminhamento configurado |
| `DB_DATABASE` | Nome da base, normalmente `insumais` |
| `DB_USER`, `DB_PASSWORD` | Credenciais de acesso MySQL |
| `APP_HOST`, `APP_PORT` | Endereço de escuta e porta da aplicação web |
| `JWT_SECRET` | Chave privada obrigatória, com no mínimo 32 caracteres |
| `JWT_EXPIRES` | Tempo de validade do token (padrão: 8h) |
| `SILENCIO_MIN` | Limite de atualidade para indicadores dos tratamentos (padrão: 60 min) |
| `JIRA_*` | Configuração da integração de suporte, apenas no servidor |
| `SENSOR_CLIENTE_EMAIL` | E-mail de usuário ativo que identifica a empresa da bancada física |
| `SENSOR_ALTURA_CM` | Distância medida entre sensor e solo, em cm |
| `SENSOR_PORTA` | Porta serial do dispositivo |
| `SENSOR_CAMPO_SERIAL` | Campo da linha serial que contém a distância (0 ou 1, modo ao vivo) |
| `SENSOR_MODO` | `simulado` ou `hibrido` no coletor demonstrativo |
| `SENSOR_API_PORT` | Porta local do serviço demonstrativo (padrão: 3300) |

Não compartilhe o `.env` nem use credenciais reais em exemplos públicos. Para ambientes com VM, confirme conectividade, porta e permissões do usuário MySQL antes de iniciar os serviços.

### 5. Executar o site

```bash
npm start
```

Acesse [http://localhost:3333](http://localhost:3333) ou o endereço definido no `.env`.

Durante o desenvolvimento, é possível utilizar `npm run dev` (Nodemon) para reiniciar o servidor automaticamente após alterações nos arquivos.

### 6. Acessar a conta de demonstração

As credenciais abaixo pertencem exclusivamente à base fictícia criada pelo SQL de instalação limpa.

| Perfil | E-mail | Senha de teste |
|---|---|---|
| ADMIN | `admin@insuplus.test` | `InsuDemo@2026` |
| ANALISTA | `analista@insuplus.test` | `InsuDemo@2026` |

As duas contas pertencem à mesma empresa demonstrativa. Em uma instalação real, remova ou desative essas contas e não reutilize a senha de teste.

## Integração com Arduino

### Montagem física e calibração

Posicione o HC-SR04 acima da amostra, apontando verticalmente para baixo. Meça a distância de referência entre a face do sensor e o solo. Mantenha a estrutura fixa e a área de medição livre de obstáculos. A ligação de alimentação, TRIG e ECHO deve seguir o sketch efetivamente gravado na placa e a documentação do hardware.

O firmware `.ino` não acompanha esta versão do repositório. É necessário gravar um sketch compatível no Arduino. A saída serial precisa enviar a distância em centímetros como número decimal com ponto, terminada por quebra de linha, a 9600 baud. Exemplos: `18.2` ou `18.2;outro_campo` com o campo 0 selecionado. Não envie somente o estado digital 0/1 ou a duração bruta do pulso como se fosse uma distância.

A altura é calculada por:

```text
altura (cm) = distância sensor-solo (cm) - distância sensor-amostra (cm)
```

Exemplo: referência de 40 cm e distância capturada de 18,2 cm resultam em 21,8 cm de altura. O coletor arredonda para uma casa decimal e rejeita distâncias inválidas, nulas ou superiores à referência.

### Encontrar a porta serial

```bash
# macOS
ls /dev/cu.*

# Linux
ls /dev/ttyACM* /dev/ttyUSB*
```

No Windows, consulte o Gerenciador de Dispositivos ou a Arduino IDE para identificar a porta COM. Feche o Monitor Serial antes de iniciar o coletor, pois dois processos podem disputar o mesmo dispositivo.

Configure o `.env` com os valores reais da bancada:

```dotenv
SENSOR_CLIENTE_EMAIL=admin@insuplus.test
SENSOR_ALTURA_CM=40
SENSOR_PORTA=/dev/cu.usbmodemXXXX
SENSOR_CAMPO_SERIAL=0
```

Os valores acima são exemplos, não uma calibração universal.

### Captura física em tempo real

Em um segundo terminal, na raiz do projeto:

```bash
npm run ao-vivo --prefix dat-acqu-ino
```

O processo identifica a empresa pelo e-mail, provisiona um canavial **Arduino — tempo real**, uma amostra física e um colmo com identificador `ARDUINO-AO-VIVO-01`, caso ainda não existam. Depois, registra medições válidas na tabela `leitura`, sem acrescentar crescimento aleatório.

Na Visão Geral, atualize a página e escolha **Arduino — tempo real**. O painel apresenta altura física, distância medida, referência da bancada, histórico recente e estado da conexão com base na atualidade das leituras.

A aquisição limita gravações a uma a cada dois segundos e a interface consulta as últimas 60 medições a cada dois segundos enquanto está visível. A API considera o sensor online quando a última leitura tem idade entre zero e dez segundos. Isso é uma verificação indireta de disponibilidade, não uma garantia de conexão elétrica contínua.

Se a calibração mudar, o coletor não reutiliza automaticamente o histórico anterior. Preserve a referência original ou planeje um novo conjunto de testes, evitando misturar medidas incompatíveis.

### Canaviais e sensores demonstrativos

Em um terceiro terminal, **somente em uma base de testes**:

```bash
SENSOR_MODO=simulado npm start --prefix dat-acqu-ino
```

No PowerShell:

```powershell
$env:SENSOR_MODO = 'simulado'
npm start --prefix dat-acqu-ino
```

O coletor atualiza os colmos simulados ativos da base, não apenas os da conta logada. Cada rodada ocorre com intervalo aproximado de um minuto; o primeiro registro estabelece a data virtual inicial e os próximos avançam um dia por rodada válida. O relógio fica persistido em `sensor_relogio` e não avança enquanto o processo está desligado.

O código também possui modo legado `hibrido`, que combina captura do Arduino no conjunto demonstrativo reservado com crescimento fictício. Ele **não é equivalente à coleta física ao vivo**. Para apresentar o Arduino real e vários canaviais fictícios simultaneamente, use `ao-vivo` junto com `SENSOR_MODO=simulado`, e não dois coletores disputando a mesma porta serial.

| Modo | Origem | Tabela de leitura | Escala temporal |
|---|---|---|---|
| Ao vivo (`ao-vivo.js`) | Distância física do Arduino | `leitura`, colmo `simulado=0` | Segundos reais |
| Simulado (`main.js`) | Dados gerados pelo software | `leitura` e metadados de demonstração | Dias virtuais |
| Híbrido (`main.js`) | Captura física associada a crescimento demonstrativo no conjunto reservado | `leitura` e `sensor_demo_captura` | Dias virtuais |

Mantenha a procedência dos dados clara ao apresentar resultados. Variações em segundos na bancada representam mudanças de medição ou movimentação do objeto, não crescimento biológico instantâneo.

Consulte também [DEMONSTRACAO-ARDUINO.md](DEMONSTRACAO-ARDUINO.md) e [dat-acqu-ino/README.md](dat-acqu-ino/README.md).

## Demonstração do sistema

Sugestão de roteiro para apresentação acadêmica:

1. Apresente o desafio de acompanhar o crescimento da cana e comparar tratamentos.
2. Mostre o site institucional e simule um cenário na calculadora financeira.
3. Entre como administrador e abra o seletor de canaviais na Visão Geral.
4. Selecione um tratamento demonstrativo e interprete altura, progresso, ritmo e alertas.
5. Alterne as abas dos gráficos e apresente detalhes da meta.
6. Abra a comparação de insumos e explique o papel do grupo de controle.
7. Selecione **Arduino — tempo real** e demonstre a alteração das leituras físicas ao movimentar um objeto na bancada.
8. Mostre o registro no MySQL e explique a comunicação entre os componentes.
9. Apresente o gerenciamento e a central de chamados, conforme as credenciais disponíveis.

Antes da apresentação, teste o login, a comunicação MySQL, a porta serial, a atualização dos dados e a integração Jira. Se o hardware não estiver disponível, apresente o ambiente demonstrativo explicitamente como tal.

## API e endpoints

A aplicação utiliza JSON e autenticação Bearer nos endpoints privados. Os exemplos abaixo referem-se à porta padrão 3333.

| Método | Endpoint | Autenticação | Finalidade |
|---|---|---|---|
| GET | `/` | Pública | Site institucional |
| POST | `/usuarios/cadastrar` | Pública | Cadastro da empresa e administrador |
| POST | `/usuarios/autenticar` | Pública | Autenticação e emissão de JWT |
| GET | `/canaviais` | Bearer | Listagem dos canaviais do cliente |
| GET | `/canaviais/:id/ao-vivo` | Bearer | Dados recentes do Arduino físico |
| GET | `/dashboard/tratamentos?canavial=ID` | Bearer | Tratamentos disponíveis |
| GET | `/dashboard/tratamento?canavial=ID&amostra=ID` | Bearer | KPIs, meta, histórico, alertas e cobertura |
| POST | `/dashboard/meta?canavial=ID&amostra=ID` | ADMIN/GESTOR | Cadastro/substituição de meta |
| GET | `/dashboard/comparacao?canavial=ID` | Bearer | Comparação; filtros opcionais `ciclo` e `modo` |
| GET | `/dashboard/detalhes?canavial=ID&amostra=ID` | Bearer | Detalhes e histórico do tratamento |
| GET | `/dashboard/gerenciamento/:tipo` | Bearer, conforme perfil | Lista registros de um módulo |
| POST | `/dashboard/gerenciamento/:tipo` | ADMIN/GESTOR, conforme módulo | Cria registros |
| PATCH | `/dashboard/gerenciamento/:tipo/:id` | ADMIN/GESTOR, conforme módulo | Edita registros |
| GET | `/alertas` | Bearer | Lista alertas; filtros `canavial` e `status` opcionais |
| PATCH | `/alertas/:id/resolver` | ADMIN/GESTOR | Marca alerta como resolvido |
| POST | `/serviceDesk/tickets` | Pública | Encaminha chamado ao Jira |

Os tipos de gerenciamento são `canaviais`, `insumos`, `amostras`, `colmos`, `metas` e `usuarios`. O módulo de usuários é restrito a ADMIN; metas não são criadas/editadas pelo endpoint genérico.

O coletor demonstrativo também expõe `GET /sensores/digital` em `127.0.0.1:3300` por padrão. Essa rota fornece as últimas distâncias capturadas pelo modo híbrido e não é a fonte utilizada pela dashboard ao vivo.

### Exemplo de autenticação

```bash
curl -X POST http://localhost:3333/usuarios/autenticar \
  -H 'Content-Type: application/json' \
  -d '{"emailServer":"admin@insuplus.test","senhaServer":"InsuDemo@2026"}'
```

A resposta contém os dados do usuário, a razão social, o perfil e o token. A senha e o hash não são retornados. Utilize o token recebido nos exemplos a seguir:

```bash
curl http://localhost:3333/canaviais \
  -H 'Authorization: Bearer SEU_TOKEN'
```

```bash
curl 'http://localhost:3333/dashboard/tratamento?canavial=1&amostra=2' \
  -H 'Authorization: Bearer SEU_TOKEN'
```

Substitua os IDs pelos registros pertencentes ao cliente autenticado.

### Exemplo de cadastro de meta

```bash
curl -X POST 'http://localhost:3333/dashboard/meta?canavial=1&amostra=2' \
  -H 'Authorization: Bearer SEU_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"alturaMeta":350,"dataLimite":"2027-12-31"}'
```

A data é ilustrativa: escolha um prazo futuro adequado à data de referência do canavial. A operação exige perfil autorizado, altura-alvo superior à atual e cobertura suficiente de leituras.

### Respostas HTTP

`200` consulta/alteração bem-sucedida; `201` cadastro/criação; `400` dados inválidos; `401` autenticação inválida; `403` perfil sem permissão; `404` registro não encontrado; `409` conflito de dados/estado; `500` erro interno; `502` falha de integração externa; `503` serviço indisponível ou não configurado.

## Suporte e Jira

A central de chamados integra o Insu+ à API REST do Jira. Configure no `.env`:

```dotenv
JIRA_HOST=https://sua-organizacao.atlassian.net
JIRA_EMAIL=
JIRA_API_TOKEN=
JIRA_PROJECT_KEY=
JIRA_DEFAULT_ISSUE_TYPE_ID=
```

O host deve utilizar HTTPS. A conta/token deve possuir permissão para criar issues no projeto informado. Se nenhum ID de tipo for configurado, o controlador tenta o tipo `Solicitação de serviço`.

O frontend envia `summary`, `description` e `email` a `/serviceDesk/tickets`. O servidor valida os campos e encaminha a solicitação para `/rest/api/3/issue`, incluindo o e-mail do solicitante na descrição. Em caso de sucesso, devolve a chave, o ID e o link da issue.

O tratamento operacional em níveis N1, N2 e N3 pode ser organizado no Jira: N1 para triagem e dúvidas simples, N2 para incidentes técnicos e N3 para especialistas. A versão atual cria chamados; não implementa automaticamente classificação por nível, SLA, escalonamento ou acompanhamento completo do ciclo de vida dentro do Insu+.

## Segurança e permissões

### Perfis de acesso

| Operação | ADMIN | GESTOR | ANALISTA |
|---|:---:|:---:|:---:|
| Consultar dashboards e alertas | Sim | Sim | Sim |
| Consultar módulos operacionais | Sim | Sim | Sim |
| Cadastrar/editar canaviais, insumos, amostras e colmos | Sim | Sim | Não |
| Criar/substituir metas | Sim | Sim | Não |
| Resolver alertas | Sim | Sim | Não |
| Gerenciar usuários e perfis | Sim | Não | Não |
| Abrir chamado | Sim | Sim | Sim |

O formulário de suporte também está disponível sem login. O conjunto demonstrativo reservado possui proteções adicionais de edição. O cadastro público exige senha forte; o gerenciamento de usuários atualmente exige de 8 a 256 caracteres, mas não aplica todas as mesmas regras de composição no backend.

### Mecanismos implementados

- Hash de senha scrypt com salt aleatório e comparação por `timingSafeEqual`.
- JWT assinado com HS256 e validade configurável.
- Verificação da conta e do cliente ativos em consultas autenticadas.
- Escopo de acesso por `idCliente` e validação de registros pertencentes à empresa.
- Verificação de perfil no backend em operações protegidas.
- Consultas parametrizadas e transações nas operações que alteram vários registros relacionados.
- Credenciais Jira e MySQL configuradas no servidor, sem necessidade de enviá-las ao navegador.

### Cuidados para publicação

O projeto é um protótipo acadêmico. O token é armazenado em `localStorage`, CORS está habilitado sem lista restritiva na aplicação atual e não há limitação de requisições implementada nas rotas públicas. Antes de uma implantação real, revise esses pontos, utilize HTTPS, um usuário de banco com privilégios mínimos, proteção contra abuso, backups e monitoramento.

Verifique arquivos rastreados pelo Git:

```bash
git ls-files .env .env.dev
```

Caso algum segredo tenha sido versionado, remova os arquivos sensíveis do índice (por exemplo, `git rm --cached .env`, se estiver rastreado) e renove as credenciais expostas. O `.gitignore` não remove arquivos já versionados nem apaga segredos do histórico. Revise também o histórico antes de tornar o repositório público.

## Estrutura de diretórios

```text
projeto-pi-grupo10/
├── app.js                         # Inicialização do Express
├── package.json                   # Dependências e comandos da aplicação
├── package-lock.json
├── .env.example                   # Modelo de configuração sem segredos
├── .gitignore
├── README.md
├── LICENSE.txt
├── DEMONSTRACAO-ARDUINO.md
├── public/
│   ├── index.html                 # Site institucional e calculadora
│   ├── login.html
│   ├── cadastro.html
│   ├── suporte.html
│   ├── assets/                    # Identidade visual e imagens
│   ├── css/                       # Estilos do site e dashboards
│   ├── js/
│   │   ├── conta.js               # Login, cadastro e validação
│   │   └── calculadora.js         # Simulação financeira
│   └── dashboard/
│       ├── dash-home.html         # Visão geral e Arduino ao vivo
│       ├── dash-insumos.html      # Comparação de insumos
│       ├── dash-detalhes.html     # Detalhes do tratamento
│       ├── dash-gerenciamento.html
│       ├── dash-suporte.html
│       └── js/                    # APIs, gráficos, metas, auth e hierarquia visual
├── src/
│   ├── controllers/               # Regras de negócio e consultas
│   ├── database/config.js         # Pool MySQL
│   ├── middleware/auth.js        # Autenticação e sessão
│   ├── models/                   # Usuários e provisionamento
│   ├── routes/                   # Endpoints Express
│   └── utils/                    # Validações e normalização
├── dat-acqu-ino/
│   ├── ao-vivo.js                 # Coleta física independente
│   ├── main.js                    # Simulação e modo híbrido
│   ├── medidas.js                 # Interpretação e cálculo de medidas
│   ├── package.json
│   └── README.md
├── database/
│   ├── insumais_instalacao_do_zero.sql
│   ├── 03_leituras_manuais.sql
│   ├── 04_consultas.sql
│   ├── 05_integracao_sensores.sql
│   └── LEIA-ME.md
├── scripts/
│   └── provisionar-sensor-demo.js
└── tests/                        # Testes automatizados
```

O `.env` local e `node_modules` são necessários conforme a instalação, mas não devem ser publicados no GitHub.

## Testes e validação

Execute na raiz:

```bash
npm test
```

| Arquivo | Escopo |
|---|---|
| `arduinoAoVivo.test.js` | Interpretação de linhas e medidas físicas |
| `sensorDemo.test.js` | Regras de simulação e medição |
| `metaCalculos.test.js` | Progresso, ritmo, projeção e estados |
| `metaViews.test.js` | Regras e estrutura SQL relacionadas às metas |
| `analiseCalculos.test.js` | Comparação de grupos, médias e CV |
| `gerenciamento.test.js` | Validações e regras de gerenciamento |
| `conclusoes.test.js` | Conclusões exibidas pelo frontend |
| `apresentacao.test.js` | Comportamento e formatação de apresentação |

### Verificações manuais no Workbench

```sql
USE insumais;
SHOW FULL TABLES WHERE Table_type = 'BASE TABLE';
SHOW FULL TABLES WHERE Table_type = 'VIEW';
SELECT * FROM vw_dash_tratamentos;
SELECT * FROM vw_dash_kpis;
```

Para conferir as últimas medições físicas:

```sql
SELECT ca.nome AS canavial, c.identificacao, l.distancia,
       l.altura, l.dtLeitura
FROM leitura l
JOIN colmo c ON c.id = l.fk_colmo
JOIN amostra a ON a.id = c.fk_amostra
JOIN canavial ca ON ca.id = a.fk_canavial
WHERE c.identificacao = 'ARDUINO-AO-VIVO-01'
  AND c.simulado = 0
ORDER BY l.dtLeitura DESC, l.id DESC
LIMIT 10;
```

### Checklist de integração

- [ ] Instalação limpa cria as 14 tabelas e 11 views sem erros.
- [ ] Login ADMIN e ANALISTA funciona com a base de teste.
- [ ] Cadastro exibe nome pessoal separado da razão social.
- [ ] Perfis sem permissão não conseguem modificar registros protegidos.
- [ ] Visão Geral, comparação, detalhes e gerenciamento carregam corretamente.
- [ ] KPIs informam ausência de dados sem substituí-la por zero.
- [ ] O coletor físico grava medidas válidas e não adiciona crescimento fictício.
- [ ] O seletor inclui o Arduino após o provisionamento da bancada.
- [ ] Os canaviais simulados atualizam independentemente do Arduino.
- [ ] A central de chamados cria uma issue real no Jira configurado.

Os testes automatizados não substituem a validação de uma instância real de MySQL, do hardware físico ou da API Jira.

## Solução de problemas

| Sintoma | Verificação e solução |
|---|---|
| `Configure JWT_SECRET...` | Crie/configure `.env` na raiz e gere um segredo privado de pelo menos 32 caracteres |
| `ER_NO_SUCH_TABLE` (1146) | Confirme a base e a existência das tabelas/views; execute a instalação limpa apenas para base inexistente. Para recuperar views em base compatível, faça backup e use o script 05 |
| `Unknown column` (1054) | A estrutura existente pode estar desatualizada; confira `DESCRIBE meta` e as dependências. `CREATE TABLE IF NOT EXISTS` não migra colunas antigas |
| `EPERM: uv_cwd` | Feche o terminal antigo, abra outro e acesse novamente a pasta do projeto. No macOS, confira permissão de acesso a Downloads |
| `ECONNREFUSED` no MySQL | Verifique se o serviço está ativo e se host/porta/encaminhamento da VM correspondem ao `.env` |
| `ER_ACCESS_DENIED_ERROR` | Revise usuário, senha e permissões MySQL |
| `EADDRINUSE` | Feche o processo que utiliza a porta ou ajuste a porta correspondente |
| Login 401 | Confira credenciais, estado do usuário e se o token não está expirado; saia e entre novamente |
| Erro 403 | Confira o perfil de acesso e as permissões do módulo |
| Arduino não aparece | Inicie `npm run ao-vivo --prefix dat-acqu-ino`, confira o e-mail da empresa, o provisionamento e recarregue a dashboard |
| Porta serial não encontrada/ocupada | Confira a conexão USB e a porta configurada; feche o Monitor Serial e outros coletores |
| Arduino sem leituras | Confira baud rate, quebra de linha, campo serial, unidade cm e referência física; inspecione o terminal do coletor |
| KPIs sem dados | Confira a existência de leituras recentes, cobertura de colmos, meta vigente e grupo de controle comparável |
| Jira 503/502 | Confira configuração, token, projeto e permissões; o suporte depende da API externa |

Para conferir a tabela de metas, por exemplo:

```sql
USE insumais;
DESCRIBE meta;
```

Ela deve conter `dtLimite`, `simulado` e `amostraVigente`, entre as demais colunas. Faça backup antes de qualquer alteração estrutural. Em caso de erro durante a criação das views, corrija o primeiro erro antes de prosseguir: views posteriores dependem das anteriores.

## Limitações e evolução

O Insu+ é um protótipo acadêmico. A captura física da versão atual foi desenvolvida para um único conjunto identificado por empresa. Os múltiplos sensores apresentados na demonstração podem ser colmos com dados gerados pelo software, não necessariamente dispositivos físicos instalados simultaneamente. A medição ultrassônica está sujeita à geometria do alvo, ao ambiente, à montagem e à calibração.

A altura não substitui análise agronômica completa, produtividade, qualidade da matéria-prima ou experimentos controlados. Resultados simulados e parâmetros financeiros são ilustrativos. Projeções lineares não capturam todas as fases do desenvolvimento da planta.

Possíveis próximos passos:

- Identificação e aquisição simultânea de múltiplos sensores físicos, com telemetria individual.
- Firmware versionado, calibração documentada e validação em campo.
- Integração dos custos reais por tratamento e parâmetros financeiros editáveis.
- Exportação de relatórios e aprimoramento dos gráficos históricos.
- Monitoramento de serviços, logs estruturados, alertas de indisponibilidade e testes de integração reais.
- TLS, restrições de CORS, proteção contra abuso e estratégia de sessão adequada à produção.
- Implantação reproduzível, migrações versionadas, backups e recuperação de falhas.
- Acompanhamento de chamados, SLA e escalonamento integrado ao Jira.

Esses itens são propostas de evolução e não funcionalidades já implementadas.

## Equipe e licença

**Grupo 10 — Projeto de Pesquisa e Inovação, São Paulo Tech School (SPTech).**

O código reúne contribuições nas áreas de desenvolvimento web, banco de dados, aquisição de dados, arquitetura, governança de TI, documentação e experiência do usuário.

Repositório: [Insu-mais/projeto-pi-grupo10](https://github.com/Insu-mais/projeto-pi-grupo10).

### Documentação complementar

- [Manual de demonstração com Arduino](DEMONSTRACAO-ARDUINO.md)
- [Data Acquino](dat-acqu-ino/README.md)
- [Banco de dados](database/LEIA-ME.md)
- [Licença MIT](LICENSE.txt)

A documentação oficial de [Node.js](https://nodejs.org/), [Express](https://expressjs.com/), [MySQL](https://dev.mysql.com/doc/), [Chart.js](https://www.chartjs.org/docs/latest/), [SerialPort](https://serialport.io/) e [Arduino](https://docs.arduino.cc/) fornece referências complementares sobre as tecnologias utilizadas.

---

<div align="center">
  <strong>Insu+ — Do dado bruto à decisão de negócio.</strong><br>
  Tecnologia e inteligência de dados a serviço do campo.
</div>
