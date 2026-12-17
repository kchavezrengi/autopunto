# Fase 4 — Exploratory Testing (SBTM) · AutoPunto

**Entrada:** riesgos P1/P2 y P3 de la Fase 3, y *edge cases* complejos de la Fase 1 que los 61 casos formales no cubren (concurrencia entre sesiones, entorno hostil, datos extraños, uso en celular).

## 1. Test Charters (SBTM)

El tiempo total es **105 min (1.75 h)**, igual al presupuesto P3 + P4 de la Fase 3 (1.50 h + 0.25 h), por lo que no cambia el total de 8 h.

- **Charter 01 (45 min):** **Explorar** el registro, la edición y la eliminación con **la persona "Encargado impaciente con dos pestañas y dos usuarios (`encargado1` y `encargado2`)"** **para descubrir** pérdidas de actualización, vehículos resucitados, duplicados de placa y eliminaciones de un `Vendido` por una pantalla desactualizada. *(Módulos M8, M6, M4; EC-16 a EC-20.)*
- **Charter 02 (30 min):** **Explorar** la sesión, las cookies, la caché, las URLs y la API **con la persona "Usuario malicioso o con el navegador hostil"** (DevTools, cookies borradas, `curl`) **para descubrir** accesos sin sesión, fugas de datos, bloqueos usados como ataque y errores 500 que revelen información interna. *(Módulos M12, M1, M2, M11; EC-28 a EC-42.)*
- **Charter 03 (30 min):** **Explorar** el listado y los formularios **con datos extremos y una pantalla de celular (375 px, zoom 200 %, solo teclado)** **para descubrir** textos que desbordan, caracteres que rompen la tabla, controles inaccesibles y mensajes confusos. *(Módulos M10, M13, M5; EC-12, EC-13, EC-29.)*

## 2. Hipótesis de Prueba (Matriz SFDPOT)

