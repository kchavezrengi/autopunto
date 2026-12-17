'use strict';

// Pruebas de la API con node:test. Ejecutar: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { crearApp } = require('../src/app');
const { USUARIOS_SEMILLA } = require('../src/db');

const [ADMIN, ENCARGADO] = USUARIOS_SEMILLA;
let reloj = Date.now();
let servidor;
let base;

before(async () => {
  const app = crearApp({ dbPath: ':memory:', ahora: () => reloj, secreto: 'pruebas' });
  await new Promise((ok) => { servidor = app.listen(0, ok); });
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => servidor.close());

function cliente() {
  let cookie = '';
  return async function pedir(metodo, ruta, cuerpo) {
    const headers = { Accept: 'application/json' };
    if (cookie) headers.Cookie = cookie;
    if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(base + ruta, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      redirect: 'manual',
    });
    const setCookie = r.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    let data = null;
    if ((r.headers.get('content-type') || '').includes('json')) data = await r.json();
    return { status: r.status, data, headers: r.headers };
  };
}

async function sesion(u = ADMIN) {
  const pedir = cliente();
  const r = await pedir('POST', '/api/login', { usuario: u.usuario, password: u.password });
  assert.equal(r.status, 200);
  return pedir;
}

const auto = (extra = {}) => ({
  placa: 'ABC123', marca: 'Toyota', modelo: 'Corolla', anio: '2020',
  color: 'Blanco', kilometraje: '15000', precio: '45000.50', ...extra,
});

// ---------------- HU-01 ----------------
test('HU-01: campos vacíos o con espacios -> Campo requerido', async () => {
  const r = await cliente()('POST', '/api/login', { usuario: '   ', password: '' });
  assert.equal(r.status, 400);
  assert.deepEqual(r.data.errores, { usuario: 'Campo requerido', password: 'Campo requerido' });
});

test('HU-01: mensaje genérico para contraseña incorrecta y usuario inexistente', async () => {
  const pedir = cliente();
  const a = await pedir('POST', '/api/login', { usuario: 'noexiste', password: 'x' });
  const b = await pedir('POST', '/api/login', { usuario: ENCARGADO.usuario, password: 'mala' });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.equal(a.data.message, 'Usuario o contraseña incorrectos');
  assert.equal(b.data.message, a.data.message);
  // Login exitoso reinicia el contador.
  const ok = await pedir('POST', '/api/login', ENCARGADO);
  assert.equal(ok.status, 200);
  assert.equal(ok.data.usuario, ENCARGADO.usuario);
});

test('HU-01: bloqueo tras 3 fallos, no se extiende y se libera a los 5 minutos', async () => {
  const pedir = cliente();
  const malo = { usuario: ADMIN.usuario, password: 'incorrecta' };
  assert.equal((await pedir('POST', '/api/login', malo)).status, 401);
  assert.equal((await pedir('POST', '/api/login', malo)).status, 401);
  const tercero = await pedir('POST', '/api/login', malo);
  assert.equal(tercero.status, 423);
  assert.match(tercero.data.message, /bloqueado/i);

  // Durante el bloqueo, incluso la contraseña correcta se rechaza y el bloqueo no se extiende.
  reloj += 4 * 60 * 1000;
  const durante = await pedir('POST', '/api/login', ADMIN);
  assert.equal(durante.status, 423);
  assert.match(durante.data.message, /1 minuto\./);

  reloj += 60 * 1000 + 1;
  const despues = await pedir('POST', '/api/login', ADMIN);
  assert.equal(despues.status, 200);
});

test('HU-01: sin sesión las pantallas redirigen y la API responde 401', async () => {
  const pedir = cliente();
  for (const ruta of ['/inventario', '/vehiculos/nuevo', '/vehiculos/1/editar']) {
    const r = await pedir('GET', ruta);
    assert.equal(r.status, 302, ruta);
    assert.equal(r.headers.get('location'), '/login');
  }
  assert.equal((await pedir('GET', '/api/vehiculos')).status, 401);
  assert.equal((await pedir('GET', '/api/me')).status, 401);
});

test('HU-01: cerrar sesión invalida la sesión y las páginas no se cachean', async () => {
  const pedir = await sesion();
  const pagina = await pedir('GET', '/inventario');
  assert.equal(pagina.status, 200);
  assert.match(pagina.headers.get('cache-control'), /no-store/);
  assert.equal((await pedir('POST', '/api/logout')).status, 200);
  assert.equal((await pedir('GET', '/api/me')).status, 401);
  assert.equal((await pedir('GET', '/inventario')).status, 302);
});

// ---------------- HU-02 ----------------
test('HU-02: registro exitoso normaliza placa y estado por defecto Disponible', async () => {
  const pedir = await sesion();
  const r = await pedir('POST', '/api/vehiculos', auto({ placa: '  rgb001 ' }));
  assert.equal(r.status, 201);
  assert.equal(r.data.message, 'Vehículo registrado correctamente');
  assert.equal(r.data.vehiculo.placa, 'RGB001');
  assert.equal(r.data.vehiculo.estado, 'Disponible');
  assert.equal(r.data.vehiculo.precio, 45000.5);
});

test('HU-02: placa duplicada sin distinguir mayúsculas -> 409', async () => {
  const pedir = await sesion();
  assert.equal((await pedir('POST', '/api/vehiculos', auto({ placa: 'DUP001' }))).status, 201);
  const r = await pedir('POST', '/api/vehiculos', auto({ placa: 'dup001' }));
  assert.equal(r.status, 409);
  assert.match(r.data.errores.placa, /Ya existe/);
});

