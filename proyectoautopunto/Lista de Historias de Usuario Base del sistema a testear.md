# Historias de Usuario — AutoPunto: Inventario de Autos

**Versión:** 1.1 · **Fecha:** 15/12/2026
**Documento base:** `Lista de requerimientos del sistema a testear.md`

**Definition of Done:** requiere inicio de sesión (excepto HU-01), valida los datos en pantalla y en servidor, y muestra mensajes claros de error y éxito.

---

### HU-01: Inicio de sesión
* **Trazabilidad:** `RF-01`, `RNF-01`, `RNF-02`, `RNF-04`, `RN-03`
* **Historia:** **Como** Encargado de inventario, **quiero** iniciar sesión con mi usuario y contraseña, **para** acceder de forma segura al inventario de vehículos.
* **Criterios de aceptación:**
  * Con credenciales válidas se accede al inventario y se muestra el nombre del usuario.
  * Con usuario o contraseña incorrectos se muestra un mensaje genérico ("Usuario o contraseña incorrectos") sin indicar cuál falló.
  * Usuario y contraseña son obligatorios; si falta alguno se muestra un mensaje de campo requerido.
  * Tras 3 intentos fallidos consecutivos el usuario se bloquea 5 minutos y se informa del bloqueo.
  * Sin sesión iniciada, cualquier pantalla del inventario redirige al login.
  * Al cerrar sesión se invalida la sesión y el botón "atrás" del navegador no muestra el inventario.
  * La contraseña se guarda cifrada y no se muestra en pantalla.

### HU-02: Registro de vehículos
* **Trazabilidad:** `RF-02`, `RF-04`, `RN-01`, `RN-02`
* **Historia:** **Como** Encargado de inventario, **quiero** registrar un vehículo con sus datos, **para** mantener el inventario completo y actualizado.
* **Criterios de aceptación:**
  * Se registra placa, marca, modelo, año, color, kilometraje, precio y estado.
  * El estado inicial por defecto es `Disponible`.
  * Todos los campos son obligatorios; si falta alguno se indica cuál.
  * La placa debe ser única: si ya existe se rechaza el registro con un mensaje claro (sin distinguir mayúsculas de minúsculas).
  * Año entre 1990 y el año actual + 1; kilometraje ≥ 0; precio > 0.
  * Al guardar con éxito se muestra un mensaje de confirmación y el vehículo aparece en el listado del inventario.

### HU-03: Modificación y eliminación de vehículos
* **Trazabilidad:** `RF-03`, `RF-04`, `RN-01`, `RN-02`, `RN-04`, `RN-05`
* **Historia:** **Como** Encargado de inventario, **quiero** modificar los datos de un vehículo o eliminarlo, **para** corregir errores y mantener el inventario vigente.
* **Criterios de aceptación:**
  * Al elegir un vehículo del listado se muestra su formulario con los datos actuales.
  * Se pueden modificar todos los campos, incluido el estado (`Disponible`, `Reservado`, `Vendido`), con las mismas validaciones del registro.
  * Si se cambia la placa a una ya usada por otro vehículo, se rechaza el cambio; conservar la propia placa sí es válido.
  * Al guardar con éxito se muestra confirmación y el listado refleja los cambios.
  * Eliminar solicita confirmación; si el usuario cancela, el vehículo no se elimina.
  * Al confirmar, el vehículo se elimina de forma definitiva y deja de aparecer en el listado.
  * No se permite eliminar un vehículo `Vendido`; se muestra un mensaje explicando el motivo.
  * Si el vehículo ya no existe (por ejemplo, eliminado en otra sesión), se informa con un mensaje claro y no se produce un error.
