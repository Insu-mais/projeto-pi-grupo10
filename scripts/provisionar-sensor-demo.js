require('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});
const {pool}=require('../src/database/config');
const {provisionar}=require('../src/models/sensorDemoModel');
(async()=>{
    const id=Number(process.argv[2]);
    if(!Number.isSafeInteger(id)||id<=0)throw new Error('Uso: node scripts/provisionar-sensor-demo.js ID_CLIENTE');
    const conn=await pool.getConnection();
    try{await conn.beginTransaction();const colmo=await provisionar(conn,id);await conn.commit();console.log('Colmo padrão:',colmo);}
    catch(err){await conn.rollback();throw err;}finally{conn.release();}
})().catch(err=>{console.error(err.message);process.exitCode=1;}).finally(()=>pool.end());
