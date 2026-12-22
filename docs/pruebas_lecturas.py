"""Pruebas de las lecturas. Ejecutar con Python, Playwright y Chromium instalados.

Desde la raíz: python docs/pruebas_lecturas.py
CHROMIUM_EXECUTABLE permite elegir un Chromium local. CAPTURAS_TAROT indica una
carpeta opcional de salida. La red se intercepta, incluidos WhatsApp y las métricas.
"""
import hashlib
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

RAIZ = Path(__file__).resolve().parents[1]
HOST = "tarotargentino.ar"
URL = "https://" + HOST + "/"
PRIVADA = "Pregunta de prueba <b>privada</b> & sin enviar"
CARTAS = json.loads((RAIZ / "cartas.json").read_text())
MENORES = [c for c in CARTAS if "palo" in c]
MAYORES = [c for c in CARTAS if "palo" not in c]
CAPTURAS = os.getenv("CAPTURAS_TAROT")


def foto(pagina, nombre):
    if CAPTURAS:
        pagina.screenshot(path=str(Path(CAPTURAS) / (nombre + ".png")), animations="disabled")


def preparar(navegador, ancho, reducido=False, fallar=False):
    ctx = navegador.new_context(viewport={"width": ancho, "height": 850},
                                reduced_motion="reduce" if reducido else "no-preference")
    envios, peticiones, errores = [], [], []
    fallos = [fallar]

    def servir(ruta):
        req = ruta.request
        url = urlsplit(req.url)
        peticiones.append(req.url + " " + (req.post_data or ""))
        if url.hostname != HOST:
            envios.append((url, req.post_data))
            ruta.fulfill(status=200, content_type="application/javascript" if url.path.endswith("/js") else "application/json",
                         body="" if url.path.endswith("/js") else "null")
            return
        nombre = url.path.removeprefix("/tarot/").lstrip("/") or "index.html"
        if nombre == "cartas.json" and fallos[0]:
            fallos[0] = False
            ruta.fulfill(status=503, body="Prueba de reintento")
            return
        if nombre not in {"index.html", "script.js", "compas.js", "cartas.json", "lecturas.css",
                          "ritual-v1.css", "style.css"} and not nombre.startswith("assets/"):
            raise AssertionError("Recurso inesperado " + nombre)
        archivo = RAIZ / nombre
        assert archivo.is_file(), nombre
        ruta.fulfill(path=str(archivo), content_type=mimetypes.guess_type(archivo.name)[0] or "application/octet-stream")

    ctx.route("**/*", servir)
    pag = ctx.new_page()
    pag.set_default_timeout(6000)
    pag.on("pageerror", lambda error: errores.append(str(error)))
    return ctx, pag, envios, peticiones, errores


def sin_desborde(pag):
    assert pag.evaluate("document.documentElement.scrollWidth <= innerWidth")


def verificar_marcas(pag):
    marcas = pag.evaluate("""() => {
      const rueda = document.querySelector('.rueda');
      return Array.from(rueda.querySelectorAll('.senalada')).map((sector, i) => {
        const p = new DOMPoint(0, -[157,110,63][i]);
        const c = p.matrixTransform(sector.getScreenCTM()).matrixTransform(rueda.getScreenCTM().inverse());
        return [Number(sector.dataset.sector), c.x, c.y];
      });
    }""")
    assert len(marcas) == 3 and all(abs(x) < .05 and y < 0 for _, x, y in marcas), marcas
    return [n for n, _, _ in marcas]