| ID | Charter | Dimensión SFDPOT | Hipótesis de Prueba | Experimento / Ataque Concreto | Señal de Fallo (Oráculo) |
|---|---|---|---|---|---|
| HYP-01 | C1 | **T** - Tiempo | Si dos sesiones editan el mismo vehículo, la última pisa los cambios de la otra sin avisar. | `encargado1` y `encargado2` abren `ABC123`. A cambia el precio a `50000.00` y guarda. B cambia el color a `Verde` y guarda. | Tras B, el precio vuelve a `55000.00` (se pierde el cambio de A). *Se acepta por diseño: "gana el último guardado"; confirma que el precio completo del formulario no revierte campos no tocados.* |
| HYP-02 | C1 | **F** - Función | Si una sesión elimina un vehículo mientras otra lo edita, el guardado puede recrearlo. | A elimina `KLM456`. B (con el formulario abierto) pulsa "Guardar". | `KLM456` reaparece en el listado, o aparece HTTP 500 en lugar de "El vehículo ya no existe". |
| HYP-03 | C1 | **F** - Función | Si una sesión marca un vehículo `Vendido` mientras otra lo elimina, se puede borrar un `Vendido`. | A guarda `KLM456` como `Vendido` y B confirma "Eliminar" desde una pantalla antigua, a la vez (enviar los 2 `fetch` en paralelo desde DevTools). | `KLM456` desaparece y la base de datos queda sin el vehículo (viola RN-04). |
| HYP-04 | C1 | **O** - Operación | Si se pulsa "Guardar" varias veces en un tiempo muy corto, se crean duplicados. | Pulsar "Guardar" 5 veces seguidas en el registro de `QWE301`; luego pulsar Enter 3 veces. | Más de 1 vehículo `QWE301`, o un error 409/500 visible al usuario. |
| HYP-05 | C1 | **O** - Operación | Si se usa el botón "atrás" tras guardar o eliminar, se reenvía la acción o se ve información vieja. | Registrar `QWE302`, pulsar "atrás" y recargar con F5 aceptando el reenvío. | Se crea un duplicado o el navegador muestra un error sin controlar. |
| HYP-06 | C2 | **S** - Estructura | Si se borran las cookies en mitad de un formulario, se pierde el trabajo sin aviso o se produce un error técnico. | Abrir `/vehiculos/nuevo`, llenar todos los campos, borrar la cookie de sesión en DevTools y pulsar "Guardar". | HTTP 500, pantalla en blanco, o el vehículo se guarda sin sesión (en lugar de ir a `/login` con "Su sesión ha expirado"). |
| HYP-07 | C2 | **S** - Estructura | Si se reutiliza una cookie vieja tras el logout, el servidor sigue aceptándola. | Copiar la cookie, cerrar sesión, y ejecutar `curl -b "<cookie>" /api/vehiculos`. | HTTP 200 con datos (debe ser 401). |
| HYP-08 | C2 | **D** - Datos | Si se manipula el ID en la URL o en la API, se obtienen datos o errores internos. | Abrir `/api/vehiculos/0`, `/api/vehiculos/-1`, `/api/vehiculos/1;DROP`, `/api/vehiculos/9999999999999`. | HTTP 500, trazas de la pila (*stack trace*) o nombres de tablas en la respuesta. |
| HYP-09 | C2 | **F** - Función | Si un atacante provoca 3 fallos en la cuenta de otro usuario, lo deja fuera durante 5 minutos (bloqueo usado como ataque). | Desde otro navegador, fallar 3 veces con `encargado2`; luego intentar entrar con la contraseña correcta. | Confirmar que sí queda bloqueado (es riesgo aceptado). *Verificar además que bloquear a `encargado2` no bloquea a `encargado1`.* |
| HYP-10 | C2 | **F** - Función | Si se envía un `estado` inventado por la API, el servidor lo acepta aunque la pantalla solo ofrezca 3 valores. | `PUT /api/vehiculos/1` con `{"estado":"Robado"}` y con `{"estado":""}`. | HTTP 200 y el estado `Robado` se guarda. |
| HYP-11 | C2 | **D** - Datos | Si el cuerpo de la API trae tipos incorrectos, el servidor falla en lugar de rechazar. | `POST /api/vehiculos` con `"anio":"dos mil"`, `"precio":null`, `"km":[1,2]`, y con un JSON mal formado. | HTTP 500 o caída del proceso Node.js (debe ser 400 con mensaje claro). |
| HYP-12 | C2 | **T** - Tiempo | Si se bloquea a un usuario y se retrasa el reloj del equipo, el bloqueo no cambia, pero si cambia la hora del servidor se desbloquea antes. | Bloquear a `encargado1`; cambiar la hora del sistema del servidor +/- 10 min (solo en el entorno de pruebas). | Desbloqueo anticipado o bloqueo que dura más de 5 min. *Prueba opcional si se controla el servidor.* |
| HYP-13 | C3 | **D** - Datos | Si la marca tiene 30 caracteres sin espacios, o emojis y caracteres Unicode, la tabla se desborda o se corrompe. | Registrar marca `WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW`, y modelo `Ñandú 🚗 日本`. | La tabla se sale de la pantalla, el emoji se guarda como `?`, o se pierde el texto. |
| HYP-14 | C3 | **D** - Datos | Si hay muchos vehículos, el listado se vuelve lento o inmanejable (no hay paginación). | Insertar 500 vehículos con un script y abrir `/inventario`. | Carga mayor a 3 s, o la página es imposible de recorrer. *Informar como mejora: no hay búsqueda ni paginación.* |
| HYP-15 | C3 | **P** - Plataforma | Si la pantalla mide 375 px, los formularios y botones quedan tapados o inalcanzables (RNF-03). | Abrir login, listado y formularios en 375×667, y con zoom al 200 %. | Botones fuera de pantalla, texto superpuesto o tabla sin desplazamiento horizontal. |
| HYP-16 | C3 | **O** - Operación | Si se navega solo con teclado (Tab y Enter), no se puede usar el flujo completo. | Hacer login, registrar un vehículo y abrir la confirmación de eliminación usando solo Tab, Enter y Esc. | Un control no recibe foco, o Esc no cierra la confirmación. |
| HYP-17 | C3 | **F** - Función | Si el precio se escribe con coma decimal ("15999,99") la validación falla de forma confusa. | Registrar el precio `15999,99` y `1e3`. | Mensaje poco claro, o el sistema lo guarda como `15999` o `1000`. |
| HYP-18 | C3 | **S** - Estructura | Si se bloquea JavaScript o la red se corta al guardar, el usuario no sabe si el vehículo se guardó. | Cortar la red en DevTools justo al pulsar "Guardar" y volver a conectar. | No hay mensaje de error, o el vehículo se guardó pero el usuario ve un fallo, y reintenta duplicando. |

