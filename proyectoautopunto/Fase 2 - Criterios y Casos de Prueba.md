# Fase 2 — Criterios de Aceptación (Gherkin) y Casos de Prueba · AutoPunto

**Entrada:** `Historias de Usuario v1.2 (corregidas).md` + hallazgos de la Fase 1 (`ALT-xx`, `EC-xx`)
**Fecha de referencia:** 16/12/2026 (año actual = 2026, por lo tanto año máximo válido = 2027)

## 1. Resumen y Supuestos

- **HU analizadas:** HU-01 (Sesión), HU-02 (Registro y listado), HU-03 (Modificación y eliminación).
- **Cobertura:** 61 casos de prueba (`TC-001` a `TC-061`): 16 de HU-01, 28 de HU-02 y 17 de HU-03.
- **Supuestos aplicados** `[SUPUESTO]`:
  - **S1. Datos semilla de usuarios:** `encargado1` / `Clave123*` y `encargado2` / `Clave456*` (valores de prueba del script `seed`).
  - **S2. Datos semilla de vehículos (DS-01):**

    | id | Placa | Marca | Modelo | Año | Color | Km | Precio (S/) | Estado |
    |---|---|---|---|---|---|---|---|---|
    | 1 | ABC123 | Toyota | Corolla | 2020 | Blanco | 45000 | 55000.00 | Disponible |
    | 2 | XYZ789 | Hyundai | Tucson | 2022 | Gris | 18000 | 89900.00 | Vendido |
    | 3 | KLM456 | Kia | Rio | 2019 | Rojo | 60000 | 38500.50 | Reservado |

  - **S3. Textos de mensajes (catálogo mínimo):** `MSG-01` "Usuario o contraseña incorrectos" · `MSG-02` "Cuenta bloqueada temporalmente. Intente nuevamente en 5 minutos" · `MSG-03` "Campo requerido" · `MSG-04` "Su sesión ha expirado. Inicie sesión nuevamente" · `MSG-05` "La placa ya está registrada" · `MSG-06` "La placa debe tener 6 caracteres alfanuméricos" · `MSG-07` "El año debe estar entre 1990 y 2027" · `MSG-08` "El kilometraje debe ser un entero entre 0 y 9 999 999" · `MSG-09` "El precio debe ser mayor que 0 (máximo 2 decimales)" · `MSG-10` "Valor no válido" · `MSG-11` "Vehículo registrado correctamente" · `MSG-12` "Vehículo actualizado correctamente" · `MSG-13` "Vehículo eliminado correctamente" · `MSG-14` "No se puede eliminar un vehículo vendido" · `MSG-15` "Un vehículo vendido no puede cambiar de estado" · `MSG-16` "El vehículo ya no existe" · `MSG-17` "No hay vehículos registrados".
  - **S4. Códigos HTTP de la API:** sin sesión `401`; validación `400`; placa duplicada `409`; eliminar `Vendido` `409`; vehículo inexistente `404`.
  - **S5.** Cada caso se ejecuta con la base reiniciada a DS-01 y los usuarios semilla desbloqueados.
  - **S6.** Rutas de referencia: `/login`, `/inventario`, `/vehiculos/nuevo`, `/vehiculos/{id}/editar`; API: `/api/vehiculos`.

## 2. Criterios de Aceptación (BDD / Gherkin)

