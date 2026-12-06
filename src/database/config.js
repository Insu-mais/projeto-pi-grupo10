var mysql = require("mysql2/promise");

var pool = mysql.createPool({
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    connectionLimit: 10
});

async function executar(sql, parametros = []) {
    var [resultado] = await pool.execute(sql, parametros);
    return resultado;
}

module.exports = { executar, pool };var mysql = require("mysql2/promise");
var pool = mysql.createPool({host:process.env.DB_HOST,database:process.env.DB_DATABASE,user:process.env.DB_USER,password:process.env.DB_PASSWORD,port:Number(process.env.DB_PORT||3306),connectionLimit:10});
async function executar(sql,parametros=[]) {var [resultado]=await pool.execute(sql,parametros);return resultado;}
module.exports={executar,pool};
var mysql = require("mysql2/promise");

var pool = mysql.createPool({
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    connectionLimit: 10
});

async function executar(sql, parametros = []) {
    var [resultado] = await pool.execute(sql, parametros);
    return resultado;
}

module.exports = { executar, pool };
