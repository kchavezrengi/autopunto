# Fase 3 — Estrategia de Risk-Based Testing (RBT) · AutoPunto

**Entrada:** 61 casos de la Fase 2 (`TC-001` a `TC-061`) y los *edge cases* críticos de la Fase 1.

## 1. Contexto y Restricciones

- **Sistema / Release:** AutoPunto v1.0, inventario de autos (HTML + Node.js/Express + SQLite), 3 HU, 1 rol, una sede.
- **Restricción operativa `[SUPUESTO]`:** **8 horas** de QA (el usuario no indicó límite). Estimación completa de los 61 casos: ~14 h.
- **Contexto de riesgo:** todo el código es nuevo (sin historial ni pruebas automatizadas previas), por lo que la probabilidad ($P$) base es media-alta. Lo que diferencia el riesgo es el impacto: seguridad de acceso y pérdida o corrupción de datos del inventario.

## 2. Matriz de Priorización RBT

| Orden | Módulo | Casos | I | P | R = I × P | Nivel / Prioridad | Horas | Estrategia QA | Justificación |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **M1** Control de acceso (pantallas y API) | TC-011, 012 | 5 | 4 | **20** | Crítico (P1) | 1.00 h | E2E + API directa + seguridad básica | **I=5:** sin control, cualquiera lee, modifica o borra el inventario (RNF-02). **P=4:** código nuevo; es fácil proteger las pantallas y olvidar los endpoints. |
| 2 | **M2** Bloqueo por 3 intentos (RN-03) | TC-006 a 010 | 4 | 4 | **16** | Crítico (P1) | 1.00 h | BVA de tiempo (4:59 / 5:01) + tabla de decisión | **I=4:** si falla, permite fuerza bruta o bloquea a usuarios legítimos. **P=4:** lógica de estado y tiempo con bordes (contador, hora del servidor). |
| 3 | **M4** Placa única y normalizada (RN-01) | TC-021 a 026, 040, 041, 047, 048 | 4 | 4 | **16** | Crítico (P1) | 1.00 h | EP + BVA + concurrencia (índice único) | **I=4:** el objetivo del sistema es un registro único y confiable. **P=4:** normalización (trim/mayúsculas), edición con placa propia y carreras (doble clic, 2 sesiones). |
| 4 | **M6** Regla `Vendido` (RN-04) | TC-051, 052, 053, 056, 057, 061 | 4 | 4 | **16** | Crítico (P1) | 0.75 h | Tabla de decisión + API directa + 2 sesiones | **I=4:** borrar un vehículo vendido destruye el historial de forma irreversible. **P=4:** la regla debe cumplirse en la interfaz y en el servidor, y puede cambiar entre dos sesiones. |
| 5 | **M3** Login, mensajes y hash (RF-01, RNF-01/04) | TC-001 a 005, 015, 016 | 5 | 3 | **15** | Alto (P2) | 0.50 h | Happy path + negativos + inyección SQL | **I=5:** brecha de credenciales (RNF-01). **P=3:** flujo común y bcrypt es una librería estándar; la inyección SQL depende de usar consultas parametrizadas. |
| 6 | **M11** Seguridad de entradas (XSS / SQLi) | TC-038, 044 | 5 | 3 | **15** | Alto (P2) | 0.50 h | Pruebas de seguridad básica (OWASP) | **I=5:** XSS almacenado afecta a todos los usuarios; la inyección puede destruir datos. **P=3:** depende de escapar la salida y de consultas parametrizadas. |
| 7 | **M5** Validación de campos y rangos (RN-02) | TC-019, 020, 027 a 037, 049 | 3 | 4 | **12** | Alto (P2) | 0.50 h | BVA + EP (priorizar los límites) | **I=3:** datos inválidos ensucian el inventario, pero son corregibles. **P=4:** 14 bordes numéricos y de texto donde son típicos los errores `>` vs `>=`. |
| 8 | **M7** Eliminación con confirmación (RN-05) | TC-054, 055 | 4 | 3 | **12** | Alto (P2) | 0.50 h | Flujo completo + cancelación | **I=4:** el borrado es definitivo. **P=3:** flujo simple, pero la confirmación depende del cliente. |
| 9 | **M9** Registro de vehículo, flujo principal | TC-017, 018, 039 | 4 | 3 | **12** | Alto (P2) | 0.50 h | Happy path + datos especiales (ñ, apóstrofe) | **I=4:** es la función núcleo (RF-02). **P=3:** CRUD simple, con codificación de caracteres como único punto de atención. |
| 10 | **M8** Modificación y concurrencia (RF-03) | TC-045, 046, 050, 058, 059, 060 | 3 | 3 | **9** | Medio (P3) | 0.50 h | Happy path + exploratoria acotada | **I=3:** hay alternativa (volver a editar). **P=3:** concurrencia entre sesiones; IDs inválidos en URL. |
| 11 | **M12** Expiración y cierre de sesión | TC-013, 014 | 3 | 3 | **9** | Medio (P3) | 0.50 h | Happy path + control de caché | **I=3:** riesgo en equipos compartidos. **P=3:** depende de cabeceras de caché y del tiempo de inactividad. |
| 12 | **M10** Listado del inventario (RF-04) | TC-042, 043 | 3 | 2 | **6** | Medio (P3) | 0.50 h | Happy path + estado vacío | **I=3:** necesario para operar. **P=2:** una consulta simple con orden fijo. |
| 13 | **M13** Usabilidad en celular y textos (RNF-03) | (sin casos formales) | 2 | 2 | **4** | Bajo (P4) | 0.25 h | *Smoke visual* en 375 px | **I=2:** inconveniente de uso. **P=2:** HTML simple y tabla con desplazamiento. |

