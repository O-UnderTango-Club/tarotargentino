# Tarot Argentino

Sitio y producto digital de Tarot Argentino.

## Sitio

- Dominio histórico del proyecto: `tarotargentino.ar`
- La portada usa `index.html`, estilos CSS, `script.js`, `compas.js` y `cartas.json`. Los servicios PHP históricos siguen en el repositorio.

## Norte estratégico

La referencia de producto, crecimiento y autosustentabilidad está en:

- [`docs/NORTE_ESTRATEGICO.md`](docs/NORTE_ESTRATEGICO.md) — versión Markdown dentro del repositorio, con historial de cambios.
- [Google Doc vivo — Tarot Argentino: Norte estratégico y plan de autosustentabilidad](https://docs.google.com/document/d/1gC7Ed_qt6kbMVO-Ds88joDXj_P2iicrejBDiqcI04ZU/edit) — documento de trabajo editable.

Principio rector:

> **Primero damos valor. Después invitamos a sostenerlo.**

Embudo de producto:

**Llegar → consultar → emocionarse → volver o compartir → donar.**

## Lecturas de esta versión

- **Consulta al compás** (`/#compas`). Los tres anillos reúnen el número del arcano mayor, el rango del menor y su palo. El menor sitúa la pregunta y el mayor ofrece un gesto para abordarla.
- **Pasado, presente y futuro** (`/#tres-cartas`). Se eligen tres cartas distintas entre siete dorsos. Cada posición tiene su propia interpretación.

La baraja contiene 22 arcanos mayores y 56 menores. Las ilustraciones anteriores conviven con cuatro pliegos de estampas SVG originales. Cada carta tiene un hilo simbólico y un gesto concreto. El orden de los primeros 37 registros conserva su correspondencia con las estadísticas históricas.

La lectura ocurre en el navegador. Compartir incluye los nombres de las cartas y el enlace de la modalidad. La consulta humana abre WhatsApp, y el aporte voluntario aparece después de la lectura.

Las pruebas de selección, correspondencia, teclado, tamaños de pantalla, privacidad y consentimiento se ejecutan con `python docs/pruebas_lecturas.py` en un entorno de pruebas con Playwright y Chromium.
