'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { abrirBaseDatos } = require('./db');
const { validarVehiculo, validarLogin, MENSAJES: MSG_VALIDACION } = require('../public/js/validacion');

const MAX_INTENTOS = 3; // RN-03
const BLOQUEO_MS = 5 * 60 * 1000; // RN-03: 5 minutos
const SESION_MS = 30 * 60 * 1000; // HU-01: expira tras 30 min de inactividad
const NOMBRE_COOKIE = 'autopunto.sid';

const MENSAJES = {
  credenciales: 'Usuario o contraseña incorrectos',
  requeridos: 'Complete los campos requeridos',
  sinSesion: 'Sesión no iniciada o expirada',
  revisar: 'Revise los campos marcados',
  registrado: 'Vehículo registrado correctamente',
  actualizado: 'Vehículo actualizado correctamente',
  eliminado: 'Vehículo eliminado correctamente',
  noExiste: 'El vehículo ya no existe',
  vendidoNoEliminar: 'No se puede eliminar un vehículo vendido',
  vendidoEstado: MSG_VALIDACION.vendido,
  inesperado: 'Ocurrió un error inesperado. Intente nuevamente.',
  solicitudInvalida: 'Solicitud inválida',
  noEncontrado: 'Recurso no encontrado',
};

const mensajeBloqueo = (msRestantes) => {
  const minutos = Math.max(1, Math.ceil(msRestantes / 60000));
  return `Usuario bloqueado temporalmente por 3 intentos fallidos. Intente nuevamente en ${minutos} minuto${minutos === 1 ? '' : 's'}.`;
};
const mensajePlacaDuplicada = (placa) => `Ya existe un vehículo con la placa ${placa}`;

// Hash ficticio: iguala el tiempo de respuesta cuando el usuario no existe (RNF-04).
const HASH_FICTICIO = bcrypt.hashSync('autopunto-usuario-inexistente', 10);

const esErrorUnico = (err) => /UNIQUE constraint failed/i.test(String(err && err.message));

