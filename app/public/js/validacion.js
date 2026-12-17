/*
 * Reglas de validación compartidas entre el navegador y el servidor (RN-01, RN-02).
 * El servidor siempre vuelve a validar: la validación del navegador es solo ayuda al usuario.
 */
(function (raiz) {
  'use strict';

  const ESTADOS = ['Disponible', 'Reservado', 'Vendido'];
  const ANIO_MIN = 1990;
  const KM_MAX = 9999999;
  const PRECIO_MAX = 9999999.99;
  const TEXTO_MAX = 30;

  const MENSAJES = {
    requerido: 'Campo requerido',
    placa: 'La placa debe tener exactamente 6 caracteres alfanuméricos (letras y números)',
    texto: `Máximo ${TEXTO_MAX} caracteres`,
    anio: (max) => `El año debe ser un número entero entre ${ANIO_MIN} y ${max}`,
    kilometraje: 'El kilometraje debe ser un número entero entre 0 y 9 999 999',
    precio: 'El precio debe ser mayor que 0, con máximo 2 decimales y hasta 9 999 999.99',
    estado: 'Seleccione un estado válido (Disponible, Reservado o Vendido)',
    vendido: 'Un vehículo vendido no puede volver a Disponible ni Reservado',
  };

  function texto(valor) {
    if (valor === undefined || valor === null) return '';
    if (typeof valor !== 'string' && typeof valor !== 'number') return '';
    return String(valor).trim();
  }

  function validarLogin(usuario, password) {
    const errores = {};
    if (!texto(usuario)) errores.usuario = MENSAJES.requerido;
    if (typeof password !== 'string' || !password.trim()) errores.password = MENSAJES.requerido;
    return Object.keys(errores).length ? errores : null;
  }

  /**
   * Valida y normaliza los datos de un vehículo.
   * @param {object} datos Valores recibidos (strings del formulario o JSON).
   * @param {object} [opciones] { anioActual, estadoPorDefecto }
   * @returns {{ valido: boolean, errores: object, valores: object }}
   */
  function validarVehiculo(datos, opciones) {
    const op = opciones || {};
    const anioActual = op.anioActual || new Date().getFullYear();
    const anioMax = anioActual + 1;
    const d = datos || {};
    const errores = {};
    const valores = {};

    // Placa: se recorta, se pasa a mayúsculas, 6 alfanuméricos.
    const placa = texto(d.placa).toUpperCase();
    if (!placa) errores.placa = MENSAJES.requerido;
    else if (!/^[A-Z0-9]{6}$/.test(placa)) errores.placa = MENSAJES.placa;
    valores.placa = placa;

    // Marca, modelo y color: obligatorios, hasta 30 caracteres.
    ['marca', 'modelo', 'color'].forEach(function (campo) {
      const valor = texto(d[campo]);
      if (!valor) errores[campo] = MENSAJES.requerido;
      else if (valor.length > TEXTO_MAX) errores[campo] = MENSAJES.texto;
      valores[campo] = valor;
    });

    // Año: entero entre 1990 y año actual + 1.
    const anio = texto(d.anio);
    if (!anio) errores.anio = MENSAJES.requerido;
    else if (!/^\d{1,4}$/.test(anio) || Number(anio) < ANIO_MIN || Number(anio) > anioMax) {
      errores.anio = MENSAJES.anio(anioMax);
    }
    valores.anio = Number(anio);

    // Kilometraje: entero entre 0 y 9 999 999.
    const km = texto(d.kilometraje);
    if (!km) errores.kilometraje = MENSAJES.requerido;
    else if (!/^\d{1,7}$/.test(km) || Number(km) > KM_MAX) errores.kilometraje = MENSAJES.kilometraje;
    valores.kilometraje = Number(km);

    // Precio: > 0, máximo 2 decimales, tope 9 999 999.99.
    const precio = texto(d.precio);
    if (!precio) errores.precio = MENSAJES.requerido;
    else if (!/^\d{1,7}(\.\d{1,2})?$/.test(precio) || Number(precio) <= 0 || Number(precio) > PRECIO_MAX) {
      errores.precio = MENSAJES.precio;
    }
    valores.precio = Number(precio);

    // Estado.
    let estado = texto(d.estado);
    if (!estado && op.estadoPorDefecto) estado = op.estadoPorDefecto;
    if (!estado) errores.estado = MENSAJES.requerido;
    else if (ESTADOS.indexOf(estado) === -1) errores.estado = MENSAJES.estado;
    valores.estado = estado;

    return { valido: Object.keys(errores).length === 0, errores: errores, valores: valores };
  }

  const api = {
    ESTADOS: ESTADOS,
    ANIO_MIN: ANIO_MIN,
    MENSAJES: MENSAJES,
    validarLogin: validarLogin,
    validarVehiculo: validarVehiculo,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Validacion = api;
})(this);