```gherkin
Característica: HU-01 Inicio y cierre de sesión

  Escenario: AC-01 - Login válido
    Dado que existe el usuario "encargado1" con contraseña "Clave123*"
    Cuando inicio sesión con esas credenciales
    Entonces accedo al inventario y veo el nombre "encargado1"

  Esquema del escenario: AC-02 - Campos obligatorios
    Dado que estoy en la pantalla de login
    Cuando ingreso usuario "<usuario>" y contraseña "<clave>"
    Entonces se muestra "Campo requerido" bajo el campo "<campo>" y no se envía el formulario

    Ejemplos:
      | usuario     | clave     | campo      |
      |             | Clave123* | usuario    |
      | encargado1  |           | contraseña |
      | (3 espacios)| Clave123* | usuario    |

  Esquema del escenario: AC-03 - Credenciales incorrectas con mensaje genérico
    Dado que estoy en la pantalla de login
    Cuando ingreso usuario "<usuario>" y contraseña "<clave>"
    Entonces se muestra "Usuario o contraseña incorrectos"

    Ejemplos:
      | usuario     | clave      |
      | encargado1  | Incorrecta9|
      | fantasma99  | Clave123*  |

  Escenario: AC-04 - Bloqueo tras 3 fallos consecutivos
    Dado que "encargado1" tiene 0 intentos fallidos
    Cuando falla 3 veces seguidas con la contraseña "Incorrecta9"
    Entonces se muestra "Cuenta bloqueada temporalmente. Intente nuevamente en 5 minutos"
    Y un intento con "Clave123*" durante el bloqueo se rechaza sin extender el tiempo
    Y a los 5 minutos puede iniciar sesión y su contador vuelve a 0

  Escenario: AC-05 - Acceso protegido
    Dado que no tengo sesión iniciada
    Cuando abro "/inventario" o llamo a "GET /api/vehiculos"
    Entonces soy redirigido a "/login" o recibo HTTP 401
    Y tras 30 minutos de inactividad la siguiente acción me lleva al login

  Escenario: AC-06 - Cierre de sesión
    Dado que inicié sesión como "encargado1"
    Cuando cierro sesión y pulso "atrás" en el navegador
    Entonces no se muestra el inventario y se me pide iniciar sesión

  Escenario: AC-07 - Contraseña protegida
    Dado que existe "encargado1" en la base de datos
    Cuando consulto su registro de usuario
    Entonces la contraseña es un hash bcrypt distinto de "Clave123*" y nunca se muestra en pantalla
```

```gherkin
Característica: HU-02 Registro y listado de vehículos

  Escenario: AC-01 - Registro válido
    Dado que inicié sesión y estoy en "/vehiculos/nuevo"
    Cuando registro placa "QWE123", marca "Nissan", modelo "Versa", año 2021, color "Negro", kilometraje 32000, precio 41990.90
    Entonces se muestra "Vehículo registrado correctamente"
    Y el vehículo aparece en el listado con estado "Disponible"

  Escenario: AC-02 - Campos obligatorios
    Cuando guardo el formulario con todos los campos vacíos
    Entonces se señalan los 8 campos faltantes a la vez con "Campo requerido"

  Esquema del escenario: AC-03 - Validación de placa
    Cuando registro con la placa "<placa>"
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | placa       | resultado                                        |
      | abc123      | La placa ya está registrada (existe ABC123)      |
      | ABC123      | La placa ya está registrada                      |
      |  qwe123     | Se guarda como "QWE123" (se aplica trim)         |
      | ABC12       | La placa debe tener 6 caracteres alfanuméricos   |
      | ABC1234     | La placa debe tener 6 caracteres alfanuméricos   |
      | ABC-12      | La placa debe tener 6 caracteres alfanuméricos   |

  Esquema del escenario: AC-04 - Límites numéricos
    Cuando registro un vehículo con <campo> = <valor>
    Entonces el resultado es "<resultado>"

    Ejemplos:
      | campo       | valor      | resultado                                                |
      | año         | 1989       | El año debe estar entre 1990 y 2027                      |
      | año         | 1990       | Se acepta                                                |
      | año         | 2027       | Se acepta                                                |
      | año         | 2028       | El año debe estar entre 1990 y 2027                      |
      | kilometraje | -1         | El kilometraje debe ser un entero entre 0 y 9 999 999    |
      | kilometraje | 0          | Se acepta                                                |
      | kilometraje | 9999999    | Se acepta                                                |
      | kilometraje | 10000000   | El kilometraje debe ser un entero entre 0 y 9 999 999    |
      | precio      | 0          | El precio debe ser mayor que 0 (máximo 2 decimales)      |
      | precio      | 0.01       | Se acepta                                                |
      | precio      | 12.345     | El precio debe ser mayor que 0 (máximo 2 decimales)      |
      | precio      | 10000000   | Se rechaza (supera 9 999 999.99)                         |

  Escenario: AC-05 - Texto seguro y doble clic
    Cuando registro el modelo "<script>alert(1)</script>" y pulso "Guardar" dos veces rápido
    Entonces se crea un único vehículo y el modelo se muestra como texto sin ejecutarse

  Escenario: AC-06 - Listado
    Dado que existen los vehículos de DS-01
    Cuando abro "/inventario"
    Entonces veo todos los campos, con el registro más reciente primero
    Y sin vehículos veo "No hay vehículos registrados"
```

