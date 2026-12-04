# Banco Insu+ — instalação e coleta manual

Requer MySQL 8.0.16 ou superior (CTEs, funções de janela e CHECK). Não é um script para limpar banco existente.

## 1. Instalar na VM Linux

Na pasta raiz do projeto, execute:

```bash
mysql -u root -p < database/01_instalar.sql
```

Se o root utiliza autenticação pelo sistema operacional, use `sudo mysql < database/01_instalar.sql`.
O arquivo único cria as 10 tabelas e as 10 views. Não apaga registros. Em bancos antigos, `IF NOT EXISTS` não migra colunas divergentes: confira o schema e faça backup antes de instalar.

## 2. Inserir os dados

1. Cadastre o cliente e usuário pelo site (a senha é protegida por scrypt).
2. Cadastre canavial, insumos, amostras e colmos pela tela Gerenciamento ou edite `02_estrutura_manual.sql` e descomente o bloco de INSERTs. Não execute esse bloco mais de uma vez para o mesmo experimento.
3. Use `03_leituras_manuais.sql` para inserir uma leitura por colmo, ajustando ID, altura e data/hora. O arquivo vem com INSERT comentado para evitar dados acidentais. No terminal MySQL, use `SOURCE database/03_leituras_manuais.sql` depois de editar o arquivo.
4. Registre todos os colmos ativos do mesmo ciclo em pelo menos dois dias comuns. Para uma meta real, registre uma primeira medição, defina a meta no site e insira novas medições posteriormente. Para mostrar ritmo da meta, precisam ter passado pelo menos 24 h desde o início da meta. Não altere datas reais para simular esse tempo.
5. Para a visão geral, a última leitura de todos os colmos deve estar dentro de `SILENCIO_MIN` (padrão 60 minutos). Para coleta diária, pode configurar `SILENCIO_MIN=1440` no arquivo `.env` ou `.env.dev` usado pelo Node e reiniciar; se precisar de tolerância superior a 24h, ajuste explicitamente conforme o protocolo. A comparação histórica continua usando datas comuns.
6. `04_consultas.sql` contém SELECTs de validação. Ajuste IDs e o intervalo de atualidade, se alterado.

Use `simulado=1` para dados de demonstração e `simulado=0` para dados realmente medidos, mesmo que digitados manualmente. Controle e tratamentos devem ter mesma origem e data de início de ciclo. A aplicação não cria leituras ou alertas persistidos a partir destes INSERTs; avisos calculados continuam disponíveis.

Os arquivos duplicados de criação, migração e views, o seed automático e os scripts destrutivos de reset foram retirados da pasta final. A estrutura e fórmulas das views foram mantidas.
