'use strict';

const Compas = (() => {
  const palos = ['bastos', 'copas', 'espadas', 'oros'];
  const numeros = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
  const rangos = ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Sota', 'Caballo', 'Reina', 'Rey'];
  const rango = carta => carta.rango ?? carta.numero;
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const planos = [
    { id: 'mayor', radio: 157, cantidad: 22, inicio: 8, vueltas: 1, sentido: 1, duracion: 2200 },
    { id: 'rango', radio: 110, cantidad: 14, inicio: -11, vueltas: 1, sentido: -1, duracion: 1760 },
    { id: 'palo', radio: 63, cantidad: 4, inicio: 22, vueltas: 1, sentido: 1, duracion: 1360 }
  ];
  let rueda;
  let anillos = [];
  let animaciones = [];

  function svg(tag, attrs, padre, texto) {
    const el = document.createElementNS(ns, tag);
    for (const [attr, valor] of Object.entries(attrs)) el.setAttribute(attr, valor);
    if (texto != null) el.textContent = texto;
    padre.append(el);
    return el;
  }

  // Una guarda de seis ondas, como el cauce que ciñe la rosa central.
  function guarda(radio, amplitud, lobulos, fase) {
    const puntos = [];
    for (let i = 0; i < 240; i++) {
      const a = i * Math.PI / 120;
      const r = radio + amplitud * Math.sin(lobulos * a + fase);
      puntos.push((r * Math.sin(a)).toFixed(2) + ',' + (-r * Math.cos(a)).toFixed(2));
    }
    return 'M' + puntos.join(' L') + ' Z';
  }

  function dibujarAnillo(plano) {
    const { id, radio, cantidad } = plano;
    const grupo = svg('g', { class: 'aro aro-' + id, 'data-anillo': id }, rueda);
    for (let i = 0; i < cantidad; i++) {
      const marca = svg('g', { transform: 'rotate(' + i * 360 / cantidad + ')', 'data-sector': i }, grupo);
      svg('path', { d: 'M0 ' + (-radio - 19) + 'v5', class: 'muesca' }, marca);
      if (id === 'palo') {
        svg('use', { href: '#sello-' + palos[i], transform: 'translate(0 ' + -radio + ')' }, marca);
      } else {
        const signosCorte = ['Sota', 'Cab.', 'Reina', 'Rey'];
        const texto = id === 'mayor' ? numeros[i] : (i < 10 ? rangos[i] : signosCorte[i - 10]);
        svg('text', { x: 0, y: -radio, dy: '.34em', 'text-anchor': 'middle' }, marca, texto);
        svg('circle', { cx: 0, cy: -radio + 15, r: id === 'mayor' ? 1.7 : 1.25 }, marca);
      }
    }
    return grupo;
  }

  function construir() {
    if (rueda) return;
    rueda = document.querySelector('.rueda');
    rueda.insertAdjacentHTML('beforeend', '<defs>' +
      '<radialGradient id="laton" cx="32%" cy="18%" r="95%"><stop stop-color="#f9dea0"/><stop offset=".46" stop-color="#d5ae70"/><stop offset=".8" stop-color="#b68a52"/><stop offset="1" stop-color="#82623d"/></radialGradient>' +
      '<linearGradient id="esmalte" x2=".9" y2="1"><stop stop-color="#294953"/><stop offset="1" stop-color="#11272e"/></linearGradient>' +
      '<g id="sello-bastos"><path d="M0 13Q-3 1 4-14 M0 4Q-12 2-11-6Q-4-6 0 2 M1-2Q3-12 13-11Q12-3 1-2"/></g>' +
      '<g id="sello-copas"><path d="M-10-10Q-10 2 0 4Q10 2 10-10Z M0 4V12 M-6 13H6 M-9-6Q0-3 9-6"/></g>' +
      '<g id="sello-espadas"><path d="M0-15L4-6L1 7H-1L-4-6Z M-8 6Q0 10 8 6 M0 9V15 M-3 15H3"/></g>' +
      '<g id="sello-oros"><circle r="11"/><circle r="8"/><path d="M0-6L2-2L6 0L2 2L0 6L-2 2L-6 0L-2-2Z"/></g></defs>');
    svg('circle', { r: 189, fill: '#152b32', stroke: '#baa377', 'stroke-width': 1 }, rueda);
    for (let i = 0; i < 88; i++) {
      svg('path', { d: i % 4 === 0 ? 'M0 -187v8' : 'M0 -185v3', transform: 'rotate(' + i * 360 / 88 + ')',
        stroke: '#d1b681', 'stroke-width': i % 4 === 0 ? 1.2 : .7 }, rueda);
    }
    for (const [r, fill] of [[178, 'url(#laton)'], [135, '#17333a'], [89, 'url(#laton)'], [37, 'url(#esmalte)']]) {
      svg('circle', { r, fill, stroke: '#d0b482', 'stroke-width': 1.3 }, rueda);
    }
    for (const r of [175, 137.5, 132, 92, 86.5, 39.5]) {
      svg('circle', { r, fill: 'none', stroke: r === 132 || r === 92 ? '#ae996f' : '#614c35', 'stroke-width': .8 }, rueda);
    }
    anillos = planos.map(dibujarAnillo);
    for (const fase of [0, Math.PI]) {
      svg('path', { d: guarda(25, 4.3, 6, fase), fill: 'none', stroke: '#cfb887', 'stroke-width': .85 }, rueda);
    }
    svg('path', { d: 'M0-19L3-4 15 0 3 3 0 18-3 3-15 0-3-4Z', fill: '#e0c282' }, rueda);
    svg('circle', { r: 3, fill: '#203741' }, rueda);
    // Tres índices fijos, situados entre bandas para no tapar los signos elegidos.
    for (const y of [-196, -140, -94]) {
      svg('path', { d: 'M-5 ' + y + 'h10l-5 9z', fill: '#f2d9a3', stroke: '#503c2f', 'stroke-width': 1 }, rueda);
    }
    svg('path', { d: 'M-10-197Q0-208 10-197', fill: 'none', stroke: '#c1a16e' }, rueda);
    reiniciar();
  }

  function reiniciar() {
    animaciones.forEach(animacion => animacion.cancel());
    animaciones = [];
    anillos.forEach((anillo, i) => {
      anillo.style.transform = 'rotate(' + planos[i].inicio + 'deg)';
      anillo.querySelector('.senalada')?.classList.remove('senalada');
    });
  }

  // Los índices se obtienen de las mismas dos cartas que se leen debajo del instrumento.
  async function girar(menor, mayor) {
    const indices = [mayor.numero, rango(menor) - 1, palos.indexOf(menor.palo)];
    const enCurso = [];
    anillos.forEach((el, i) => {
      const p = planos[i];
      const angulo = -indices[i] * 360 / p.cantidad;
      const avance = ((angulo - p.inicio) * p.sentido % 360 + 360) % 360;
      const fin = p.inicio + p.sentido * (360 * p.vueltas + avance);
      const transform = 'rotate(' + fin + 'deg)';
      el.style.transform = transform;
      if (!reducido.matches && el.animate) {
        enCurso.push(el.animate([{ transform: 'rotate(' + p.inicio + 'deg)' }, { transform }],
          { duration: p.duracion, easing: 'cubic-bezier(.28,.02,.13,1)' }));
      }
    });
    animaciones = enCurso;
    const estados = await Promise.allSettled(enCurso.map(a => a.finished));
    if (estados.some(e => e.status === 'rejected')) return;
    anillos.forEach((el, i) => el.children[indices[i]].classList.add('senalada'));
    animaciones = [];
  }

  reducido.addEventListener?.('change', e => {
    if (e.matches) animaciones.forEach(a => a.finish());
  });

  return { construir, girar, reiniciar, palos, numeros, rangos, rango };
})();
