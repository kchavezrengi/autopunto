# Historias de Usuario — AutoPunto: Inventario de Autos (v1.2 resumida)

**Fecha:** 16/12/2026 · **Base:** `Lista de requerimientos del sistema a testear.md`
**Tecnología:** HTML, Node.js (Express) y SQLite · **Usuario:** Encargado de inventario (2 usuarios semilla)
**Fuera de alcance:** ventas, clientes, reportes, fotos, búsqueda, paginación, auditoría, recuperación de contraseña.
**Regla común:** todo se valida también en el servidor; los mensajes son claros y no revelan datos internos.

---

### HU-01: Inicio y cierre de sesión
* **Trazabilidad:** `RF-01`, `RNF-01`, `RNF-02`, `RNF-04`, `RN-03`
* **Historia:** **Como** Encargado de inventario, **quiero** iniciar y cerrar sesión, **para** acceder de forma segura al inventario.
* **Criterios de aceptación:**
  1. Con credenciales válidas se entra al listado y se muestra el nombre del usuario.
  2. Usuario y contraseña son obligatorios (vacío o solo espacios = "Campo requerido").
  3. Si algún dato es incorrecto (o el usuario no existe) se muestra "Usuario o contraseña incorrectos", sin indicar cuál falló.
  4. Tras 3 fallos consecutivos de un usuario existente se bloquea 5 minutos y se informa del bloqueo. Intentar durante el bloqueo no lo extiende. Un login exitoso o el fin del bloqueo reinician el contador.
  5. Sin sesión, las pantallas redirigen al login y la API responde `401`. La sesión expira a los 30 minutos de inactividad.
  6. Al cerrar sesión se invalida la sesión y el botón "atrás" no muestra el inventario.
  7. La contraseña se guarda con hash (bcrypt) y nunca se muestra.

---

### HU-02: Registro y listado de vehículos
* **Trazabilidad:** `RF-02`, `RF-04`, `RN-01`, `RN-02`
* **Historia:** **Como** Encargado de inventario, **quiero** registrar vehículos y ver el listado, **para** mantener un inventario completo y sin duplicados.
* **Criterios de aceptación:**
  1. Se registran placa, marca, modelo, año, color, kilometraje, precio y estado (`Disponible` por defecto; también `Reservado` y `Vendido`).
  2. Todos los campos son obligatorios (vacío o solo espacios = faltante); si faltan varios se señalan todos a la vez.
  3. **Placa:** se recorta y se guarda en mayúsculas; exactamente 6 caracteres alfanuméricos. Es única sin distinguir mayúsculas de minúsculas (también protegida con índice único en la base de datos).
  4. **Límites:** año entre 1990 y año actual + 1 (enteros); kilometraje entero entre 0 y 9 999 999; precio mayor que 0, máximo 2 decimales y tope 9 999 999.99 (S/). Marca, modelo y color: hasta 30 caracteres, y los símbolos se muestran como texto (sin ejecutar HTML).
  5. Al guardar se muestra "Vehículo registrado correctamente" y aparece en el listado. El doble clic en "Guardar" no duplica el registro.
  6. El listado muestra todos los campos, del más reciente al más antiguo; sin vehículos muestra "No hay vehículos registrados".

---

### HU-03: Modificación y eliminación de vehículos
* **Trazabilidad:** `RF-03`, `RN-01`, `RN-02`, `RN-04`, `RN-05`
* **Historia:** **Como** Encargado de inventario, **quiero** modificar o eliminar un vehículo, **para** corregir errores y mantener el inventario vigente.
* **Criterios de aceptación:**
  1. Al elegir "Editar" se muestra el formulario con los datos actuales; se pueden cambiar todos los campos, incluido el estado, con las mismas validaciones de HU-02. Conservar la propia placa es válido; usar la de otro vehículo se rechaza.
  2. Un vehículo `Vendido` puede corregir sus datos, pero no volver a `Disponible` ni `Reservado`.
  3. Al guardar se muestra "Vehículo actualizado correctamente" y el listado refleja los cambios. Con ediciones simultáneas gana el último guardado.
  4. "Eliminar" pide confirmación; si se cancela, no se elimina. Al confirmar se elimina de forma definitiva y deja de aparecer en el listado.
  5. Un vehículo `Vendido` no se puede eliminar (el botón aparece deshabilitado y el servidor también lo rechaza) con el mensaje "No se puede eliminar un vehículo vendido".
  6. Si el vehículo ya no existe (eliminado en otra sesión, ID inválido en la URL) se muestra "El vehículo ya no existe", sin error técnico.
