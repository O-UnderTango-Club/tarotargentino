/* Base PostgreSQL descartable para pruebas. No contacta a Supabase. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const { PGlite } = await import(process.env.TAROT_PGLITE || '@electric-sql/pglite');
const sql = await readFile(new URL('../supabase/migrations/20261222193000_comentarios_lectura.sql', import.meta.url), 'utf8');
const directorio = await mkdtemp(join(tmpdir(), 'comunidad-tarot-'));
let db = new PGlite(directorio);
await db.exec('create role anon; create role authenticated;');
await db.exec(sql);

const consulta = async (cadena, datos = []) => (await db.query(cadena, datos)).rows;
const enviar = async (nombre, comentario, web = '') =>
  (await consulta('select public.tarot_dejar_comentario($1,$2,$3) as respuesta', [nombre, comentario, web]))[0].respuesta;
const leer = (cursor = null) => consulta('select * from public.tarot_comentarios_publicados($1)', [cursor]);
const aprobar = () => db.exec("update tarot_comunidad.comentarios set estado = 'publicado' where estado = 'pendiente'");

if (process.argv.includes('--servir')) {
  // Sólo loopback. La aprobación de prueba ocurre por la entrada estándar del proceso.
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      let respuesta;
      if (req.method === 'GET' && url.pathname === '/tarot_comentarios_publicados') {
        respuesta = await leer(url.searchParams.get('p_antes'));
      } else if (req.method === 'POST' && url.pathname === '/tarot_dejar_comentario') {
        let cuerpo = '';
        for await (const chunk of req) cuerpo += chunk;
        const datos = JSON.parse(cuerpo);
        assert.deepEqual(Object.keys(datos).sort(), ['p_comentario','p_nombre','p_web']);
        respuesta = await enviar(datos.p_nombre, datos.p_comentario, datos.p_web);
      } else {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type':'application/json'}).end(JSON.stringify(respuesta));
    } catch {
      res.writeHead(400).end();
    }
  });
  server.listen(0, '127.0.0.1', () => console.log(server.address().port));
  const control = createInterface({input:process.stdin});
  for await (const orden of control) {
    if (orden !== 'aprobar') break;
    await aprobar();
    console.log('aprobado');
  }
  server.close();
} else {
  for (const rol of ['anon','authenticated']) {
    const [p] = await consulta(`select has_schema_privilege($1,'tarot_comunidad','usage') as usar,
      has_table_privilege($1,'tarot_comunidad.comentarios','select,insert,update,delete') as tabla,
      has_function_privilege($1,'public.tarot_comentarios_publicados(bigint)','execute') as leer,
      has_function_privilege($1,'public.tarot_dejar_comentario(text,text,text)','execute') as enviar`, [rol]);
    assert.deepEqual(p,{usar:false,tabla:false,leer:true,enviar:true});
  }
  await db.exec('set role anon');
  assert.deepEqual(await leer(), []);
  assert.equal(await enviar(' ', 'Texto de prueba'), 'revisar_datos');
  assert.equal(await enviar('L'.repeat(49), 'Texto de prueba'), 'revisar_datos');
  assert.equal(await enviar('Alias', 'A'.repeat(601)), 'revisar_datos');
  assert.equal(await enviar('Alias', '   '), 'revisar_datos');
  assert.equal(await enviar('Reserva', 'Texto de prueba', 'campo automático'), 'recibido');
  const muestra = 'Me acompañó mirar los colores & las hojas.';
  assert.equal(await enviar('  Hoja  ', muestra), 'recibido');
  assert.equal(await enviar('Hoja', muestra), 'recibido');
  assert.equal(await enviar('HOJA', 'Otra reflexión de prueba.'), 'esperar');
  assert.deepEqual(await leer(), []);
  await db.exec('reset role');
  assert.equal((await consulta('select count(*)::int as n from tarot_comunidad.comentarios'))[0].n,1);
  await aprobar();
  await db.close();
  db = new PGlite(directorio);
  await db.exec('set role anon');
  assert.deepEqual((await leer()).map(c => [c.nombre, c.comentario]), [['Hoja', muestra]]);
  const intentos = await Promise.all(Array.from({length:9}, (_, i) => enviar('Firma '+i, 'Observación de prueba.')));
  assert.equal(intentos.filter(v => v === 'recibido').length, 7);
  assert.equal(intentos.filter(v => v === 'esperar').length, 2);
  await db.exec("reset role; update tarot_comunidad.comentarios set estado='retirado' where nombre='Hoja'");
  assert.deepEqual(await leer(), []);
  await db.exec(`insert into tarot_comunidad.comentarios(nombre,comentario,estado,creado)
      select 'Alias '||n,'Nota del cuaderno','publicado',now()-interval '2 hours' from generate_series(1,74) n`);
  assert.equal(await enviar('Una firma nueva','Una prueba adicional.'), 'esperar');
  const pagina = await leer(), otra = await leer(pagina[9].id);
  assert.equal(pagina.length,11);
  assert.equal(otra.length,11);
  assert.equal(otra[0].id,pagina[10].id);
  console.log('OK PostgreSQL aislado: persistencia al reabrir, moderación, retirada, permisos, límites, duplicados y paginación.');
}
await db.close();
