/* Utilidades comunes del navegador. */
(function () {
  'use strict';

  const CLAVE_FLASH = 'autopunto.flash';

  async function api(metodo, url, cuerpo) {
    const opciones = {
      method: metodo,
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
    };
    if (cuerpo !== undefined) {
      opciones.headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(cuerpo);
    }
    let respuesta;
    try {
      respuesta = await fetch(url, opciones);
    } catch (e) {
      return {
        status: 0,
        data: { message: 'No se pudo conectar con el servidor. Verifique su conexión e intente nuevamente.' },
      };
    }
    let data = {};
    try {
      data = await respuesta.json();
    } catch (e) {
      data = {};
    }
    return { status: respuesta.status, data: data };
  }

  function irAlLogin() {
    window.location.replace('/login');
  }

  function mostrarAlerta(el, tipo, texto) {
    el.textContent = texto;
    el.className = 'alerta alerta-' + tipo;
    el.hidden = !texto;
    if (texto) el.focus();
  }

  function ocultarAlerta(el) {
    el.textContent = '';
    el.hidden = true;
  }

  function guardarFlash(texto) {
    try { sessionStorage.setItem(CLAVE_FLASH, texto); } catch (e) { /* sin almacenamiento */ }
  }

  function leerFlash() {
    try {
      const texto = sessionStorage.getItem(CLAVE_FLASH);
      sessionStorage.removeItem(CLAVE_FLASH);
      return texto;
    } catch (e) {
      return null;
    }
  }

  // Evita que el botón "atrás" muestre una página en caché tras cerrar sesión.
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) window.location.reload();
  });

  async function iniciarPaginaProtegida() {
    const r = await api('GET', '/api/me');
    if (r.status !== 200) {
      irAlLogin();
      return null;
    }
    document.getElementById('nombre-usuario').textContent = r.data.usuario;
    const salir = document.getElementById('btn-salir');
    salir.addEventListener('click', async function () {
      salir.disabled = true;
      await api('POST', '/api/logout');
      irAlLogin();
    });
    return r.data;
  }

  function formatearPrecio(n) {
    return Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatearKm(n) {
    return Number(n).toLocaleString('es-PE') + ' km';
  }

  window.AutoPunto = {
    api: api,
    irAlLogin: irAlLogin,
    mostrarAlerta: mostrarAlerta,
    ocultarAlerta: ocultarAlerta,
    guardarFlash: guardarFlash,
    leerFlash: leerFlash,
    iniciarPaginaProtegida: iniciarPaginaProtegida,
    formatearPrecio: formatearPrecio,
    formatearKm: formatearKm,
  };
})();