## 3. Hoja de Sesión SBTM (Plantilla de Documentación de Hallazgos)

> Se completa una hoja por charter durante la Fase 5. Aún no se ejecutó nada, por lo que los hallazgos están vacíos.

- **ID Sesión:** `SBTM-001` (C1) · `SBTM-002` (C2) · `SBTM-003` (C3)
- **Tester:** `[Nombre]` | **Fecha:** `[YYYY-MM-DD]` | **Entorno:** `[Local: http://localhost:3000 con base reiniciada a DS-01]`
- **Charter ejecutado:** `[Charter 01 / 02 / 03]`
- **Duración (time-box):** `[45 / 30 / 30 min]`
- **Distribución TBS:** Testing: `__%` | Bug Investigation: `__%` | Setup: `__%`
  *(Meta orientativa: Testing ≥ 60 %, Bug Investigation ≤ 25 %, Setup ≤ 15 %.)*

### Notas cronológicas de exploración
| Hora | Hipótesis | Qué probé | Qué observé |
|---|---|---|---|
| `[hh:mm]` | `[HYP-xx]` | | |

### Hallazgos y Defectos Detectados
| ID | Tipo (Bug / Duda / UX) | Severidad | Descripción del Hallazgo | Pasos de Reproducción | Evidencia / Logs |
|---|---|---|---|---|---|
| FIND-01 | `[Bug / Duda / UX]` | `[Crítica / Alta / Media / Baja]` | | 1. … 2. … | `[Captura / consola / respuesta HTTP]` |

### Preguntas / Riesgos abiertos para el equipo
1. ¿Hay que avisar del conflicto cuando dos sesiones editan el mismo vehículo, o basta con "gana el último"? *(HYP-01)*
2. ¿Se acepta que un atacante bloquee a un usuario legítimo con 3 fallos? *(HYP-09)*
3. ¿Se necesita búsqueda o paginación cuando el inventario crece? *(HYP-14)*
4. ¿Qué debe ocurrir si la red se corta mientras se guarda? *(HYP-18)*

### Próximos Pasos / Nuevos Charters Sugeridos
- `[Áreas sospechosas que requieran una sesión adicional, por ejemplo: rendimiento con volumen o accesibilidad.]`

## 4. Reglas de clasificación de hallazgos

- **Bug confirmado:** incumple un criterio de aceptación o una regla de negocio (RN-01 a RN-05).
- **Duda (Issue / Question):** el comportamiento no está definido en las HU (se anota en "Preguntas abiertas").
- **Mejora de usabilidad (UX):** el sistema funciona, pero es confuso o incómodo (por ejemplo, sin paginación).

---

> **🛑 QUALITY GATE 2 ACTIVADO — Confirmación de Ejecución:**
> He completado el diseño integral de pruebas (Fases 1 a 4).
> **¿Deseas iniciar con la ejecución de los casos de prueba?**
> *(Si deseas continuar, indícame el entorno, URL o repositorio donde se ejecutarán los casos).*
