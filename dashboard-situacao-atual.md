# Situação atual — Login e Dashboard (o que mudou)

## 1) Visão geral
Nesta versão, o sistema funciona assim:
- **Login** autentica usuário contra o **MySQL** e gera um **JWT**.
- O **Dashboard** usa o JWT para identificar o **cliente (`idCliente`)** do usuário e então busca, no banco, os dados do **canavial selecionado**.

O problema principal que destravou o desenvolvimento foi garantir que:
1) o login autentica corretamente;  
2) o dashboard busca o **canavial pertencente** ao cliente do token;  
3) as tabelas encadeadas do banco estão preenchidas para que os cards/gráficos/alertas tenham dados.

---

## 2) Login — o que estava errado e o que mudou
### Sintoma
- O navegador mostrava **401 (Unauthorized)** em `POST /usuarios/autenticar`.

### Causa
- A senha enviada pelo front-back estava falhando na validação do hash quando existiam **espaços invisíveis** na entrada.

### Alteração feita (foco principal)
- Em `public/login.html`, foi ajustado o envio da senha:
  - de: `let senha = ipt_senha.value;`
  - para: `let senha = ipt_senha.value.trim();`

### Resultado
- O login passou a funcionar e o dashboard deixou de ser bloqueado.

---

## 3) Dashboard — rotas envolvidas e validações
O front do dashboard chama, conforme o canavial selecionado:
- `GET /canaviais` (lista canaviais do cliente)
- `GET /dashboard/kpis?canavial=<id>`
- `GET /dashboard/evolucao?canavial=<id>`
- `GET /dashboard/resumo?canavial=<id>`
- `GET /alertas?canavial=<id>&status=ABERTO`

### Validação crítica de pertencimento
As rotas do dashboard validam que o `canavial` pertence ao **cliente do token**:
- Em `src/controllers/dashboardController.js`, quando o backend procura:
  - `SELECT ... FROM canavial WHERE id = ? AND fk_cliente = ?`
- Se não encontrar, retorna:
  - **"Canavial não encontrado para o cliente."**

### Por que isso apareceu mesmo com canavial no banco
Foi observado no console que:
- `window.API.fetchCanaviais()` retornou `[]`
- e o `window.Auth.getUser()` indicou `fk_cliente` diferente do canavial que estava sendo usado inicialmente.

Ou seja: o banco tinha canavial, mas **não para o `fk_cliente` do JWT**.

---

## 4) Banco de dados — situação atual e encadeamento necessário
Para o dashboard funcionar “de verdade”, as tabelas precisam estar preenchidas no encadeamento:

**insumo → amostra → colmo → leitura**  
e, para alertas:
**alerta → colmo (→ amostra → canavial)**

### O que foi medido
Depois que o canavial passou a aparecer no select, foram executados `COUNT(*)` e todos deram **0**:
- amostra: 0
- colmo: 0
- leitura: 0
- alerta: 0

Com isso, as consultas do dashboard naturalmente não tinham dados para renderizar KPIs/gráficos/tabela/alertas ao trocar canavial.

---

## 5) O que foi feito para destravar (foco principal)
Foi preenchido no MySQL um **dataset mínimo** para o canavial selecionado, criando:
1) **1 `insumo`** do cliente
2) **2 `amostras`** (uma `Controle` e uma `Tratamento`)
3) **2 `colmos`** vinculados às amostras
4) **leituras** para permitir evolução e cálculo das alturas
5) **pelo menos 1 `alerta`** em status `ABERTO`

### Resultado
- Os inserts começaram a refletir na tela.
- Ao selecionar canavial, os dados passaram a aparecer (e deixou de ficar tudo zerado).

---

## 6) Próximos passos planejados
1) **Aumentar densidade de dados**
   - Inserir mais pontos de `leitura` ao longo do tempo (para a evolução ficar mais “rica”).
2) **Expandir tratamentos**
   - Criar mais amostras/tratamentos além do Controle (para o gráfico e o resumo terem mais linhas).
3) **Mais alertas e fluxo de resolução**
   - Criar alertas em diferentes tipos/status e testar `resolverAlerta`.
4) **Script de geração automática**
   - Criar um script SQL (ou utilitário) para gerar dataset completo por canavial com N leituras, M colmos e K alertas, evitando inserir manualmente.

