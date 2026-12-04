const path = require('node:path');
const env = require('dotenv').config({ path: path.join(__dirname, '.env') });
if (env.error) throw new Error('Arquivo .env indisponível. Copie .env.example para .env e configure o ambiente.');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
    throw new Error('Configure JWT_SECRET no arquivo .env com uma chave privada de no mínimo 32 caracteres.');
}
const express = require('express'), cors = require('cors'), app = express();
app.use(express.json()); app.use(express.urlencoded({ extended: false })); app.use(cors()); app.use(express.static(path.join(__dirname, 'public')));
app.get('/vendor/chart.js', (req, res) => res.sendFile(path.join(path.dirname(require.resolve('chart.js')), 'chart.umd.js')));
app.use('/', require('./src/routes/index')); app.use('/usuarios', require('./src/routes/usuarios')); app.use('/dashboard', require('./src/routes/dashboard')); app.use('/alertas', require('./src/routes/alertas')); app.use('/canaviais', require('./src/routes/canaviais')); app.use('/serviceDesk', require('./src/routes/serviceDesk'));
app.listen(Number(process.env.APP_PORT || 3333), process.env.APP_HOST || 'localhost', () => console.log('Insu+ disponível em http://' + (process.env.APP_HOST || 'localhost') + ':' + (process.env.APP_PORT || 3333)));
