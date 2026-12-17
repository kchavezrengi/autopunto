'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

// Usuarios semilla (la aplicación no crea usuarios). Solo para entorno de pruebas.
const USUARIOS_SEMILLA = [
  { usuario: 'admin', password: 'Admin123!' },
  { usuario: 'encargado', password: 'Inventario2026!' },
];

function abrirBaseDatos(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS usuario (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario           TEXT    NOT NULL UNIQUE,
      password_hash     TEXT    NOT NULL,
      intentos_fallidos INTEGER NOT NULL DEFAULT 0,
      bloqueado_hasta   INTEGER
    );

    CREATE TABLE IF NOT EXISTS vehiculo (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      placa       TEXT    NOT NULL,
      marca       TEXT    NOT NULL,
      modelo      TEXT    NOT NULL,
      anio        INTEGER NOT NULL,
      color       TEXT    NOT NULL,
      kilometraje INTEGER NOT NULL CHECK (kilometraje >= 0),
      precio      REAL    NOT NULL CHECK (precio > 0),
      estado      TEXT    NOT NULL DEFAULT 'Disponible'
                  CHECK (estado IN ('Disponible', 'Reservado', 'Vendido'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS ux_vehiculo_placa ON vehiculo (placa COLLATE NOCASE);
  `);

  const { total } = db.prepare('SELECT COUNT(*) AS total FROM usuario').get();
  if (total === 0) {
    const insertar = db.prepare('INSERT INTO usuario (usuario, password_hash) VALUES (?, ?)');
    for (const u of USUARIOS_SEMILLA) {
      insertar.run(u.usuario, bcrypt.hashSync(u.password, 10));
    }
  }

  return db;
}

module.exports = { abrirBaseDatos, USUARIOS_SEMILLA };
