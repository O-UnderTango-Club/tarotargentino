'use strict';

const Comentarios = (() => {
  const base = 'https://titmbxbymfajgmidfabn.supabase.co/rest/v1/rpc/';
  const cabeceras = { apikey: 'sb_publishable_OpxG6iwd9fIZPbb9uiAuBg_VFtEyBlt' };
  const seccion = document.getElementById('comentarios');
  const form = document.getElementById('formComentario');
  const lista = document.getElementById('listaComentarios');
  const estadoLista = document.getElementById('estadoComentarios');
  const estadoEnvio = document.getElementById('estadoEnvio');
  const mas = document.getElementById('masComentarios');
  const enviar = document.getElementById('enviarComentario');
  const porPagina = 10;
  let cursor = null;
  let generacion = 0;
  let lectura;

  async function listar() {
    lectura?.abort();
    const controlador = new AbortController();
    lectura = controlador;
    mas.hidden = true;
    estadoLista.textContent = 'Abriendo el cuaderno…';
    try {
      const url = new URL('tarot_comentarios_publicados', base);
      if (cursor !== null) url.searchParams.set('p_antes', cursor);
      const r = await fetch(url, { headers: cabeceras, credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', signal: controlador.signal });
      if (!r.ok) throw new Error();
      const filas = await r.json();
      if (!Array.isArray(filas)) throw new Error();
      if (controlador.signal.aborted) return;
      for (const fila of filas.slice(0, porPagina)) {
        const li = document.createElement('li');
        const firma = document.createElement('strong');
        const cuerpo = document.createElement('p');
        firma.textContent = fila.nombre;
        cuerpo.textContent = fila.comentario;
        li.append(cuerpo, firma);
        lista.append(li);
        cursor = fila.id;
      }
      estadoLista.textContent = lista.childElementCount ? '' : 'Todavía no hay comentarios publicados.';
      mas.textContent = 'Leer más comentarios';
      mas.hidden = filas.length <= porPagina;
    } catch (e) {
      if (controlador.signal.aborted) return;
      estadoLista.textContent = 'No pudimos cargar los comentarios.';
      mas.textContent = 'Volver a cargar';
      mas.hidden = false;
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (enviar.disabled) return;
    const actual = generacion;
    enviar.disabled = true;
    estadoEnvio.textContent = 'Enviando…';
    const datos = {
      p_nombre: form.elements.nombre.value.trim(),
      p_comentario: form.elements.comentario.value.trim(),
      p_web: document.getElementById('webComentario').value
    };
    try {
      const r = await fetch(base + 'tarot_dejar_comentario', { method: 'POST',
        headers: { ...cabeceras, 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
        credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error();
      const respuesta = await r.json();
      if (generacion !== actual) return;
      if (respuesta === 'recibido') {
        form.reset();
        estadoEnvio.textContent = 'Gracias por dejar tus palabras. Recibimos tu comentario para revisión.';
      } else if (respuesta === 'esperar') {
        estadoEnvio.textContent = 'Llegaron varios comentarios. Probá más tarde.';
      } else if (respuesta === 'revisar_datos') {
        estadoEnvio.textContent = 'Revisá la firma (hasta 48 caracteres) y el comentario (entre 3 y 600).';
      } else throw new Error();
    } catch (e) {
      if (generacion === actual) estadoEnvio.textContent = 'No pudimos confirmar la recepción. Podés volver a intentar con el mismo texto.';
    } finally {
      if (generacion === actual) enviar.disabled = false;
    }
  });
  mas.addEventListener('click', listar);

  function cerrar() {
    generacion++;
    lectura?.abort();
    cursor = null;
    seccion.hidden = true;
    enviar.disabled = false;
    lista.replaceChildren();
    estadoLista.textContent = '';
    estadoEnvio.textContent = '';
    form.reset();
  }
  function abrir() {
    seccion.hidden = false;
    listar();
  }
  return { abrir, cerrar };
})();