def recorrido(navegador, ancho, reducido=False):
    ctx, p, envios, peticiones, errores = preparar(navegador, ancho, reducido)
    p.goto(URL)
    expect(p.get_by_role("heading", level=1)).to_contain_text("Tarot Argentino")
    expect(p.locator("#taChoice")).to_be_visible()
    p.get_by_role("button", name="Rechazar").click()
    expect(p.locator("#apoyo")).to_be_hidden()
    sin_desborde(p)
    if ancho == 390:
        foto(p, "inicio-movil")
    link = p.get_by_role("link", name="Consulta al compás", exact=False)
    link.focus()
    p.keyboard.press("Enter")
    expect(p.locator("#ritualTitle")).to_be_focused()
    p.locator("#pregunta").fill(PRIVADA)
    # Fijamos únicamente los dos sorteos de este caso. Primero un menor, luego un mayor.
    im, ia = 27, 17
    p.evaluate("([m,a])=>{const valores=[m,a];const rnd=Math.random;Math.random=()=>valores.length?valores.shift():rnd();}",
               [(im + .3) / 56, (ia + .3) / 22])
    p.locator("#pregunta").press("Enter")
    if not reducido:
        p.wait_for_function("document.querySelector('.rueda').getAnimations({subtree:true}).length===3")
    expect(p.locator("#resultado")).to_be_visible()
    cartas = p.locator(".lamina-lectura")
    expect(cartas).to_have_count(2)
    for i, carta in enumerate([MENORES[im], MAYORES[ia]]):
        expect(cartas.nth(i).locator("h3")).to_have_text(carta["nombre"])
        expect(cartas.nth(i).locator(".interpretacion")).to_contain_text(carta["hilo" if i == 0 else "gesto"])
        cartas.nth(i).locator("summary").click()
        expect(cartas.nth(i).locator("details")).to_contain_text(carta.get("texto") or carta["descripcion"])
        assert p.locator(".grabado img").nth(i).evaluate("async i => {await i.decode();return i.naturalWidth>0}")
    c = MENORES[im]
    assert verificar_marcas(p) == [MAYORES[ia]["numero"], c.get("rango", c["numero"]) - 1,
                                    ["bastos", "copas", "espadas", "oros"].index(c["palo"])]
    expect(p.locator("#preguntaLectura")).to_have_text("Tu pregunta · " + PRIVADA)
    expect(p.locator("#preguntaLectura b")).to_have_count(0)
    sin_desborde(p)
    if ancho == 1365 or ancho == 390:
        p.locator("#ritual").scroll_into_view_if_needed()
        foto(p, "compas-" + str(ancho))
    # El contenido compartido sólo incluye el nombre de la modalidad, cartas y enlace.
    p.evaluate("Object.defineProperty(navigator,'share',{value:async d=>window.compartido=d, configurable:true})")
    p.locator("#shareButton").click()
    data = p.evaluate("window.compartido")
    assert data["url"] == URL + "#compas" and c["nombre"] in data["text"] and PRIVADA not in json.dumps(data)
    expect(p.locator("#supportLink")).to_have_attribute("href", "https://link.mercadopago.com.ar/tarotargentino")
    expect(p.get_by_role("link",name="Conversar por WhatsApp")).to_have_attribute("href", "https://wa.me/543757618270")
    p.locator("#resetButton").click()
    expect(p.locator("#inicio")).to_be_visible()
    expect(p.locator("#pregunta")).to_have_value("")
    expect(p.locator("#resultado")).to_be_hidden()
    expect(p.locator("#apoyo")).to_be_hidden()
    p.get_by_role("link",name="Pasado, presente y futuro",exact=False).click()
    p.locator("#botonTirada").click()
    expect(p.locator("#ritualDeck button")).to_have_count(7)
    for pos in ["Pasado", "Presente", "Futuro"]:
        expect(p.locator("#pasoTres")).to_contain_text(pos)
        p.keyboard.press("Space")
    expect(p.locator("#tituloResultado")).to_be_focused()
    expect(cartas).to_have_count(3)
    assert cartas.locator(".lugar").all_text_contents() == ["Pasado","Presente","Futuro"]
    assert len(set(cartas.locator("h3").all_text_contents())) == 3
    for i,marca in enumerate(["En tu historia", "Hoy podés", "Una posibilidad"]):
        expect(cartas.nth(i).locator(".interpretacion")).to_contain_text(marca)
        assert cartas.nth(i).locator("img").evaluate("async i=>{await i.decode();return i.naturalWidth>0}")
    sin_desborde(p)
    sin_pregunta = lambda texto: "privada" not in texto.lower()
    assert not envios and not errores, (envios, errores)
    assert all(map(sin_pregunta, peticiones)) and sin_pregunta(p.evaluate("JSON.stringify(localStorage)+JSON.stringify(sessionStorage)+location.href"))
    ctx.close()
    print("OK portada → dos modalidades, teclado, imágenes, enlaces, privacidad y reinicio", ancho, "px")


