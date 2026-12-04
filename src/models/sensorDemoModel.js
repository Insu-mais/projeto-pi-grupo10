// Cria um conjunto reservado na mesma transação do cadastro.
async function provisionar(conexao, idCliente) {
    const [clientes] = await conexao.execute('SELECT id FROM cliente WHERE id = ? FOR UPDATE', [idCliente]);
    if (!clientes.length) throw new Error('Cliente não encontrado.');
    const [existentes] = await conexao.execute('SELECT fk_colmo FROM sensor_demo WHERE fk_cliente = ?', [idCliente]);
    if (existentes.length) return existentes[0].fk_colmo;
    const [canavial] = await conexao.execute('INSERT INTO canavial (fk_cliente, nome, metaAltura) VALUES (?, ?, ?)', [idCliente, 'Canavial de demonstração', 350]);
    const [insumo] = await conexao.execute('INSERT INTO insumo (fk_cliente, nome, tipo, descricao) VALUES (?, ?, ?, ?)', [idCliente, 'Insumo padrão - sensor', 'DEMONSTRACAO', 'Coleta automática Data Acquino.']);
    const [amostra] = await conexao.execute('INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit) VALUES (?, ?, ?, CURRENT_DATE)', [canavial.insertId, insumo.insertId, 'Amostra do sensor']);
    const [colmo] = await conexao.execute('INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, simulado) VALUES (?, ?, ?, 1)', [amostra.insertId, 'SENSOR-DEMO-01', 400]);
    await conexao.execute('INSERT INTO sensor_demo (fk_cliente, fk_colmo) VALUES (?, ?)', [idCliente, colmo.insertId]);
    return colmo.insertId;
}
module.exports = { provisionar };
