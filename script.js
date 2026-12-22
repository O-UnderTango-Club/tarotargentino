'use strict';

const $ = selector => document.querySelector(selector);
const BASE_PATH = '/tarot/';
const posiciones = ['Pasado', 'Presente', 'Futuro'];
const modos = {
  compas: {
    titulo: 'Consulta al compás',
    invitacion: 'Pensá en una pregunta puntual. Un arcano menor le da forma a lo que te preocupa. Un arcano mayor te ofrece un gesto para abordarlo.',
    accion: 'Girar el compás'
  },
  'tres-cartas': {
    titulo: 'Pasado, presente y futuro',
    invitacion: 'Traé una historia que quieras entender. Elegí tres cartas para mirar de dónde venís, dónde estás y qué camino podrías abrir.',
    accion: 'Desplegar las cartas'
  }
};

// Los observadores de estadísticas de la portada usan estas referencias y el orden histórico del mazo.
let cartasCache = null;
let cartaActual = null;
let carga = null;
let baraja = null;
let modo = null;
let turno = 0;
let fase = 'entrada';
let cartasRitual = [];
let seleccion = [];
let pausa = 0;

function descripcionCarta(carta) {
  return carta.texto || carta.descripcion || carta.nota;
}

function rutaProyecto(path) {
  if (/^(https?:)?\/\//i.test(path)) return path;
  return BASE_PATH + path.replace(/^\/+/, '');
}

function clasificar(cartas) {
  if (!Array.isArray(cartas)) throw new Error('Formato de baraja incorrecto.');
  const mayores = cartas.filter(c => !c.palo);
  const menores = cartas.filter(c => c.palo);
  const indices = new Set(mayores.map(c => c.numero));
  const palos = new Set(menores.map(c => c.palo + '-' + Compas.rango(c)));
  const faltanMayores = Compas.numeros.some((_, n) => !indices.has(n));
  const faltanMenores = Compas.palos.some(palo => Compas.rangos.some((_, n) => !palos.has(palo + '-' + (n + 1))));
  const sinLectura = cartas.some(c => {
    if (!c.nombre || !c.imagen) return true;
    if (c.edicion === 'expansion') return !c.palo || ![13, 14].includes(Compas.rango(c)) || !c.alt;
    return !c.nota && !(descripcionCarta(c) && c.hilo && c.gesto);
  });
  if (mayores.length !== 22 || menores.length !== 56 || faltanMayores || faltanMenores || sinLectura) {
    throw new Error('La baraja no reúne los 22 mayores y los 56 menores con sus lecturas.');
  }
  return { mayores, menores };
}

async function cargarCartas() {
  if (baraja) return baraja;
  if (!carga) {
    carga = fetch(BASE_PATH + 'cartas.json?v=compas-4').then(async respuesta => {
      if (!respuesta.ok) throw new Error('No se pudo abrir la baraja.');
      const cartas = await respuesta.json();
      baraja = clasificar(cartas);
      cartasCache = cartas;
      return baraja;
    }).finally(() => { carga = null; });
  }
  return carga;
}

function mezclarYTomar(cartas, cantidad) {
  const mezcla = [...cartas];
  for (let i = 0; i < cantidad; i++) {
    const j = i + Math.floor(Math.random() * (mezcla.length - i));
    [mezcla[i], mezcla[j]] = [mezcla[j], mezcla[i]];
  }
  return mezcla.slice(0, cantidad);
}

function elemento(tag, clase, texto) {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto) el.textContent = texto;
  return el;
}

function enfocar(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: 'instant', block: 'nearest' });
}

