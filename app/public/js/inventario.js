(async function () {
  'use strict';

  const A = window.AutoPunto;
  const alerta = document.getElementById('alerta');
  const tabla = document.getElementById('tabla');
  const cuerpo = document.getElementById('cuerpo-tabla');
  const vacio = document.getElementById('sin-vehiculos');
  const cargando = document.getElementById('cargando');

  const sesion = await A.iniciarPaginaProtegida();
  if (!sesion) return;

  const flash = A.leerFlash();
  if (flash) A.mostrarAlerta(alerta, 'exito', flash);

  await cargar();

  async function cargar() {
    const r = await A.api('GET', '/api/vehiculos');
    cargando.hidden = true;
    if (r.status === 401) return A.irAlLogin();
    if (r.status !== 200) {
      A.mostrarAlerta(alerta, 'error', r.data.message || 'No se pudo cargar el inventario');
      return;
    }
    pintar(r.data.vehiculos);
  }

  // Todo el contenido se inserta con textContent: los símbolos se muestran como texto.
  function celda(etiqueta, texto, clase) {
    const td = document.createElement('td');
    td.dataset.label = etiqueta;
    td.textContent = texto;
    if (clase) td.className = clase;
    return td;
  }

  function pintar(lista) {
    cuerpo.replaceChildren();
    vacio.hidden = lista.length > 0;
    tabla.hidden = lista.length === 0;

    lista.forEach(function (v) {
      const tr = document.createElement('tr');
      tr.dataset.id = v.id;

      tr.append(
        celda('Placa', v.placa, 'placa'),
        celda('Marca', v.marca),
        celda('Modelo', v.modelo),
        celda('Año', v.anio),
        celda('Color', v.color),
        celda('Kilometraje', A.formatearKm(v.kilometraje), 'num'),
        celda('Precio (S/)', A.formatearPrecio(v.precio), 'num')
      );

      const tdEstado = celda('Estado', '');
      const insignia = document.createElement('span');
      insignia.className = 'insignia insignia-' + v.estado.toLowerCase();
      insignia.textContent = v.estado;
      tdEstado.append(insignia);
      tr.append(tdEstado);

      const tdAcciones = celda('Acciones', '', 'acciones');
      const editar = document.createElement('a');
      editar.href = '/vehiculos/' + v.id + '/editar';
      editar.className = 'boton boton-secundario boton-chico';
      editar.textContent = 'Editar';

      const eliminar = document.createElement('button');
      eliminar.type = 'button';
      eliminar.className = 'boton boton-peligro boton-chico';
      eliminar.textContent = 'Eliminar';
      eliminar.dataset.accion = 'eliminar';
      eliminar.dataset.id = v.id;
      eliminar.dataset.placa = v.placa;
      if (v.estado === 'Vendido') {
        eliminar.disabled = true;
        eliminar.title = 'No se puede eliminar un vehículo vendido';
      }

      const grupo = document.createElement('div');
      grupo.className = 'grupo-acciones';
      grupo.append(editar, eliminar);
      tdAcciones.append(grupo);
      tr.append(tdAcciones);
      cuerpo.append(tr);
    });
  }

  cuerpo.addEventListener('click', async function (e) {
    const boton = e.target.closest('button[data-accion="eliminar"]');
    if (!boton || boton.disabled) return;

    const placa = boton.dataset.placa;
    const confirmado = window.confirm(
      '¿Desea eliminar el vehículo con placa ' + placa + '?\nEsta acción es definitiva y no se puede deshacer.'
    );
    if (!confirmado) return;

    boton.disabled = true;
    const r = await A.api('DELETE', '/api/vehiculos/' + boton.dataset.id);
    if (r.status === 401) return A.irAlLogin();
    if (r.status === 200) A.mostrarAlerta(alerta, 'exito', r.data.message);
    else A.mostrarAlerta(alerta, 'error', r.data.message || 'No se pudo eliminar el vehículo');
    await cargar();
  });
})();
