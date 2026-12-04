# Banco Insu+

- `insumais_instalacao_do_zero.sql`: instalação completa para um banco inexistente, incluindo dados demonstrativos. Não executar em um banco que já funciona.
- `05_integracao_sensores.sql`: recuperação não destrutiva das tabelas de integração e views, para bancos com estrutura de metas compatível. Faça backup antes.
- `04_consultas.sql`: consultas de validação; ajuste os IDs para o ambiente.
- `03_leituras_manuais.sql`: modelo opcional de inserção manual para colmos físicos que não usam o coletor.

Não é necessário executar SQL para utilizar a versão limpa do projeto se o banco já está configurado.