```gherkin
Característica: HU-03 Modificación y eliminación de vehículos

  Escenario: AC-01 - Edición con datos actuales
    Dado que existe el vehículo ABC123
    Cuando pulso "Editar"
    Entonces veo el formulario con los datos actuales del vehículo

  Escenario: AC-02 - Edición válida y placas
    Cuando cambio el color de ABC123 a "Azul" y guardo
    Entonces se muestra "Vehículo actualizado correctamente"
    Y si cambio la placa a "KLM456" (de otro vehículo) se rechaza con "La placa ya está registrada"
    Y conservar "abc123" como propia placa es válido

  Escenario: AC-03 - Regla del estado Vendido
    Dado que el vehículo XYZ789 está "Vendido"
    Cuando intento cambiar su estado a "Disponible"
    Entonces se muestra "Un vehículo vendido no puede cambiar de estado"
    Pero puedo corregir su color

  Escenario: AC-04 - Eliminación con confirmación
    Dado que el vehículo KLM456 está "Reservado"
    Cuando pulso "Eliminar" y cancelo, el vehículo se conserva
    Y cuando pulso "Eliminar" y confirmo, se muestra "Vehículo eliminado correctamente" y desaparece del listado

  Escenario: AC-05 - No eliminar Vendido
    Dado que el vehículo XYZ789 está "Vendido"
    Entonces el botón "Eliminar" está deshabilitado
    Y "DELETE /api/vehiculos/2" devuelve HTTP 409 con "No se puede eliminar un vehículo vendido"

  Escenario: AC-06 - Vehículo inexistente
    Dado que otra sesión eliminó el vehículo 3
    Cuando intento editarlo o eliminarlo, o abro "/vehiculos/99999/editar"
    Entonces se muestra "El vehículo ya no existe" sin error técnico
```

## 3. Matriz de Casos de Prueba Funcionales

> Precondición base **PB**: base reiniciada a DS-01, usuarios semilla desbloqueados, navegador sin sesión. "Sesión" = sesión iniciada como `encargado1` / `Clave123*`.

### HU-01 — Sesión

