# Banco Insu+

Instalação nova: `mysql -u root -p < database/01_instalar.sql`. Banco existente: faça backup e execute `mysql -u root -p < database/05_integracao_sensores.sql` após conferir as tabelas anteriores. As 14 tabelas e 11 views preservam registros antigos. Use o script 04 para consultas de validação. O script 02 é opcional; prefira Gerenciamento. O script 03 é modelo de leitura manual para colmos físicos antigos. A Data Acquino alimenta as novas demonstrações automaticamente.