function limpiar() {
  turno++;
  window.clearTimeout(pausa);
  Compas.reiniciar();
  cartaActual = null;
  seleccion = [];
  cartasRitual = [];
  fase = 'entrada';
  for (const id of ['resultado','accionesLectura','apoyo','formError','preguntaLectura','leerCompas']) {
    const el = $('#' + id);
    if (!el.hidden) el.hidden = true;
  }
  Comentarios.cerrar();
  $('#preparar').hidden = false;
  $('#botonTirada').disabled = false;
  $('#pregunta').value = '';
  $('#preguntaLectura').textContent = '';
  $('#cartasResultado').replaceChildren();
  $('#ritualDeck').replaceChildren();
  $('#estadoLectura').textContent = '';
  $('#estadoCompartir').textContent = '';
  $('#marcasCompas').textContent = 'Desde el borde al centro · Mayor, rango y palo';
}

function portadaTres() {
  $('#pasoTres').textContent = 'Tres momentos de tu historia';
  for (const posicion of posiciones) {
    const sello = elemento('span', 'tiempo-previo', posicion);
    sello.setAttribute('aria-hidden','true');
    $('#ritualDeck').append(sello);
  }
}

function abrirRuta(inicial = false) {
  const destino = location.hash.slice(1);
  // Los enlaces al resultado y a la consulta humana conservan la lectura en curso.
  if (destino && destino !== 'inicio' && !Object.hasOwn(modos, destino)) return;
  const siguiente = Object.hasOwn(modos, destino) ? destino : null;
  if (modo === siguiente) return;
  limpiar();
  modo = siguiente;
  $('#inicio').hidden = Boolean(modo);
  if (!modo) {
    $('#ritual').hidden = true;
    if (!inicial) enfocar($('#titulo-principal'));
    return;
  }
  const datos = modos[modo];
  $('#ritualTitle').textContent = datos.titulo;
  $('#ritualHint').textContent = datos.invitacion;
  $('#botonTirada').textContent = datos.accion;
  $('#compas').hidden = modo !== 'compas';
  $('#tres-cartas').hidden = modo !== 'tres-cartas';
  if (modo === 'compas') Compas.construir();
  else portadaTres();
  $('#ritual').hidden = false;
  enfocar($('#ritualTitle'));
}

function textoPosicion(carta, indice) {
  if (carta.nota || carta.edicion === 'expansion') {
    const preguntas = [
      '¿En qué momento de tu historia reconocés esta imagen?',
      '¿Dónde aparece esta imagen en lo que estás viviendo hoy?',
      '¿Qué posibilidad te abre esta imagen para lo que viene?'
    ];
    const pregunta = modo === 'compas'
      ? 'Con respecto a tu consulta, ¿dónde reconocés este motivo?'
      : preguntas[indice];
    return (carta.nota || carta.alt) + ' ' + pregunta;
  }
  if (modo === 'compas') {
    return indice === 0
      ? 'Con respecto a tu consulta, esta carta pone el acento en ' + carta.hilo + '.'
      : 'Tomá la fuerza de este arquetipo para ' + carta.gesto + '.';
  }
  if (indice === 0) return 'En tu historia asoma ' + carta.hilo + '. ¿Qué experiencia de antes te ayuda a reconocer esa huella?';
  if (indice === 1) return 'Hoy podés mirar más de cerca ' + carta.hilo + '. Un gesto a tu alcance es ' + carta.gesto + '.';
  return 'Una posibilidad para lo que viene nace de ' + carta.hilo + '. Si te animaras a ' + carta.gesto + ', ¿qué podría cambiar?';
}