| ID | Trazabilidad | Título | Tipo | Técnica | Precondiciones | Pasos | Datos de Entrada | Resultado Esperado |
|---|---|---|---|---|---|---|---|---|
| TC-001 | HU-01 / AC-01 | Iniciar sesión con credenciales válidas | Positivo | EP | PB | 1. Abrir `/login`. 2. Ingresar datos. 3. Pulsar "Ingresar". | Usuario: `encargado1`; Contraseña: `Clave123*` | Redirige a `/inventario` y se muestra "encargado1". |
| TC-002 | HU-01 / AC-03 | Rechazar contraseña incorrecta | Negativo | EP | PB | 1. Abrir `/login`. 2. Ingresar datos. 3. Pulsar "Ingresar". | Usuario: `encargado1`; Contraseña: `Incorrecta9` | Mensaje "Usuario o contraseña incorrectos"; sigue en `/login`. |
| TC-003 | HU-01 / AC-03 | Rechazar usuario inexistente con el mismo mensaje | Negativo | EP | PB | 1. Abrir `/login`. 2. Ingresar datos. 3. Pulsar "Ingresar". | Usuario: `fantasma99`; Contraseña: `Clave123*` | Mensaje idéntico "Usuario o contraseña incorrectos" (no revela que el usuario no existe). |
| TC-004 | HU-01 / AC-02 | Exigir usuario y contraseña vacíos | Negativo | EP | PB | 1. Abrir `/login`. 2. Dejar ambos campos vacíos. 3. Pulsar "Ingresar". | Usuario: ``; Contraseña: `` | "Campo requerido" bajo cada campo; no se envía la petición. |
| TC-005 | HU-01 / AC-02 | Tratar usuario con solo espacios como vacío | Negativo | EP | PB | 1. Ingresar 3 espacios en usuario. 2. Ingresar contraseña. 3. Pulsar "Ingresar". | Usuario: `"   "`; Contraseña: `Clave123*` | "Campo requerido" bajo usuario; sin acceso. |
| TC-006 | HU-01 / AC-04 | Bloquear tras 3 fallos consecutivos | Negativo | EP | PB; `encargado1` con 0 fallos | 1. Intentar login con clave errónea 3 veces seguidas. | Usuario: `encargado1`; Contraseña: `Incorrecta9` (×3) | Tras el 3.er intento: "Cuenta bloqueada temporalmente. Intente nuevamente en 5 minutos". |
| TC-007 | HU-01 / AC-04 | No iniciar sesión durante el bloqueo, sin extenderlo | Negativo | Tabla de Decisión | `encargado1` bloqueado desde las 10:00:00 | 1. A las 10:02:00 ingresar la contraseña correcta. 2. A las 10:05:01 volver a intentar. | Contraseña: `Clave123*` | Paso 1: mensaje de bloqueo y sin acceso. Paso 2: acceso permitido (el bloqueo no se extendió). |
| TC-008 | HU-01 / AC-04 | Mantener el bloqueo a los 4:59 | Límite | BVA | `encargado1` bloqueado desde las 10:00:00 | 1. A las 10:04:59 ingresar la contraseña correcta. | Contraseña: `Clave123*` | Se rechaza con el mensaje de bloqueo. |
| TC-009 | HU-01 / AC-04 | Liberar el bloqueo después de 5:00 | Límite | BVA | `encargado1` bloqueado desde las 10:00:00 | 1. A las 10:05:01 ingresar la contraseña correcta. | Contraseña: `Clave123*` | Acceso concedido; el contador de fallos vuelve a 0. |
| TC-010 | HU-01 / AC-04 | Reiniciar el contador con un login exitoso | Positivo | Tabla de Decisión | PB | 1. Fallar 2 veces. 2. Iniciar sesión con la clave correcta y cerrar sesión. 3. Fallar 2 veces más. | Fallos: `Incorrecta9`; Éxito: `Clave123*` | No se bloquea (2 fallos tras el reinicio); el 3.er fallo posterior sí bloquearía. |
| TC-011 | HU-01 / AC-05 | Redirigir al login sin sesión | Negativo | EP | PB | 1. Abrir directamente `/inventario`. 2. Abrir `/vehiculos/1/editar`. | URL: `/inventario` y `/vehiculos/1/editar` | Ambas redirigen a `/login`. |
| TC-012 | HU-01 / AC-05 | Rechazar la API sin sesión | Negativo | EP | PB | 1. Enviar `GET /api/vehiculos` sin cookie. 2. Enviar `POST /api/vehiculos` con el cuerpo `{"placa":"QWE123"}` sin cookie. 3. Enviar `DELETE /api/vehiculos/1` sin cookie. | Cookie: ninguna | Las 3 respuestas son HTTP 401; no hay cambios en la base de datos. |
| TC-013 | HU-01 / AC-05 | Expirar la sesión a los 30 minutos | Límite | BVA | Sesión iniciada a las 09:00:00 sin actividad | 1. A las 09:29:00 abrir `/inventario`. 2. A las 09:31:00 (sin actividad previa) abrir `/inventario` en una sesión nueva sin actividad. | Inactividad: 29 min y 31 min | A los 29 min la sesión sigue activa. A los 31 min redirige a `/login` con "Su sesión ha expirado. Inicie sesión nuevamente". |
| TC-014 | HU-01 / AC-06 | Invalidar la sesión al cerrar sesión | Positivo | Flujo E2E | Sesión | 1. Pulsar "Cerrar sesión". 2. Pulsar "atrás" en el navegador. 3. Reutilizar la cookie anterior con `GET /api/vehiculos`. | Cookie: la sesión previa | Redirige a `/login`; el botón "atrás" no muestra datos; la API responde HTTP 401. |
| TC-015 | HU-01 / AC-07 | Verificar contraseña cifrada | Positivo | EP | PB; acceso a SQLite | 1. Consultar `SELECT usuario, contrasena FROM Usuario WHERE usuario='encargado1'`. 2. Revisar el HTML y la URL tras el login. | Usuario: `encargado1` | La columna contiene un hash bcrypt (`$2b$…`) distinto de `Clave123*`; la contraseña no aparece en el HTML ni en la URL. |
| TC-016 | HU-01 / AC-03 | Resistir inyección SQL en el login | Negativo | EP | PB | 1. Ingresar el usuario con la inyección. 2. Pulsar "Ingresar". | Usuario: `' OR 1=1 --`; Contraseña: `x` | Mensaje "Usuario o contraseña incorrectos"; no hay acceso ni error del servidor. |

### HU-02 — Registro y listado

