(function () {
  'use strict';

  const A = window.AutoPunto;
  const form = document.getElementById('form-login');
  const alerta = document.getElementById('alerta');
  const boton = document.getElementById('btn-ingresar');
  const campos = ['usuario', 'password'];

  function limpiarErrores() {
    campos.forEach(function (c) {
      document.getElementById('error-' + c).textContent = '';
      form.elements[c].removeAttribute('aria-invalid');
    });
  }

  function mostrarErrores(errores) {
    let primero = null;
    campos.forEach(function (c) {
      if (errores[c]) {
        document.getElementById('error-' + c).textContent = errores[c];
        form.elements[c].setAttribute('aria-invalid', 'true');
        if (!primero) primero = form.elements[c];
      }
    });
    if (primero) primero.focus();
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (boton.disabled) return;
    limpiarErrores();
    A.ocultarAlerta(alerta);

    const usuario = form.elements.usuario.value;
    const password = form.elements.password.value;

    const errores = window.Validacion.validarLogin(usuario, password);
    if (errores) {
      mostrarErrores(errores);
      return;
    }

    boton.disabled = true;
    boton.textContent = 'Ingresando…';

    const r = await A.api('POST', '/api/login', { usuario: usuario.trim(), password: password });
    if (r.status === 200) {
      window.location.replace('/inventario');
      return;
    }

    boton.disabled = false;
    boton.textContent = 'Ingresar';
    form.elements.password.value = '';
    if (r.data.errores) mostrarErrores(r.data.errores);
    A.mostrarAlerta(alerta, 'error', r.data.message || 'No se pudo iniciar sesión');
  });
})();