function mostrarCarta(carta, indice) {
  const titulo = modo === 'compas' ? ['De qué se trata', 'Cómo abordarlo'][indice] : posiciones[indice];
  const articulo = elemento('article', 'lamina-lectura');
  articulo.dataset.posicion = titulo;
  const figura = elemento('div', 'grabado');
  const img = elemento('img');
  // En la expansión, la descripción de la escena ya está en el párrafo de lectura.
  img.alt = carta.edicion !== 'expansion' && carta.alt ? carta.alt : 'Ilustración de ' + carta.nombre;
  img.decoding = 'async';
  img.addEventListener('error', () => {
    figura.replaceChildren(elemento('span', 'aviso-imagen', 'La ilustración no pudo cargarse.'));
  }, { once: true });
  img.src = rutaProyecto(carta.imagen);
  figura.append(img);
  const copia = elemento('div', 'texto-carta');
  const tipo = carta.palo
    ? 'Arcano menor · ' + carta.palo + ' · Rango ' + Compas.rango(carta)
    : 'Arcano mayor · ' + Compas.numeros[carta.numero];
  copia.append(elemento('p', 'lugar', titulo), elemento('h3', '', carta.nombre),
    elemento('p','tipo-carta', tipo), elemento('p','interpretacion', textoPosicion(carta, indice)));
  if (carta.edicion === 'expansion') {
    copia.append(elemento('p', 'edicion-carta', 'Expansión del mazo · Ilustración nueva.'));
  } else if (carta.edicion === 'reconstruccion') {
    copia.append(elemento('p', 'edicion-carta', 'Ilustración reconstruida a partir del diseño de Pablo.'));
  }
  if (carta.texto || carta.descripcion) {
    const detalle = elemento('details', 'texto-baraja');
    detalle.append(elemento('summary', '', 'Leer el texto de la carta'), elemento('p', '', descripcionCarta(carta)));
    const claves = carta.clave || carta.palabras_clave;
    if (claves) detalle.append(elemento('p', 'claves', claves));
    copia.append(detalle);
  }
  articulo.append(figura, copia);
  return articulo;
}

function revelar() {
  fase = 'leida';
  cartaActual = seleccion[0];
  const alCompas = modo === 'compas';
  $('#tituloResultado').textContent = alCompas ? 'Lo que marcó el compás' : 'Tu historia en tres cartas';
  $('#cartasResultado').replaceChildren(...seleccion.map(mostrarCarta));
  $('#cierreLectura').textContent = alCompas
    ? 'Volvé a tu pregunta. Al mirar estas dos cartas juntas, ¿qué gesto tiene sentido para vos?'
    : 'Recorré las tres cartas en orden. ¿Qué hilo viene de antes y qué parte de la historia podés escribir ahora?';
  $('#resultado').hidden = false;
  $('#accionesLectura').hidden = false;
  Comentarios.abrir();
  $('#apoyo').hidden = false;
  $('#estadoLectura').textContent = 'Lectura lista. ' + seleccion.map(c => c.nombre).join('. ') + '.';
  if (alCompas) {
    const [menor, mayor] = seleccion;
    $('#marcasCompas').textContent = 'Mayor ' + Compas.numeros[mayor.numero] + ' · ' +
      Compas.rangos[Compas.rango(menor) - 1] + ' de ' + menor.palo;
    $('#leerCompas').hidden = false;
    $('#leerCompas').focus({ preventScroll: true });
  } else enfocar($('#tituloResultado'));
}

function desplegar() {
  cartasRitual = mezclarYTomar(cartasCache, 7);
  const deck = $('#ritualDeck');
  deck.replaceChildren();
  cartasRitual.forEach((carta, index) => {
    const boton = elemento('button', 'ritual-card');
    boton.type = 'button';
    boton.setAttribute('aria-label', 'Elegir carta ' + (index + 1) + ' de 7');
    boton.style.setProperty('--delay', index * 35 + 'ms');
    const interior = elemento('span','ritual-card-inner');
    interior.setAttribute('aria-hidden','true');
    const dorso = elemento('span','ritual-card-back');
    dorso.append(elemento('span', '', '✦'));
    const frente = elemento('span','ritual-card-front');
    interior.append(dorso, frente);
    boton.append(interior);
    boton.addEventListener('click', () => {
      if (fase !== 'eligiendo' || boton.disabled) return;
      const posicion = posiciones[seleccion.length];
      seleccion.push(carta);
      boton.disabled = true;
      boton.classList.add('is-chosen');
      boton.setAttribute('aria-label', posicion + ' · ' + carta.nombre);
      const img = elemento('img');
      img.alt = '';
      img.src = rutaProyecto(carta.imagen);
      frente.append(img);
      if (seleccion.length === 3) {
        fase = 'revelando';
        [...deck.children].forEach(b => { b.disabled = true; });
        $('#pasoTres').textContent = 'Las tres cartas están sobre la mesa.';
        const actual = turno;
        const espera = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 560;
        pausa = window.setTimeout(() => { if (turno === actual) revelar(); }, espera);
        return;
      }
      $('#pasoTres').textContent = posiciones[seleccion.length] + ' · Elegí otra carta';
      $('#estadoLectura').textContent = posicion + ' · ' + carta.nombre + '. ' + $('#pasoTres').textContent;
      enfocar(deck.querySelector('button:enabled'));
    });
    deck.append(boton);
  });
  fase = 'eligiendo';
  $('#pasoTres').textContent = 'Pasado · Elegí la primera carta';
  $('#estadoLectura').textContent = $('#pasoTres').textContent;
  enfocar(deck.firstElementChild);
}

