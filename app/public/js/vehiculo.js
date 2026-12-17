(async function () {
  'use strict';

  const A = window.AutoPunto;
  const V = window.Validacion;
  const CAMPOS = ['placa', 'marca', 'modelo', 'anio', 'color', 'kilometraje', 'precio', 'estado'];

  const form = document.getElementById('form-vehiculo');
  const alerta = document.getElementById('alerta');
  const boton = document.getElementById('btn-guardar');
  const titulo = document.getElementById('titulo');
  const selEstado = document.getElementById('estado');
  const notaVendido = document.getElementById('nota-vendido');

  const coincidencia = window.location.pathname.match(/^\/vehiculos\/([^/]+)\/editar\/?$/);
  const modoEdicion = Boolean(coincidencia);
  const id = coincidencia ? coincidencia[1] : null;
  let estadoOriginal = null;
  let enviando = false;

  document.getElementById('ayuda-anio').textContent =
    'Entre ' + V.ANIO_MIN + ' y ' + (new Date().getFullYear() + 1) + '.';

  const sesion = await A.iniciarPaginaProtegida();
  if (!sesion) return;

  if (modoEdicion) {
    titulo.textContent = 'Editar vehículo';
    document.title = 'Editar vehículo · AutoPunto';
    boton.textContent = 'Guardar cambios';

    const r = await A.api('GET', '/api/vehiculos/' + encodeURIComponent(id));
    if (r.status === 401) return A.irAlLogin();
    if (r.status !== 200) return mostrarNoExiste(r.data.message);
    rellenar(r.data.vehiculo);
  }
  form.hidden = false;
  form.elements.placa.focus();

  function mostrarNoExiste(mensaje) {
    form.hidden = true;
    A.mostrarAlerta(alerta, 'error', mensaje || 'El vehículo ya no existe');
  }

  function rellenar(v) {
    CAMPOS.forEach(function (c) {
      form.elements[c].value = c === 'precio' ? Number(v.precio).toFixed(2) : String(v[c]);
    });
    estadoOriginal = v.estado;
    if (estadoOriginal === 'Vendido') {
      Array.prototype.forEach.call(selEstado.options, function (op) {
        op.disabled = op.value !== 'Vendido';
      });
      notaVendido.hidden = false;
    }
  }

  function limpiarErrores() {
    CAMPOS.forEach(function (c) {
      document.getElementById('error-' + c).textContent = '';
      form.elements[c].removeAttribute('aria-invalid');
    });
  }

  function mostrarErrores(errores) {
    let primero = null;
    CAMPOS.forEach(function (c) {
      if (errores[c]) {
        document.getElementById('error-' + c).textContent = errores[c];
        form.elements[c].setAttribute('aria-invalid', 'true');
        if (!primero) primero = form.elements[c];
      }
    });
    return primero;
  }

  form.elements.placa.addEventListener('blur', function () {
    this.value = this.value.trim().toUpperCase();
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (enviando) return; // evita doble envío
    limpiarErrores();
    A.ocultarAlerta(alerta);

    const datos = {};
    CAMPOS.forEach(function (c) { datos[c] = form.elements[c].value; });

    const errores = V.validarVehiculo(datos).errores;
    if (estadoOriginal === 'Vendido' && datos.estado !== 'Vendido' && !errores.estado) {
      errores.estado = V.MENSAJES.vendido;
    }
    if (Object.keys(errores).length) {
      const primero = mostrarErrores(errores);
      A.mostrarAlerta(alerta, 'error', 'Revise los campos marcados');
      if (primero) primero.focus();
      return;
    }

    enviando = true;
    boton.disabled = true;
    const textoBoton = boton.textContent;
    boton.textContent = 'Guardando…';

    const r = modoEdicion
      ? await A.api('PUT', '/api/vehiculos/' + encodeURIComponent(id), datos)
      : await A.api('POST', '/api/vehiculos', datos);

    if (r.status === 401) return A.irAlLogin();
    if (r.status === 200 || r.status === 201) {
      A.guardarFlash(r.data.message);
      window.location.assign('/inventario');
      return;
    }

    enviando = false;
    boton.disabled = false;
    boton.textContent = textoBoton;

    if (r.status === 404) return mostrarNoExiste(r.data.message);
    if (r.data.errores) mostrarErrores(r.data.errores);
    A.mostrarAlerta(alerta, 'error', r.data.message || 'No se pudo guardar el vehículo');
  });
})();