function crearApp({ dbPath = ':memory:', ahora = () => Date.now(), secreto } = {}) {
  const db = abrirBaseDatos(dbPath);

  const sql = {
    usuarioPorNombre: db.prepare('SELECT * FROM usuario WHERE usuario = ?'),
    actualizarIntentos: db.prepare('UPDATE usuario SET intentos_fallidos = ?, bloqueado_hasta = ? WHERE id = ?'),
    listar: db.prepare(
      'SELECT id, placa, marca, modelo, anio, color, kilometraje, precio, estado FROM vehiculo ORDER BY id DESC'
    ),
    porId: db.prepare(
      'SELECT id, placa, marca, modelo, anio, color, kilometraje, precio, estado FROM vehiculo WHERE id = ?'
    ),
    placaEnUso: db.prepare('SELECT id FROM vehiculo WHERE placa = ? COLLATE NOCASE AND id <> ?'),
    insertar: db.prepare(
      `INSERT INTO vehiculo (placa, marca, modelo, anio, color, kilometraje, precio, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ),
    // Un vehículo Vendido solo puede guardarse manteniendo el estado Vendido (HU-03.2).
    actualizar: db.prepare(
      `UPDATE vehiculo
          SET placa = ?, marca = ?, modelo = ?, anio = ?, color = ?, kilometraje = ?, precio = ?, estado = ?
        WHERE id = ? AND (estado <> 'Vendido' OR ? = 'Vendido')`
    ),
    // RN-04: un vehículo Vendido no se elimina.
    eliminar: db.prepare("DELETE FROM vehiculo WHERE id = ? AND estado <> 'Vendido'"),
  };

  const app = express();
  app.disable('x-powered-by');

  // Cabeceras de seguridad básicas.
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'same-origin');
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"
    );
    next();
  });

  app.use(express.json({ limit: '10kb' }));
  app.use(
    session({
      name: NOMBRE_COOKIE,
      secret: secreto || crypto.randomBytes(32).toString('hex'),
      resave: false,
      saveUninitialized: false,
      rolling: true, // cada petición renueva los 30 minutos
      cookie: { httpOnly: true, sameSite: 'strict', maxAge: SESION_MS },
    })
  );

  const sinCache = (res) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
  };

  // ---------- Páginas ----------
  const carpetaVistas = path.join(__dirname, '..', 'views');
  const pagina = (archivo) => (req, res) => res.sendFile(path.join(carpetaVistas, archivo));

  const requierePagina = (req, res, next) => {
    sinCache(res);
    if (!req.session.usuario) return res.redirect('/login'); // RNF-02
    next();
  };

  app.get('/', (req, res) => {
    sinCache(res);
    res.redirect(req.session.usuario ? '/inventario' : '/login');
  });
  app.get('/login', (req, res, next) => {
    sinCache(res);
    if (req.session.usuario) return res.redirect('/inventario');
    next();
  }, pagina('login.html'));
  app.get('/inventario', requierePagina, pagina('inventario.html'));
  app.get('/vehiculos/nuevo', requierePagina, pagina('vehiculo.html'));
  app.get('/vehiculos/:id/editar', requierePagina, pagina('vehiculo.html'));

  app.use(express.static(path.join(__dirname, '..', 'public'), { index: false }));

  // ---------- API ----------
  const api = express.Router();
  api.use((req, res, next) => {
    sinCache(res);
    next();
  });

  const requiereSesion = (req, res, next) => {
    if (!req.session.usuario) return res.status(401).json({ message: MENSAJES.sinSesion });
    next();
  };

  // HU-01: inicio de sesión con bloqueo tras 3 intentos fallidos consecutivos.
  api.post('/login', (req, res, next) => {
    const cuerpo = req.body || {};
    const usuario = typeof cuerpo.usuario === 'string' ? cuerpo.usuario.trim() : '';
    const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';

    const errores = validarLogin(usuario, password);
    if (errores) return res.status(400).json({ message: MENSAJES.requeridos, errores });

    const fila = sql.usuarioPorNombre.get(usuario);
    if (!fila) {
      bcrypt.compareSync(password, HASH_FICTICIO);
      return res.status(401).json({ message: MENSAJES.credenciales });
    }

    const t = ahora();
    if (fila.bloqueado_hasta && fila.bloqueado_hasta > t) {
      // Intentar durante el bloqueo no lo extiende.
      return res.status(423).json({ message: mensajeBloqueo(fila.bloqueado_hasta - t) });
    }

    // El fin del bloqueo reinicia el contador.
    let intentos = fila.bloqueado_hasta ? 0 : fila.intentos_fallidos;

    if (!bcrypt.compareSync(password, fila.password_hash)) {
      intentos += 1;
      if (intentos >= MAX_INTENTOS) {
        sql.actualizarIntentos.run(intentos, t + BLOQUEO_MS, fila.id);
        return res.status(423).json({ message: mensajeBloqueo(BLOQUEO_MS) });
      }
      sql.actualizarIntentos.run(intentos, null, fila.id);
      return res.status(401).json({ message: MENSAJES.credenciales });
    }

    // Login exitoso: reinicia el contador y regenera la sesión.
    sql.actualizarIntentos.run(0, null, fila.id);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.usuario = { id: fila.id, usuario: fila.usuario };
      req.session.save((err2) => {
        if (err2) return next(err2);
        res.json({ usuario: fila.usuario });
      });
    });
  });

  api.post('/logout', (req, res, next) => {
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie(NOMBRE_COOKIE, { httpOnly: true, sameSite: 'strict' });
      res.json({ message: 'Sesión cerrada' });
    });
  });

  api.get('/me', requiereSesion, (req, res) => {
    res.json({ usuario: req.session.usuario.usuario });
  });

  // ---------- Vehículos ----------
  const aVehiculo = (fila) => ({ ...fila, precio: Math.round(fila.precio * 100) / 100 });

  const leerId = (req) => {
    const s = req.params.id;
    return /^[1-9]\d{0,14}$/.test(s) ? Number(s) : null;
  };

  api.use('/vehiculos', requiereSesion);

  api.get('/vehiculos', (req, res) => {
    res.json({ vehiculos: sql.listar.all().map(aVehiculo) });
  });

  api.get('/vehiculos/:id', (req, res) => {
    const id = leerId(req);
    const fila = id && sql.porId.get(id);
    if (!fila) return res.status(404).json({ message: MENSAJES.noExiste });
    res.json({ vehiculo: aVehiculo(fila) });
  });

  const respuestaPlacaDuplicada = (res, placa) =>
    res.status(409).json({
      message: mensajePlacaDuplicada(placa),
      errores: { placa: mensajePlacaDuplicada(placa) },
    });

  // HU-02: registro.
  api.post('/vehiculos', (req, res) => {
    const { valido, errores, valores: v } = validarVehiculo(req.body, { estadoPorDefecto: 'Disponible' });
    if (!valido) return res.status(400).json({ message: MENSAJES.revisar, errores });

    if (sql.placaEnUso.get(v.placa, 0)) return respuestaPlacaDuplicada(res, v.placa);

    try {
      const r = sql.insertar.run(v.placa, v.marca, v.modelo, v.anio, v.color, v.kilometraje, v.precio, v.estado);
      const vehiculo = aVehiculo(sql.porId.get(r.lastInsertRowid));
      return res.status(201).json({ message: MENSAJES.registrado, vehiculo });
    } catch (err) {
      // Protección final contra carreras (doble clic): índice único en BD.
      if (esErrorUnico(err)) return respuestaPlacaDuplicada(res, v.placa);
      throw err;
    }
  });

  // HU-03: modificación.
  api.put('/vehiculos/:id', (req, res) => {
    const id = leerId(req);
    const actual = id && sql.porId.get(id);
    if (!actual) return res.status(404).json({ message: MENSAJES.noExiste });

    const { valido, errores, valores: v } = validarVehiculo(req.body);
    if (actual.estado === 'Vendido' && v.estado && v.estado !== 'Vendido' && !errores.estado) {
      errores.estado = MENSAJES.vendidoEstado;
    }
    if (!valido || Object.keys(errores).length) {
      return res.status(400).json({ message: MENSAJES.revisar, errores });
    }

    if (sql.placaEnUso.get(v.placa, id)) return respuestaPlacaDuplicada(res, v.placa);

    let r;
    try {
      r = sql.actualizar.run(v.placa, v.marca, v.modelo, v.anio, v.color, v.kilometraje, v.precio, v.estado, id, v.estado);
    } catch (err) {
      if (esErrorUnico(err)) return respuestaPlacaDuplicada(res, v.placa);
      throw err;
    }

    if (r.changes === 0) {
      // Eliminado o vendido en otra sesión mientras se editaba.
      const ahoraFila = sql.porId.get(id);
      if (!ahoraFila) return res.status(404).json({ message: MENSAJES.noExiste });
      return res.status(400).json({ message: MENSAJES.revisar, errores: { estado: MENSAJES.vendidoEstado } });
    }

    res.json({ message: MENSAJES.actualizado, vehiculo: aVehiculo(sql.porId.get(id)) });
  });

  // HU-03: eliminación (la confirmación se pide en la interfaz).
  api.delete('/vehiculos/:id', (req, res) => {
    const id = leerId(req);
    if (!id) return res.status(404).json({ message: MENSAJES.noExiste });

    const r = sql.eliminar.run(id);
    if (r.changes === 1) return res.json({ message: MENSAJES.eliminado });

    const fila = sql.porId.get(id);
    if (!fila) return res.status(404).json({ message: MENSAJES.noExiste });
    return res.status(409).json({ message: MENSAJES.vendidoNoEliminar });
  });

  api.use((req, res) => res.status(404).json({ message: MENSAJES.noEncontrado }));

  app.use('/api', api);

  // Página no encontrada.
  app.use((req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('Página no encontrada');
  });

  // Errores: nunca exponer detalles internos (RNF-04).
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    const message = status === 400 || status === 413 ? MENSAJES.solicitudInvalida : MENSAJES.inesperado;
    res.status(status >= 400 && status < 600 ? status : 500).json({ message });
  });

  app.locals.db = db;
  return app;
}

module.exports = { crearApp, MENSAJES };
