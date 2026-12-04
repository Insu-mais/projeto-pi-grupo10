# Apresentação Insu+ — Arduino físico e canaviais simulados

Não execute DROP DATABASE. A versão utiliza as tabelas já instaladas.

1. Preserve as configurações do seu `.env` (MySQL, JWT, Jira). Acrescente ou edite:

```
SENSOR_CLIENTE_EMAIL=admin@insuplus.test
SENSOR_ALTURA_CM=40
SENSOR_PORTA=/dev/cu.usbmodemXXXX
SENSOR_CAMPO_SERIAL=0
```

O e-mail identifica o cliente que receberá as medições. Use o e-mail de uma conta ativa da sua empresa; não é necessário informar a senha aqui. A altura de 40 cm é somente exemplo: meça a distância vertical do sensor até o solo em cm. Troque a porta pelo caminho real (`ls /dev/cu.*` no macOS). O Arduino deve enviar uma linha terminada por quebra de linha, a 9600 baud. A API original usa campos separados por `;`; configure `SENSOR_CAMPO_SERIAL=0` se o primeiro campo for distância em centímetros, ou `1` se o segundo for distância. Não use uma saída digital binária ou valor analógico bruto como centímetros. Para um sketch que envia somente a distância em centímetros, mantenha `0`.

2. Instale: `npm install` e `npm install --prefix dat-acqu-ino`.
3. Terminal 1: `npm start`.
4. Terminal 2: `npm run ao-vivo --prefix dat-acqu-ino`.
5. Abra a visão geral com a mesma empresa. Recarregue a página se já estava aberta; o seletor inclui Arduino — tempo real. Ao iniciar o coletor, a estrutura física é cadastrada automaticamente uma única vez por empresa, utilizando um colmo não simulado. O painel consulta o MySQL a cada dois segundos. O coletor limita as gravações a uma a cada dois segundos. Sem leituras válidas, o painel permanece aguardando ou sinaliza ausência de dados recentes. Feche o Monitor Serial da IDE antes de abrir o coletor.
6. Para animar os canaviais fictícios, em uma base de testes, abra o terminal 3: `SENSOR_MODO=simulado npm start --prefix dat-acqu-ino`. O coletor legado escreve nos colmos simulados ativos da base e avança o relógio de demonstração em dias virtuais a cada rodada de um minuto. Ele não utiliza a serial nesse modo, nem altera o colmo ao vivo. As contas e canaviais fictícios do SQL existente continuam disponíveis. Não use este coletor de simulação em banco de produção.

Fluxo real: Arduino → serial → Data Acquino adaptada → MySQL (`leitura`) → Express (rota autenticada) → Visão geral / Chart.js. O painel usa a altura calculada por referência menos distância, não a altura aleatória. Variações em segundos são variações de medição, não crescimento biológico instantâneo.

A versão original do ZIP `dat-acqu-ino-main` foi utilizada como referência de protocolo serial; seu INSERT em `medida` estava desativado e não correspondia ao banco Insu+. O coletor novo usa a tabela `leitura` e preserva o coletor anterior para simulação. Não execute o original e o novo simultaneamente na mesma porta.

Se a calibração mudar, o coletor recusa continuar sobre o mesmo histórico; para uma nova bancada, use uma conta de teste de outra empresa ou trate os registros históricos antes de recalibrar. A coleta física foi verificada por testes unitários, não em hardware real.
