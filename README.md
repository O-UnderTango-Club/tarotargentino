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

La baraja sortea 22 mayores y 56 menores. Se conservan las ilustraciones, textos y el orden histórico de los primeros 37 registros. Para los demás menores se cotejaron las láminas del mazo de Pablo con su [cuaderno Tarot Argento](https://docs.google.com/document/d/1GQCo0KPQh6KE6MsyT3pbw1p1tvRlKXoX81zhCJU6dpQ/edit). Las nuevas imágenes WebP conservan el cuadro completo.

| Palo | Láminas históricas conservadas o recuperadas | Reconstrucción | Expansión de esta edición |
| --- | --- | --- | --- |
| Bastos | 1–4 y 6–12 | 5 | 13 y 14 |
| Copas | 1–12 | — | 13 y 14 |
| Espadas | 1–12 | — | 13 y 14 |
| Oros | 1–12 | — | 13 y 14 |

Las 78 cartas tienen ilustración. Los 22 mayores y 47 menores conservan el arte histórico. El 8 de Bastos muestra el maracuyá y el 7, la acacia del cuaderno. El 12 de Bastos es el cacique guaraní, el 5 de Espadas representa el costo de la victoria y el 12 de Oros conserva el Rey del Truco.

Para el 5 de Bastos se reconstruyó la consigna que aprobó Pablo en 2024, un único cardón de cinco ramas espinosas en una maceta pequeña. La lectura conserva su apunte «Competencia. Cactus andinos.».

La lista histórica de cada palo llega al 12. Las ocho figuras de rangos 13 y 14 amplían el mazo para esta edición. Se reconocen al pie de su lectura por la leyenda «Expansión del mazo». Cada una tiene una escena propia y una pregunta abierta según su posición. Las descripciones de las escenas son editoriales. El cuaderno del autor llega al rango 12. [Ver las láminas y las consignas de ilustración](docs/laminas-de-esta-edicion.md).

La pregunta se queda en el navegador. Compartir incluye los nombres de las cartas y el enlace de la modalidad. Al pie de ambas lecturas se puede conversar por WhatsApp, dejar un comentario y colaborar mediante Mercado Pago.

## Moderar los comentarios

Desde el editor de tablas del proyecto Supabase del sitio, elegí el esquema `tarot_comunidad`, abrí `comentarios` y filtrá por `estado = pendiente`. Leé la firma y el comentario. Cambiá el estado a `publicado` para mostrarlo en el cuaderno o a `retirado` para ocultarlo. También podés retirar uno publicado. La próxima carga refleja el cambio.

La migración está en `supabase/migrations/20261222194237_comentarios_lectura.sql`. La tabla es privada. Dos funciones permiten enviar a revisión y leer los aprobados. El formulario únicamente transmite firma, comentario y un campo señuelo contra spam. Hay límites por firma y por volumen total. No se guardan correos, direcciones IP ni preguntas de tarot en esta tabla.

## Verificación

`python docs/pruebas_lecturas.py` recorre la portada, el compás, los tres tiempos, las láminas, el teclado y el consentimiento con Playwright y Chromium. Para probar también el envío desde dos navegadores contra PostgreSQL local, indicá en `TAROT_PGLITE` la ruta al módulo de pruebas `@electric-sql/pglite/dist/index.js`. Con esa misma variable, `node docs/pruebas_comentarios.mjs` verifica persistencia, aprobación, retirada, cuotas y permisos en una base descartable. PGlite se usa sólo durante estas pruebas.