| ID | Trazabilidad | Título | Tipo | Técnica | Precondiciones | Pasos | Datos de Entrada | Resultado Esperado |
|---|---|---|---|---|---|---|---|---|
| TC-017 | HU-02 / AC-01 | Registrar un vehículo válido | Positivo | EP | Sesión | 1. Abrir `/vehiculos/nuevo`. 2. Completar el formulario. 3. Pulsar "Guardar". | Placa: `QWE123`; Marca: `Nissan`; Modelo: `Versa`; Año: `2021`; Color: `Negro`; Km: `32000`; Precio: `41990.90` | "Vehículo registrado correctamente"; aparece en el listado primero y con estado `Disponible`. |
| TC-018 | HU-02 / AC-01 | Verificar el estado por defecto | Positivo | EP | Sesión | 1. Abrir `/vehiculos/nuevo`. | Ninguno | El campo Estado aparece preseleccionado en `Disponible`. |
| TC-019 | HU-02 / AC-02 | Señalar todos los campos obligatorios a la vez | Negativo | EP | Sesión | 1. Abrir `/vehiculos/nuevo`. 2. Dejar todo vacío (borrar el estado). 3. Pulsar "Guardar". | Todos los campos: `` | "Campo requerido" bajo cada uno de los 8 campos; no se crea ningún vehículo. |
| TC-020 | HU-02 / AC-02 | Tratar un campo de solo espacios como vacío | Negativo | EP | Sesión | 1. Completar el formulario válido. 2. Poner `"   "` en marca. 3. Pulsar "Guardar". | Marca: `"   "`; resto como TC-017 con placa `QWE124` | "Campo requerido" bajo Marca; no se guarda. |
| TC-021 | HU-02 / AC-03 | Rechazar placa duplicada exacta | Negativo | EP | Sesión; existe `ABC123` | 1. Registrar un vehículo con la placa existente. | Placa: `ABC123`; Marca: `Mazda`; Modelo: `3`; Año: `2021`; Color: `Plomo`; Km: `1000`; Precio: `60000.00` | "La placa ya está registrada"; el listado sigue con 3 vehículos. |
| TC-022 | HU-02 / AC-03 | Rechazar placa duplicada con otra capitalización | Negativo | EP | Sesión; existe `ABC123` | 1. Registrar con la placa en minúsculas. | Placa: `abc123`; resto como TC-021 | "La placa ya está registrada". |
| TC-023 | HU-02 / AC-03 | Normalizar la placa (trim y mayúsculas) | Positivo | EP | Sesión | 1. Registrar con espacios y minúsculas. | Placa: `" qwe123 "`; resto como TC-017 | Se guarda como `QWE123`; el listado la muestra en mayúsculas. |
| TC-024 | HU-02 / AC-03 | Rechazar placa de 5 caracteres | Límite | BVA | Sesión | 1. Registrar con la placa corta. | Placa: `ABC12` | "La placa debe tener 6 caracteres alfanuméricos". |
| TC-025 | HU-02 / AC-03 | Rechazar placa de 7 caracteres | Límite | BVA | Sesión | 1. Registrar con la placa larga. | Placa: `ABC1234` | "La placa debe tener 6 caracteres alfanuméricos". |
| TC-026 | HU-02 / AC-03 | Rechazar placa con símbolos o Unicode | Negativo | EP | Sesión | 1. Registrar con cada valor. | Placa: `ABC-12`, luego `ÁBC12Ñ` | En ambos casos: "La placa debe tener 6 caracteres alfanuméricos". |
| TC-027 | HU-02 / AC-04 | Rechazar año 1989 | Límite | BVA | Sesión | 1. Registrar con año 1989. | Año: `1989`; Placa: `QWE201` | "El año debe estar entre 1990 y 2027". |
| TC-028 | HU-02 / AC-04 | Aceptar año 1990 y 2027 | Límite | BVA | Sesión | 1. Registrar con año 1990. 2. Registrar con año 2027. | Año: `1990` (placa `QWE202`) y `2027` (placa `QWE203`) | Ambos se guardan con "Vehículo registrado correctamente". |
| TC-029 | HU-02 / AC-04 | Rechazar año 2028 y no entero | Límite | BVA | Sesión | 1. Registrar con año 2028. 2. Registrar con año `2020.5`. | Año: `2028`; luego `2020.5` | Ambos rechazados: "El año debe estar entre 1990 y 2027". |
| TC-030 | HU-02 / AC-04 | Rechazar kilometraje -1 | Límite | BVA | Sesión | 1. Registrar con kilometraje -1. | Km: `-1`; Placa: `QWE204` | "El kilometraje debe ser un entero entre 0 y 9 999 999". |
| TC-031 | HU-02 / AC-04 | Aceptar kilometraje 0 y 9 999 999 | Límite | BVA | Sesión | 1. Registrar con km 0. 2. Registrar con km 9999999. | Km: `0` (placa `QWE205`) y `9999999` (placa `QWE206`) | Ambos se guardan. |
| TC-032 | HU-02 / AC-04 | Rechazar kilometraje 10 000 000 y decimal | Límite | BVA | Sesión | 1. Registrar con km 10000000. 2. Registrar con km `100.5`. | Km: `10000000`; luego `100.5` | Ambos rechazados con "El kilometraje debe ser un entero entre 0 y 9 999 999". |
| TC-033 | HU-02 / AC-04 | Rechazar precio 0 y negativo | Límite | BVA | Sesión | 1. Registrar con precio 0. 2. Registrar con precio -500. | Precio: `0`; luego `-500` | "El precio debe ser mayor que 0 (máximo 2 decimales)" en ambos. |
| TC-034 | HU-02 / AC-04 | Aceptar precio 0.01 | Límite | BVA | Sesión | 1. Registrar con precio 0.01. | Precio: `0.01`; Placa: `QWE207` | Se guarda; el listado muestra `S/ 0.01`. |
| TC-035 | HU-02 / AC-04 | Rechazar precio con 3 decimales y formato regional | Negativo | EP | Sesión | 1. Registrar con precio `12.345`. 2. Registrar con precio `15.999,99`. | Precio: `12.345`; luego `15.999,99` | `12.345` rechazado con MSG-09; `15.999,99` rechazado con "Valor no válido". |
| TC-036 | HU-02 / AC-04 | Rechazar precio superior al tope | Límite | BVA | Sesión | 1. Registrar con precio 10000000. | Precio: `10000000` | Se rechaza (supera 9 999 999.99); no se guarda. |
| TC-037 | HU-02 / AC-04 | Rechazar texto de 31 caracteres y aceptar 30 | Límite | BVA | Sesión | 1. Registrar con marca de 31 caracteres. 2. Registrar con marca de 30 caracteres. | Marca: `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (31 `A`); luego 30 `A` (placa `QWE208`) | 31: rechazado con "Valor no válido". 30: se guarda. |
| TC-038 | HU-02 / AC-05 | Mostrar HTML como texto (XSS) | Negativo | EP | Sesión | 1. Registrar con el script en el modelo. 2. Abrir `/inventario`. | Modelo: `<script>alert(1)</script>`; Color: `<img src=x onerror=alert(1)>` | Se muestra como texto literal; no se ejecuta ningún script ni aparece una alerta. |
| TC-039 | HU-02 / AC-05 | Registrar con caracteres especiales válidos | Positivo | EP | Sesión | 1. Registrar con el apóstrofe y la ñ. | Marca: `O'Connor`; Modelo: `Ñandú`; Placa: `QWE209` | Se guarda y se muestra tal cual, sin errores. |
| TC-040 | HU-02 / AC-05 | Evitar duplicados con doble clic en Guardar | Negativo | Flujo E2E | Sesión | 1. Completar un formulario válido. 2. Hacer doble clic rápido en "Guardar". | Placa: `QWE210`; resto como TC-017 | Se crea 1 solo vehículo; el botón se deshabilita mientras se envía. |
| TC-041 | HU-02 / AC-03 | Rechazar placa duplicada en dos sesiones simultáneas | Negativo | Flujo E2E | `encargado1` y `encargado2` en sesión | 1. Enviar a la vez `POST /api/vehiculos` desde ambas sesiones con la misma placa. | Placa: `QWE211`; resto como TC-017 | Una petición devuelve éxito y la otra HTTP 409 "La placa ya está registrada"; en la base de datos hay una sola `QWE211`. |
| TC-042 | HU-02 / AC-06 | Listar con los datos completos y el orden esperado | Positivo | EP | Sesión; DS-01; luego registrar `QWE123` | 1. Abrir `/inventario`. | Ninguno | Aparecen 4 filas con todos los campos; `QWE123` va primero (más reciente) y el precio se muestra como `S/ 41,990.90`. |
| TC-043 | HU-02 / AC-06 | Mostrar mensaje con el inventario vacío | Límite | EP | Sesión; tabla `Vehiculo` vacía | 1. Abrir `/inventario`. | Ninguno | Se muestra "No hay vehículos registrados". |
| TC-044 | HU-02 / AC-05 | Resistir inyección SQL en el registro | Negativo | EP | Sesión | 1. Registrar con la inyección en la marca. | Marca: `'; DROP TABLE Vehiculo;--`; Placa: `QWE212` | Se guarda como texto o se rechaza con un mensaje; la tabla `Vehiculo` sigue intacta. |

