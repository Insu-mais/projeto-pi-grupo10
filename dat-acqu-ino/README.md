# Data Acquino — histórico fixo, simulação contínua e Arduino físico

## Configuração da simulação

O coletor `main.js` só insere leituras nos canaviais explicitamente selecionados em `SENSOR_CANAVIAL_IDS` e nos seus colmos ativos com `simulado=1` e amostras em andamento. Sem IDs válidos ele não inicia. Não inclua o Talhão Principal - Demo, que permanece histórico.

Consulte os IDs no MySQL: `SELECT id, nome, ativo FROM canavial ORDER BY id;`. No `.env` da raiz, defina `SENSOR_MODO=simulado` e `SENSOR_CANAVIAL_IDS=2` (2 é apenas exemplo; substitua pelo ID verdadeiro). Para vários canaviais, separe os IDs por vírgulas.

Execute `npm start --prefix dat-acqu-ino` em um terminal da raiz. A primeira rodada ocorre após cerca de 60 segundos. Cada rodada posterior ocorre após cerca de 60 segundos, e um dia virtual é avançado por canavial com novas leituras. O coletor simulado não abre a porta serial. Execute o Arduino físico separadamente com `npm run ao-vivo --prefix dat-acqu-ino`.

O cálculo existente em `medidas.js` parte da última altura de cada colmo, soma incremento positivo de 0,6 a 1,8 cm por dia na fase inicial e desacelera perto do teto de 350 cm (ou limite da calibração). Ao atingir o teto continua gravando, mas mantém a altura constante. Históricos acima do teto não são reduzidos. Uma calibração incompatível impede uma nova leitura, em vez de reduzir a altura.

Nenhuma tabela precisa ser recriada. A atualização não altera dados existentes nem configurações do site ou do banco.

## Documentação do modo anterior (híbrido opcional)


O conjunto reservado de cada cliente é o único que usa Arduino (SENSOR_MODO=hibrido). Outros colmos cadastrados pela tela são simulados e crescem mesmo sem Arduino. O modo simulado permite testar também o reservado sem hardware. Colmos físicos antigos (simulado=0) são preservados e não recebem dados inventados. O conjunto reservado é protegido; outros canaviais, insumos, amostras e colmos são cadastrados em Gerenciamento.

Cada rodada acontece após 60 segundos e registra um dia virtual por canavial que tiver leituras novas. A data física permanece em leitura.dtLeitura; sensor_dia guarda a data do cultivo simulado e sensor_relogio guarda o relógio persistente. Não avança durante desligamento. A primeira rodada corresponde ao dia inicial; 2 rodadas equivalem a 1 dia decorrido. O relógio é compartilhado por todos os colmos simulados de um canavial, permitindo comparação em datas comuns. Sem captura válida o conjunto reservado não insere leituras; os outros continuam.

A primeira altura híbrida é baseada na leitura física; depois o Math.random acrescenta entre 0,6 e 1,8 cm por dia simulado na fase de crescimento, com desaceleração próxima ao teto de 350 cm (ou limite do sensor), sem regressão. Simulados começam entre 110 e 130 cm, ou abaixo se a referência física cadastrada for menor. Queda física gera QUEDA_ALTURA sem diminuir a altura demonstrativa. Referência incompatível recusa a leitura. Históricos anteriores acima de 350 cm não são reduzidos.

Taxa ilustrativa de crescimento baseada em estudos de cana (https://doi.org/10.1590/0103-8478cr20190408), não previsão agronômica nem resultado de eficácia dos insumos. A escala acelerada é explicitamente demonstrativa.

Instalação (caminhos a partir da raiz do projeto): para banco novo execute database/insumais_instalacao_do_zero.sql; para banco existente compatível, faça backup e execute database/05_integracao_sensores.sql. Execute npm install e npm install --prefix dat-acqu-ino. Configure SENSOR_CANAVIAL_IDS com os IDs autorizados, SENSOR_MODO=hibrido, SENSOR_PORTA=COM3, SENSOR_ALTURA_CM=400 no .env da raiz (valores de exemplo, calibre de verdade). Em dois terminais execute npm start e npm start --prefix dat-acqu-ino. Para validar: npm test. Se a serial desconectar, reinicie o coletor para reconectar. Não publique .env.

Para captura física sem crescimento simulado, use `npm run ao-vivo --prefix dat-acqu-ino` a partir da raiz e consulte `DEMONSTRACAO-ARDUINO.md`.