def casos_instrumento(navegador):
    ctx, p, _, _, errores = preparar(navegador, 1100, reducido=True)
    p.goto(URL + "#compas")
    p.locator("#taNo").click()
    cantidad = p.evaluate("""async () => {
      const mazo = await cargarCartas(), r = document.querySelector('.rueda');
      let n = 0;
      for (const menor of mazo.menores) for (const mayor of mazo.mayores) {
        Compas.reiniciar();
        await Compas.girar(menor,mayor);
        const esperado = [mayor.numero, Compas.rango(menor)-1, Compas.palos.indexOf(menor.palo)];
        const visibles = [...r.querySelectorAll('.senalada')];
        if (visibles.length !== 3) throw new Error('Cantidad de marcas');
        visibles.forEach((g,i) => {
          const v = new DOMPoint(0,-[157,110,63][i]).matrixTransform(g.getCTM()).matrixTransform(r.getCTM().inverse());
          if (+g.dataset.sector !== esperado[i] || Math.abs(v.x)>.05 || v.y>=0) throw new Error(menor.nombre+' / '+mayor.nombre);
        });
        n++;
      }
      return n;
    }""")
    assert cantidad == 1232 and not errores
    # El navegador debe renderizar 41 estampas distintas, incluidos los fragmentos del mismo SVG.
    estampas = [c for c in CARTAS if c.get("motivo")]
    p.set_content('<img id="prueba" width="180" height="250" alt="">')
    resultados = set()
    for c in estampas:
        p.locator("#prueba").evaluate("async (img,url)=>{img.src=url;await img.decode()}", URL + "tarot/" + c["imagen"])
        resultados.add(hashlib.sha256(p.locator("#prueba").screenshot()).hexdigest())
    assert len(resultados) == len(estampas) == 41
    ctx.close()
    print("OK 1.232 pares bajo el índice y 41 estampas visualmente distintas")


def consentimiento_y_cancelacion(navegador):
    ctx, p, envios, peticiones, errores = preparar(navegador, 900, fallar=True)
    p.goto(URL + "#compas")
    assert not envios
    p.locator("#taYes").click()
    p.wait_for_function("localStorage.taConsent==='yes'")
    p.locator("#pregunta").fill(PRIVADA)
    p.locator("#botonTirada").click()
    expect(p.locator("#formError")).to_be_visible()
    p.locator("#botonTirada").click()
    p.wait_for_function("document.querySelector('.rueda').getAnimations({subtree:true}).length===3")
    p.locator("#ritualCancel").click()
    expect(p.locator("#inicio")).to_be_visible()
    p.wait_for_timeout(2350)
    expect(p.locator("#accionesLectura")).to_be_hidden()
    p.get_by_role("link",name="Consulta al compás",exact=False).click()
    p.locator("#pregunta").fill(PRIVADA)
    p.locator("#botonTirada").click()
    expect(p.locator("#resultado")).to_be_visible()
    p.locator("#resetButton").click()
    expect(p.locator("#inicio")).to_be_visible()
    eventos = [json.loads(body) for url,body in envios if url.path.endswith("tarot_evento")]
    assert {"visita","inicio","cancelar","carta","reinicio"} <= {x["e"] for x in eventos}
    assert all(set(x)=={"i","v","n","e","f","s","c"} for x in eventos)
    assert all(1 <= x["c"] <= 78 for x in eventos if x["e"]=="carta")
    assert all("privada" not in s.lower() for s in peticiones)
    assert set(p.evaluate("Object.keys(localStorage)"))=={"taConsent","taBrowser"} and not errores
    p.locator("#taPrefs").click()
    p.locator("#taNo").click()
    expect(p.locator("#taChoice")).to_be_hidden()
    assert p.evaluate("localStorage.taConsent==='no' && !localStorage.taBrowser")
    ctx.close()
    print("OK reintento, cancelar durante el giro, eventos con permiso y revocación")


if __name__ == "__main__":
    assert len(MENORES) == 56 and len(MAYORES) == 22
    with sync_playwright() as playwright:
        navegador = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"))
        for ancho in (320,390,768,1365):
            recorrido(navegador, ancho, reducido=ancho in (320,768))
        casos_instrumento(navegador)
        consentimiento_y_cancelacion(navegador)
        navegador.close()