### HU-03 — Modificación y eliminación

| ID | Trazabilidad | Título | Tipo | Técnica | Precondiciones | Pasos | Datos de Entrada | Resultado Esperado |
|---|---|---|---|---|---|---|---|---|
| TC-045 | HU-03 / AC-01 | Mostrar el formulario con los datos actuales | Positivo | EP | Sesión | 1. En `/inventario` pulsar "Editar" en `ABC123`. | Vehículo id 1 | El formulario muestra `ABC123`, `Toyota`, `Corolla`, `2020`, `Blanco`, `45000`, `55000.00`, `Disponible`. |
| TC-046 | HU-03 / AC-02 | Modificar un vehículo con datos válidos | Positivo | EP | Sesión | 1. Editar `ABC123`. 2. Cambiar color y precio. 3. Guardar. | Color: `Azul`; Precio: `52500.00` | "Vehículo actualizado correctamente"; el listado muestra `Azul` y `S/ 52,500.00`. |
| TC-047 | HU-03 / AC-02 | Rechazar la placa de otro vehículo | Negativo | EP | Sesión | 1. Editar `ABC123`. 2. Cambiar la placa. 3. Guardar. | Placa: `KLM456` | "La placa ya está registrada"; el vehículo 1 sigue con `ABC123`. |
| TC-048 | HU-03 / AC-02 | Conservar la propia placa en otra capitalización | Positivo | EP | Sesión | 1. Editar `ABC123`. 2. Escribir la placa en minúsculas. 3. Guardar. | Placa: `abc123` | Se guarda como `ABC123` sin error de duplicado. |
| TC-049 | HU-03 / AC-02 | Aplicar las validaciones del registro en la edición | Negativo | BVA | Sesión | 1. Editar `ABC123`. 2. Guardar con año 1989. 3. Guardar con km -1. 4. Guardar con precio 0. | Año: `1989`; Km: `-1`; Precio: `0` | Cada intento muestra el mensaje de validación correspondiente (MSG-07, MSG-08 y MSG-09); no se modifica el vehículo. |
| TC-050 | HU-03 / AC-02 | Guardar sin cambios | Positivo | EP | Sesión | 1. Editar `ABC123`. 2. Pulsar "Guardar" sin tocar nada. | Ninguno | "Vehículo actualizado correctamente"; los datos no cambian. |
| TC-051 | HU-03 / AC-02 | Cambiar el estado entre Disponible, Reservado y Vendido | Positivo | EP | Sesión | 1. Editar `ABC123`. 2. Cambiar el estado a `Reservado` y guardar. 3. Cambiar el estado a `Vendido` y guardar. | Estado: `Reservado`, luego `Vendido` | Ambos cambios se guardan; el listado muestra `Vendido`. |
| TC-052 | HU-03 / AC-03 | Impedir que un Vendido vuelva a otro estado | Negativo | Tabla de Decisión | Sesión; existe `XYZ789` en `Vendido` | 1. Editar `XYZ789`. 2. Cambiar el estado a `Disponible`. 3. Guardar. 4. Repetir con `Reservado`. | Estado: `Disponible`, luego `Reservado` | "Un vehículo vendido no puede cambiar de estado"; sigue `Vendido`. |
| TC-053 | HU-03 / AC-03 | Corregir datos de un Vendido sin cambiar el estado | Positivo | EP | Sesión; existe `XYZ789` en `Vendido` | 1. Editar `XYZ789`. 2. Cambiar el color. 3. Guardar. | Color: `Negro` | "Vehículo actualizado correctamente"; el estado sigue `Vendido`. |
| TC-054 | HU-03 / AC-04 | Cancelar la eliminación | Negativo | EP | Sesión | 1. Pulsar "Eliminar" en `KLM456`. 2. Pulsar "Cancelar" en la confirmación. | Vehículo id 3 | `KLM456` sigue en el listado. |
| TC-055 | HU-03 / AC-04 | Confirmar la eliminación | Positivo | EP | Sesión | 1. Pulsar "Eliminar" en `KLM456`. 2. Confirmar. | Vehículo id 3 (`Reservado`) | "Vehículo eliminado correctamente"; ya no aparece en el listado; `GET /api/vehiculos/3` devuelve HTTP 404. |
| TC-056 | HU-03 / AC-05 | Deshabilitar "Eliminar" para un Vendido | Negativo | EP | Sesión; `XYZ789` en `Vendido` | 1. Abrir `/inventario`. 2. Revisar el botón "Eliminar" de `XYZ789`. | Vehículo id 2 | El botón aparece deshabilitado y no abre ninguna confirmación. |
| TC-057 | HU-03 / AC-05 | Rechazar en el servidor la eliminación de un Vendido | Negativo | EP | Sesión | 1. Enviar `DELETE /api/vehiculos/2` con la cookie de sesión. | id: `2` | HTTP 409 "No se puede eliminar un vehículo vendido"; `XYZ789` sigue en la base de datos. |
| TC-058 | HU-03 / AC-06 | Informar si el vehículo ya fue eliminado por otra sesión | Negativo | Flujo E2E | `encargado1` y `encargado2` en sesión; ambos ven `KLM456` | 1. `encargado2` elimina `KLM456`. 2. `encargado1` abre su edición (ya cargada) y pulsa "Guardar". | Vehículo id 3 | "El vehículo ya no existe" y vuelve al listado; sin error técnico ni registro recreado. |
| TC-059 | HU-03 / AC-06 | Manejar un ID inexistente o inválido en la URL | Negativo | EP | Sesión | 1. Abrir `/vehiculos/99999/editar`. 2. Abrir `/vehiculos/abc/editar`. 3. Abrir `/vehiculos/-1/editar`. | IDs: `99999`, `abc`, `-1` | En los 3 casos se muestra "El vehículo ya no existe"; nunca un error 500. |
| TC-060 | HU-03 / AC-02 | Ganar el último guardado en ediciones simultáneas | Negativo | Flujo E2E | `encargado1` y `encargado2` en sesión; ambos editan `ABC123` | 1. `encargado1` cambia el precio a `50000.00` y guarda. 2. `encargado2` (con la pantalla antigua) cambia el color a `Verde` y guarda. | Precio: `50000.00`; Color: `Verde` | Ambos guardados sin error; el estado final refleja el último guardado (`Verde`). |
| TC-061 | HU-03 / AC-05 | Impedir eliminar un vehículo marcado Vendido en otra sesión | Negativo | Flujo E2E | `encargado1` ve `KLM456` como `Reservado`; `encargado2` lo cambia a `Vendido` | 1. `encargado2` guarda `KLM456` como `Vendido`. 2. `encargado1` (pantalla desactualizada) pulsa "Eliminar" y confirma. | Vehículo id 3 | El servidor valida el estado actual: HTTP 409 "No se puede eliminar un vehículo vendido"; el vehículo se conserva. |

## 4. Trazabilidad con la Fase 1

| Hallazgo de la Fase 1 | Casos que lo cubren |
|---|---|
| Valores límite (EC-01 a EC-07) | TC-024, TC-025, TC-027 a TC-037 |
| Datos y formato (EC-08 a EC-15) | TC-020, TC-023, TC-026, TC-035, TC-037, TC-039 |
| Concurrencia (EC-16 a EC-21) | TC-040, TC-041, TC-058, TC-060, TC-061 |
| Tiempo (EC-22, EC-26) | TC-007, TC-008, TC-009, TC-013 |
| Red y entorno (EC-30, EC-31) | TC-014 |
| Seguridad (EC-32 a EC-42) | TC-012, TC-015, TC-016, TC-038, TC-044, TC-057, TC-059 |
| Escenarios alternativos (ALT-01 a ALT-17) | TC-003, TC-007, TC-010, TC-011, TC-014, TC-022, TC-050, TC-054, TC-056, TC-058 |

> Quedan fuera de esta fase, por ser pruebas no funcionales o de entorno: uso en celular (RNF-03), cookies bloqueadas, pérdida de conexión durante el guardado y cambio del reloj del servidor. Pueden cubrirse en la Fase 4 (exploratoria).
