// Executar apenas depois de seed_demo.sql em ambiente de demonstração.
const crypto = require('node:crypto');
const path = require('node:path');
require('dotenv').config({path:path.join(__dirname,'..','.env.dev')});
const {pool} = require('../src/database/config');
(async()=>{
    const senha=crypto.randomBytes(18).toString('base64url')+'!A1';
    const salt=crypto.randomBytes(16).toString('hex');
    const hash='scrypt:'+salt+':'+crypto.scryptSync(senha,salt,64).toString('hex');
    const [r]=await pool.execute("UPDATE usuario SET senhaHash=?, ativo=1 WHERE id=7 AND fk_cliente=7 AND email='admin.dash@example.com' AND senhaHash='DEMO_DESATIVADO'",[hash]);
    if(r.affectedRows!==1)throw Error('Conta de demonstração não encontrada ou já configurada.');
    console.log('Conta demo ativada. E-mail: admin.dash@example.com\nSenha temporária (guarde localmente): '+senha);
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>pool.end());