test('HU-02: doble envío simultáneo no duplica', async () => {
  const pedir = await sesion();
  const [a, b] = await Promise.all([
    pedir('POST', '/api/vehiculos', auto({ placa: 'DBL001' })),
    pedir('POST', '/api/vehiculos', auto({ placa: 'DBL001' })),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
});

test('HU-02: todos los campos faltantes se señalan a la vez', async () => {
  const pedir = await sesion();
  const r = await pedir('POST', '/api/vehiculos', { placa: ' ', marca: '', modelo: '  ' });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.data.errores).sort(),
    ['anio', 'color', 'kilometraje', 'marca', 'modelo', 'placa', 'precio'].sort());
});

test('HU-02: valores límite', async () => {
  const pedir = await sesion();
  const anioMax = new Date().getFullYear() + 1;
  const invalidos = [
    ['placa', 'AB12'], ['placa', 'AB-123'], ['placa', 'ABC1234'],
    ['anio', '1989'], ['anio', String(anioMax + 1)], ['anio', '2020.5'],
    ['kilometraje', '-1'], ['kilometraje', '10000000'], ['kilometraje', '1.5'],
    ['precio', '0'], ['precio', '1.234'], ['precio', '10000000'], ['precio', 'abc'],
    ['marca', 'x'.repeat(31)], ['estado', 'Perdido'],
  ];
  for (const [campo, valor] of invalidos) {
    const r = await pedir('POST', '/api/vehiculos', auto({ placa: 'LIM999', [campo]: valor }));
    assert.equal(r.status, 400, `${campo}=${valor}`);
    assert.ok(r.data.errores[campo], `${campo}=${valor}`);
  }
  const validos = [
    auto({ placa: 'LIM001', anio: '1990', kilometraje: '0', precio: '0.01' }),
    auto({ placa: 'LIM002', anio: String(anioMax), kilometraje: '9999999', precio: '9999999.99', marca: 'x'.repeat(30) }),
  ];
  for (const v of validos) assert.equal((await pedir('POST', '/api/vehiculos', v)).status, 201, v.placa);
});

test('HU-02: listado del más reciente al más antiguo', async () => {
  const pedir = await sesion();
  await pedir('POST', '/api/vehiculos', auto({ placa: 'ORD001' }));
  await pedir('POST', '/api/vehiculos', auto({ placa: 'ORD002' }));
  const r = await pedir('GET', '/api/vehiculos');
  const placas = r.data.vehiculos.map((v) => v.placa);
  assert.ok(placas.indexOf('ORD002') < placas.indexOf('ORD001'));
});

// ---------------- HU-03 ----------------
test('HU-03: editar conservando su placa es válido; usar la de otro se rechaza', async () => {
  const pedir = await sesion();
  const a = (await pedir('POST', '/api/vehiculos', auto({ placa: 'EDT001' }))).data.vehiculo;
  await pedir('POST', '/api/vehiculos', auto({ placa: 'EDT002' }));

  const ok = await pedir('PUT', `/api/vehiculos/${a.id}`, auto({ placa: 'edt001', color: 'Rojo', estado: 'Reservado' }));
  assert.equal(ok.status, 200);
  assert.equal(ok.data.message, 'Vehículo actualizado correctamente');
  assert.equal(ok.data.vehiculo.color, 'Rojo');
  assert.equal(ok.data.vehiculo.estado, 'Reservado');

  const dup = await pedir('PUT', `/api/vehiculos/${a.id}`, auto({ placa: 'EDT002', estado: 'Reservado' }));
  assert.equal(dup.status, 409);
});

test('HU-03: un vehículo Vendido corrige datos pero no cambia de estado ni se elimina', async () => {
  const pedir = await sesion();
  const v = (await pedir('POST', '/api/vehiculos', auto({ placa: 'VEN001', estado: 'Vendido' }))).data.vehiculo;

  const corregir = await pedir('PUT', `/api/vehiculos/${v.id}`, auto({ placa: 'VEN001', color: 'Negro', estado: 'Vendido' }));
  assert.equal(corregir.status, 200);

  const volver = await pedir('PUT', `/api/vehiculos/${v.id}`, auto({ placa: 'VEN001', estado: 'Disponible' }));
  assert.equal(volver.status, 400);
  assert.match(volver.data.errores.estado, /vendido/i);

  const borrar = await pedir('DELETE', `/api/vehiculos/${v.id}`);
  assert.equal(borrar.status, 409);
  assert.equal(borrar.data.message, 'No se puede eliminar un vehículo vendido');
});

test('HU-03: eliminar es definitivo y un vehículo inexistente da mensaje claro', async () => {
  const pedir = await sesion();
  const v = (await pedir('POST', '/api/vehiculos', auto({ placa: 'DEL001' }))).data.vehiculo;
  assert.equal((await pedir('DELETE', `/api/vehiculos/${v.id}`)).status, 200);

  for (const [metodo, ruta, cuerpo] of [
    ['GET', `/api/vehiculos/${v.id}`],
    ['PUT', `/api/vehiculos/${v.id}`, auto({ placa: 'DEL001' })],
    ['DELETE', `/api/vehiculos/${v.id}`],
    ['GET', '/api/vehiculos/abc'],
    ['GET', '/api/vehiculos/-1'],
  ]) {
    const r = await pedir(metodo, ruta, cuerpo);
    assert.equal(r.status, 404, `${metodo} ${ruta}`);
    assert.equal(r.data.message, 'El vehículo ya no existe');
  }
});

test('Errores: JSON mal formado no expone detalles internos', async () => {
  const r = await fetch(`${base}/api/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{malo',
  });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { message: 'Solicitud inválida' });
});
