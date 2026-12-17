'use strict';

const path = require('node:path');
const { crearApp } = require('./src/app');

const PUERTO = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'autopunto.db');

const app = crearApp({ dbPath: DB_PATH, secreto: process.env.SESSION_SECRET });

app.listen(PUERTO, () => {
  console.log(`AutoPunto escuchando en http://localhost:${PUERTO}`);
});
