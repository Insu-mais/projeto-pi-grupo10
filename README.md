<div align="center">
  <img src="public/assets/logo-insu-claro.png" alt="Logo Insu+" width="210" />

  # Insu+ | Tecnologia aplicada ao agronegócio

  **Transformando dados em decisões para o cultivo da cana-de-açúcar.**

  ![Projeto acadêmico](https://img.shields.io/badge/Projeto-Acadêmico-496B38?style=for-the-badge)
  ![SPTech](https://img.shields.io/badge/SPTech-Grupo%2010-243B30?style=for-the-badge)
  ![Status](https://img.shields.io/badge/Status-Em%20desenvolvimento-D4A72C?style=for-the-badge)

  [Sobre](#sobre-o-projeto) · [Tecnologias](#tecnologias) · [Arquitetura](#arquitetura-da-solução) · [Instalação](#como-executar) · [API](#documentação-da-api) · [Equipe](#equipe)
</div>

---

## Sobre o projeto

O **Insu+** é um projeto acadêmico desenvolvido pelo Grupo 10 da São Paulo Tech School (SPTech), na disciplina de Pesquisa e Inovação (PI), com o objetivo de auxiliar na análise do crescimento da cana-de-açúcar em função dos insumos aplicados durante seu cultivo.

A proposta combina sensores ultrassônicos, armazenamento de dados e visualização de indicadores para apoiar pesquisas agrícolas e a comparação entre diferentes tratamentos. A solução busca permitir a estimação de volume e massa seca por colmo, o acompanhamento da evolução do crescimento e a análise do custo-benefício dos insumos.

### Objetivos

- Acompanhar periodicamente o crescimento da cana-de-açúcar.
- Organizar informações de canaviais, amostras, colmos, sensores e insumos.
- Comparar o desempenho de diferentes insumos aplicados ao cultivo.
- Transformar medições em indicadores de fácil interpretação.
- Apoiar decisões agrícolas baseadas em dados.

## Tecnologias

### Aplicação web e banco de dados

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)

O backend utiliza também MySQL2, Dotenv, CORS e o módulo nativo `crypto` do Node.js para proteção das senhas com scrypt.

### Hardware e infraestrutura previstos

![Arduino](https://img.shields.io/badge/Arduino%20Uno-00878F?style=for-the-badge&logo=arduino&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black)

Sensor ultrassônico HC-SR04, Arduino Uno e servidor MySQL em ambiente local ou máquina virtual Linux compõem a proposta de infraestrutura.

## Arquitetura da solução

O fluxo abaixo representa a arquitetura proposta para a solução completa. A coleta automatizada e a integração das dashboards ainda não estão implementadas nesta versão do repositório.

```mermaid
flowchart LR
    A[Sensor ultrassônico] -.-> B[Arduino Uno]
    B -. Coleta prevista .-> C[API Node.js / Express]
    C <--> D[(MySQL)]
    E[Frontend HTML CSS JS] <-->|Cadastro e login| C
    C -. Indicadores previstos .-> F[Dashboards Chart.js]
```

As linhas tracejadas representam integrações previstas. A API atual segue a separação entre rotas, controllers e models: as rotas recebem requisições, os controllers validam e tratam os dados, e os models executam operações no banco.

## Funcionalidades

| Funcionalidade | Situação |
|---|---|
| Site institucional | Implementado |
| Cadastro de empresa e primeiro usuário | Implementado |
| Login integrado ao MySQL | Implementado |
| Hash de senhas e consultas parametrizadas | Implementado |
| Dashboards de crescimento e insumos | Interface com dados simulados |
| Coleta automatizada de sensores | Prevista |
| Indicadores com dados reais do banco | Pendente |
| Proteção de rotas por sessão ou token | Pendente |

## Estrutura do repositório

```text
projeto-pi-grupo10/
├── public/
│   ├── assets/          # Imagens, logotipos e ícones
│   ├── css/             # Estilos da aplicação
│   ├── dashboard/       # Painéis e gráficos
│   ├── index.html       # Site institucional
│   ├── login.html
│   └── cadastro.html
├── src/
│   ├── controllers/     # Validações e regras da API
│   ├── models/          # Operações com o banco
│   ├── routes/          # Rotas HTTP
│   ├── utils/           # Funções auxiliares
│   └── database/
│       ├── config.js
│       ├── script-tabelas.sql
│       ├── atualizar-demo.sql
│       └── migrations/  # Migrações legadas, não utilizadas pelo Insu+
├── .env                 # Configuração de produção
├── .env.dev             # Configuração de desenvolvimento
├── app.js               # Inicialização do servidor
├── package.json
├── LICENSE.txt
└── README.md
```

## Banco de dados

O banco relacional `insumais` organiza as informações da aplicação em oito tabelas:

| Tabela | Finalidade |
|---|---|
| `cliente` | Empresas cadastradas |
| `usuario` | Usuários vinculados às empresas |
| `insumo` | Informações sobre insumos agrícolas |
| `canavial` | Áreas de cultivo |
| `amostra` | Amostras utilizadas no acompanhamento |
| `colmo` | Colmos monitorados |
| `sensor` | Sensores associados ao monitoramento |
| `historico` | Histórico de medições |

O script de criação está disponível em [`src/database/script-tabelas.sql`](src/database/script-tabelas.sql).

## Como executar

### 1. Pré-requisitos

- Node.js (preferencialmente uma versão LTS) e npm.
- MySQL Server 8 ou compatível com o script SQL.
- MySQL Workbench (opcional) e Git (opcional).

### 2. Instalar dependências

Abra o terminal na raiz do projeto:

```bash
npm install
```

### 3. Preparar o banco

Para uma instalação nova, execute o arquivo `src/database/script-tabelas.sql` no MySQL Workbench ou no terminal do MySQL. O script cria o banco `insumais` e suas tabelas.

> Não execute novamente o script completo sobre um banco existente sem revisar seu conteúdo e realizar um backup.

### 4. Configurar o ambiente

Edite o arquivo `.env.dev` com as credenciais do seu ambiente:

```dotenv
AMBIENTE_PROCESSO=desenvolvimento
DB_HOST=localhost
DB_DATABASE=insumais
DB_USER=seu_usuario
DB_PASSWORD='sua_senha'
DB_PORT=3306
APP_PORT=3333
APP_HOST=localhost
```

Caso o banco esteja em uma VM, utilize o IP e a porta configurados no MySQL da VM. Não publique credenciais reais no GitHub.

### 5. Iniciar a aplicação

```bash
npm start
```

Para executar com reinicialização automática durante o desenvolvimento:

```bash
npm run dev
```

Acesse **[http://localhost:3333](http://localhost:3333)**.

## Documentação da API

URL base em desenvolvimento: `http://localhost:3333`.

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/` | Página inicial |
| POST | `/usuarios/cadastrar` | Cadastra uma empresa e seu primeiro usuário |
| POST | `/usuarios/autenticar` | Valida as credenciais do usuário |

### Cadastro

`POST /usuarios/cadastrar` — corpo JSON de exemplo:

```json
{
  "nomeServer": "Empresa Exemplo",
  "cnpjServer": "12345678000199",
  "emailServer": "contato@exemplo.com",
  "senhaServer": "Exemplo@123"
}
```

O CNPJ deve conter 14 dígitos, o e-mail deve ser válido e a senha deve possuir entre 8 e 256 caracteres. O cadastro de novos usuários em empresas existentes ainda não está implementado.

### Autenticação

`POST /usuarios/autenticar` — corpo JSON de exemplo:

```json
{
  "emailServer": "contato@exemplo.com",
  "senhaServer": "Exemplo@123"
}
```

### Códigos HTTP

| Código | Significado |
|---|---|
| 200 | Autenticação bem-sucedida |
| 201 | Cadastro realizado |
| 400 | Dados inválidos |
| 401 | Credenciais incorretas |
| 409 | Cadastro duplicado |
| 500 | Erro interno ou de banco de dados |

> A autenticação valida credenciais, mas ainda não emite tokens nem protege as rotas das dashboards. Esta versão é destinada ao desenvolvimento acadêmico, não à produção.

## Próximas etapas

- Integrar as medições dos sensores à API.
- Desenvolver endpoints de consulta para os indicadores.
- Substituir os dados simulados das dashboards por dados reais.
- Implementar controle de acesso e proteção de rotas.
- Realizar testes de integração e validação com o hardware.

## Equipe

**Grupo 10 — Pesquisa e Inovação | São Paulo Tech School**

| Integrante |
|---|
| Arnold Santos da Silva |
| Davi Almeida dos Santos |
| Gabriel Silva Marques |
| Gabriella Vitoria Ferreira da Silva |
| Julio Cézar Lino dos Santos |
| Leonardo Barbosa Fogaça |

## Licença

O repositório contém a licença [MIT](LICENSE.txt), originalmente atribuída à BandTec Digital School, atual São Paulo Tech School.

---

<div align="center">
  <strong>Insu+ — Cultivando inovação, colhendo conhecimento.</strong>
  <br />
  Desenvolvido pelo Grupo 10 · São Paulo Tech School · 2026
</div>
