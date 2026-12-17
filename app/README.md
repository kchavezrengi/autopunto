# AutoPunto — Inventario de Autos

Aplicación web para el control de inventario de vehículos de una concesionaria (una sola sede).
Implementa los requerimientos `RF-01..04`, `RNF-01..04`, `RN-01..05` y las Historias de Usuario v1.2.

**Tecnología:** HTML + JavaScript (sin frameworks), Node.js (Express 5) y SQLite (`node:sqlite`, integrado en Node ≥ 22.13).

## Ejecutar

```powershell
cd app
npm install
npm start
```

Abrir <http://localhost:3000>. La base de datos se crea en `app/data/autopunto.db` con los usuarios semilla.

Variables opcionales: `PORT` (por defecto 3000), `DB_PATH`, `SESSION_SECRET`.

## Usuarios semilla (solo pruebas)

| Usuario | Contraseña |
| :--- | :--- |
| `admin` | `Admin123!` |
| `encargado` | `Inventario2026!` |

Se guardan con hash bcrypt (`src/db.js`). La aplicación no crea usuarios.
Para reiniciar los datos, detén el servidor y borra la carpeta `app/data/`.

## Pruebas automatizadas

```powershell
npm test
```

Hay 15 pruebas de API (`test/api.test.js`) que usan una base en memoria y cubren HU-01, HU-02 y HU-03: bloqueo y desbloqueo, límites, duplicados, doble envío, vehículos vendidos y vehículos inexistentes.

## Estructura

```
app/
├─ server.js               Punto de entrada
├─ src/app.js              Rutas, API y reglas de negocio
├─ src/db.js               Esquema SQLite y usuarios semilla
├─ views/                  login.html, inventario.html, vehiculo.html (protegidas en servidor)
├─ public/js/validacion.js Validaciones compartidas navegador/servidor
├─ public/js/*.js          Lógica de cada pantalla
├─ public/css/estilos.css  Estilos responsivos (computadora y celular)
└─ test/api.test.js        Pruebas de la API
```

## API

Todas las rutas `/api/vehiculos*` requieren sesión (si no hay sesión responden `401`).

| Método | Ruta | Respuestas |
| :--- | :--- | :--- |
| POST | `/api/login` | 200 · 400 campos requeridos · 401 credenciales · 423 bloqueado |
| POST | `/api/logout` | 200 |
| GET | `/api/me` | 200 · 401 |
| GET | `/api/vehiculos` | 200 (del más reciente al más antiguo) |
| GET | `/api/vehiculos/:id` | 200 · 404 "El vehículo ya no existe" |
| POST | `/api/vehiculos` | 201 · 400 validación · 409 placa duplicada |
| PUT | `/api/vehiculos/:id` | 200 · 400 · 404 · 409 |
| DELETE | `/api/vehiculos/:id` | 200 · 404 · 409 vehículo vendido |

## Reglas implementadas

- **Sesión:** dura 30 minutos de inactividad. Las páginas protegidas se envían con `Cache-Control: no-store`, así el botón "atrás" no muestra el inventario después de cerrar sesión. La cookie es `httpOnly` y `SameSite=Strict`.
- **Bloqueo:** se activa tras 3 fallos consecutivos de un usuario existente y dura 5 minutos. Intentar durante el bloqueo no lo extiende. Un login exitoso o el fin del bloqueo reinician el contador.
- **Placa:** se recorta y se pasa a mayúsculas, con exactamente 6 caracteres alfanuméricos. Es única gracias a un índice `UNIQUE ... COLLATE NOCASE`.
- **Límites de los datos:**
  - Año: entero entre 1990 y el año actual + 1.
  - Kilometraje: entero entre 0 y 9 999 999.
  - Precio: mayor que 0, con 2 decimales como máximo y hasta 9 999 999.99.
  - Marca, modelo y color: hasta 30 caracteres. Se muestran como texto, sin interpretar HTML.
- **Vehículo `Vendido`:** se pueden corregir sus datos, pero no puede volver a `Disponible` ni `Reservado`, y no se puede eliminar.
- **Eliminación:** pide confirmación y es definitiva.
- **Ediciones simultáneas:** prevalece el último guardado.