**Verificación aritmética:** 5×4=20 · 4×4=16 · 4×4=16 · 4×4=16 · 5×3=15 · 5×3=15 · 3×4=12 · 4×3=12 · 4×3=12 · 3×3=9 · 3×3=9 · 3×2=6 · 2×2=4. ✔

## 3. Distribución del Esfuerzo y Riesgo Residual

| Prioridad | Módulos | Casos | Horas | % del esfuerzo |
|---|---|---|---|---|
| P1 Crítico | M1, M2, M4, M6 | 23 | 3.75 h | 46.9 % |
| P2 Alto | M3, M11, M5, M7, M9 | 28 | 2.50 h | 31.3 % |
| P3 Medio | M8, M12, M10 | 10 | 1.50 h | 18.7 % |
| P4 Bajo | M13 | 0 | 0.25 h | 3.1 % |
| **Total** | **13 módulos** | **61** | **8.00 h** | **100 %** |

(Totales de casos por prioridad: 23 + 28 + 10 = 61.)

- **Cobertura P1 + P2:** 6.25 h de 8.00 h = **78.1 %** del esfuerzo (dentro del rango 65–80 %).
- **Riesgo residual asumido:**
  - **P3 (acotado):** edición concurrente entre sesiones, expiración exacta de sesión y listado. Se cubre el flujo principal y una sesión exploratoria de 15 a 30 min (Fase 4).
  - **P4 (smoke):** uso en celular (RNF-03) con una revisión visual rápida.
  - **No cubierto en la fase funcional:** cookies bloqueadas, corte de red al guardar, cambio de reloj del servidor, carga y rendimiento. Se revisan en la sesión exploratoria o quedan como riesgo aceptado.
  - **Riesgo aceptado de diseño:** el mensaje de bloqueo revela que el usuario existe (supuesto de la v1.2).

**Orden de ejecución sugerido (Fase 5):** M1 → M2 → M4 → M6 → M3 → M11 → M5 → M7 → M9 → M8 → M12 → M10 → M13.

## 4. Criterios de Salida (Go / No-Go)

- **GO:**
  - 100 % de los 23 casos P1 ejecutados y aprobados (0 defectos críticos o bloqueantes abiertos).
  - Al menos 90 % de los casos P2 aprobados y 0 defectos de severidad alta abiertos en M3 y M11 (seguridad).
  - Los defectos restantes en P3/P4 tienen un plan o están aceptados.
- **NO-GO:**
  - Cualquier fallo abierto en un caso P1 (en especial acceso sin sesión, bloqueo, placa duplicada o eliminar un `Vendido`).
  - Tasa de fallo mayor que 10 % en P2.
  - Cualquier defecto de seguridad abierto (XSS, SQLi o contraseña en texto plano).

## 5. Mensaje Ejecutivo para Aprobación de Stakeholders

> Para AutoPunto v1.0 contamos con 8 horas de QA frente a las ~14 h de la cobertura completa (61 casos). Concentramos el 78 % del esfuerzo en lo de mayor riesgo: control de acceso, bloqueo por intentos, placa única y protección de los vehículos vendidos (23 casos críticos), más seguridad de datos, validaciones y eliminación (28 casos de riesgo alto). La modificación concurrente, la expiración de sesión y el listado se prueban en su flujo principal y con una sesión exploratoria corta. El uso en celular solo recibe una revisión visual rápida. Riesgo residual: cookies bloqueadas, cortes de red al guardar y carga no se cubren formalmente. El pase a producción se aprueba solo si los 23 casos críticos pasan y no hay defectos de seguridad abiertos.

## 6. Priorización por caso (insumo de las Fases 4 y 5)

| Prioridad | Casos |
|---|---|
| **P1** (23) | TC-011, 012 · TC-006 a 010 · TC-021 a 026, 040, 041, 047, 048 · TC-051, 052, 053, 056, 057, 061 |
| **P2** (28) | TC-001 a 005, 015, 016 · TC-038, 044 · TC-019, 020, 027 a 037, 049 · TC-054, 055 · TC-017, 018, 039 |
| **P3** (10) | TC-045, 046, 050, 058, 059, 060 · TC-013, 014 · TC-042, 043 |