async function prepararRitual() {
  if (fase !== 'entrada' || !modo) return;
  const actual = turno;
  fase = 'preparando';
  const boton = $('#botonTirada');
  boton.disabled = true;
  boton.textContent = 'Preparando…';
  $('#formError').hidden = true;
  try {
    const mazo = await cargarCartas();
    if (actual !== turno) return;
    const pregunta = $('#pregunta').value.trim();
    $('#preparar').hidden = true;
    if (pregunta) {
      $('#preguntaLectura').textContent = 'Tu pregunta · ' + pregunta;
      $('#preguntaLectura').hidden = false;
    }
    if (modo === 'tres-cartas') {
      desplegar();
      return;
    }
    const elegir = lista => lista[Math.floor(Math.random() * lista.length)];
    seleccion = [elegir(mazo.menores), elegir(mazo.mayores)];
    fase = 'girando';
    $('#estadoLectura').textContent = 'El compás está girando.';
    $('#compas').scrollIntoView({ behavior: 'instant', block: 'nearest' });
    await Compas.girar(...seleccion);
    if (actual === turno) revelar();
  } catch (error) {
    if (actual !== turno) return;
    fase = 'entrada';
    $('#preparar').hidden = false;
    boton.disabled = false;
    boton.textContent = modos[modo].accion;
    $('#formError').textContent = 'No pudimos abrir la baraja. Probá de nuevo en un momento.';
    $('#formError').hidden = false;
    console.error('No se pudo preparar la lectura.', error);
  }
}

async function compartir() {
  if (fase !== 'leida') return;
  const actual = turno;
  const texto = modos[modo].titulo + ' · ' + seleccion.map(c => c.nombre).join(' · ');
  const url = location.origin + '/#' + modo;
  try {
    if (navigator.share) await navigator.share({ title: 'Tarot Argentino', text: texto, url });
    else {
      await navigator.clipboard.writeText(texto + ' ' + url);
      if (actual === turno) $('#estadoCompartir').textContent = 'Cartas y enlace copiados.';
    }
  } catch (error) {
    if (actual === turno && error.name !== 'AbortError') {
      $('#estadoCompartir').textContent = 'Podés copiar este enlace. ' + url;
    }
  }
}

window.addEventListener('hashchange', () => abrirRuta());
document.addEventListener('DOMContentLoaded', () => {
  if (!['tarotargentino.ar', 'www.tarotargentino.ar'].includes(location.hostname)) $('#taPrefs').hidden = true;
  $('#botonTirada').addEventListener('click', prepararRitual);
  $('#pregunta').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); prepararRitual(); }
  });
  $('#shareButton').addEventListener('click', compartir);
  $('#resetButton').addEventListener('click', () => { location.hash = 'inicio'; });
  $('#leerCompas').addEventListener('click', () => enfocar($('#tituloResultado')));
  abrirRuta(true);
});
