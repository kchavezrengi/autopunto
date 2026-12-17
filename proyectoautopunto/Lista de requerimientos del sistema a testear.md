# Requerimientos — AutoPunto: Inventario de Autos

**Versión:** 1.1 · **Fecha:** 15/12/2026
**Tipo:** Aplicación web muy pequeña para el control de inventario de vehículos de una concesionaria (una sola sede).

## 1. Propósito

Registrar los vehículos del inventario y mantenerlos actualizados, con acceso restringido a usuarios autenticados.

## 2. Objetivos

- Que solo usuarios autorizados accedan al inventario.
- Tener un registro único y confiable de cada vehículo (sin placas duplicadas).
- Corregir datos o dar de baja un vehículo sin errores ni pérdidas accidentales.

## 3. Alcance

**Incluido:** inicio y cierre de sesión, registro de vehículos, modificación y eliminación de vehículos, listado del inventario.
**Fuera del alcance:** ventas y pagos, clientes, facturación, fotos de los vehículos, reportes, varias sedes, recuperación de contraseña, creación de usuarios desde la aplicación y aplicación móvil.

## 4. Actores

| Actor | Función |
| :--- | :--- |
| Encargado de inventario | Inicia sesión, registra vehículos y los modifica o elimina. |

> Los usuarios se cargan previamente en la base de datos (datos semilla); la aplicación no los crea.

## 5. Requerimientos funcionales

| ID | Requerimiento |
| :--- | :--- |
| RF-01 | Iniciar sesión con usuario y contraseña, y cerrar sesión. |
| RF-02 | Registrar un vehículo con placa, marca, modelo, año, color, kilometraje, precio y estado. |
| RF-03 | Modificar los datos de un vehículo registrado o eliminarlo del inventario. |
| RF-04 | Listar los vehículos del inventario (necesario para seleccionar el vehículo a modificar o eliminar). |

**Estados del vehículo:** `Disponible`, `Reservado`, `Vendido`. El estado inicial es `Disponible` y puede cambiarse al modificar el vehículo.

## 6. Requerimientos no funcionales

| ID | Requerimiento |
| :--- | :--- |
| RNF-01 | La contraseña se almacena cifrada (hash); nunca se muestra ni se guarda en texto plano. |
| RNF-02 | Las pantallas de inventario solo son accesibles con sesión iniciada; sin sesión se redirige al login. |
| RNF-03 | Interfaz simple, usable en computadora y celular. |
| RNF-04 | Los mensajes de error y de éxito son claros y no revelan datos internos (por ejemplo, no indican si falló el usuario o la contraseña). |

## 7. Reglas de negocio

| ID | Regla |
| :--- | :--- |
| RN-01 | La placa es única en el inventario (6 caracteres alfanuméricos, se guarda en mayúsculas). |
| RN-02 | Todos los campos del vehículo son obligatorios. Año entre 1990 y el año actual + 1; kilometraje ≥ 0; precio > 0 (en soles, S/). |
| RN-03 | Tras 3 intentos fallidos consecutivos de inicio de sesión, el usuario queda bloqueado 5 minutos. |
| RN-04 | Un vehículo en estado `Vendido` no puede eliminarse (se conserva como historial). |
| RN-05 | La eliminación requiere confirmación explícita del usuario y es definitiva. |

## 8. Datos y tecnología

- **Entidades:** `Usuario` (id, usuario, contraseña cifrada, intentos fallidos, bloqueado hasta), `Vehiculo` (id, placa, marca, modelo, año, color, kilometraje, precio, estado).
- **Tecnología:** HTML, Node.js (Express) y SQLite.
