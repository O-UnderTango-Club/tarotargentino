-- Espacio privado independiente de las métricas y del archivo histórico de comentarios.
create schema tarot_comunidad;
revoke all on schema tarot_comunidad from public, anon, authenticated;

create table tarot_comunidad.comentarios (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 1 and 48),
  comentario text not null check (char_length(comentario) between 3 and 600),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'publicado', 'retirado'))
);
create index comentarios_recientes on tarot_comunidad.comentarios (creado desc);
create index comentarios_visibles on tarot_comunidad.comentarios (id desc) where estado = 'publicado';
alter table tarot_comunidad.comentarios enable row level security;
revoke all on all tables in schema tarot_comunidad from public, anon, authenticated;
revoke all on all sequences in schema tarot_comunidad from public, anon, authenticated;

create function public.tarot_comentarios_publicados(p_antes bigint default null)
returns table (id bigint, nombre text, comentario text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.nombre, c.comentario
    from tarot_comunidad.comentarios as c
   where c.estado = 'publicado' and (p_antes is null or c.id < p_antes)
   order by c.id desc
   limit 11
$$;

create function public.tarot_dejar_comentario(p_nombre text, p_comentario text, p_web text default '')
returns text language plpgsql volatile security definer set search_path = ''
as $$
declare
  firma text;
  cuerpo text;
  ahora timestamptz;
begin
  if coalesce(p_web, '') <> '' then return 'recibido'; end if;
  if p_nombre is null or p_comentario is null
     or octet_length(p_nombre) > 256 or octet_length(p_comentario) > 3000 then
    return 'revisar_datos';
  end if;
  firma := btrim(p_nombre);
  cuerpo := btrim(replace(replace(p_comentario, E'\r\n', E'\n'), E'\r', E'\n'), E' \n\t');
  if char_length(firma) not between 1 and 48 or firma ~ '[[:cntrl:]]' or firma !~ '[^[:space:]]'
     or char_length(cuerpo) not between 3 and 600 or cuerpo !~ '[^[:space:]]'
     or replace(cuerpo, E'\n', '') ~ '[[:cntrl:]]' then
    return 'revisar_datos';
  end if;

  -- Serializa el límite incluso cuando llegan dos envíos al mismo tiempo.
  -- La cuota común sigue funcionando si cambia la firma. No se guarda IP ni cookie.
  perform pg_catalog.pg_advisory_xact_lock(63241158, 48119);
  ahora := clock_timestamp();
  if exists (select 1 from tarot_comunidad.comentarios c
              where c.creado >= ahora - interval '1 day' and lower(c.nombre) = lower(firma)
                and c.comentario = cuerpo) then
    return 'recibido';
  end if;
  if exists (select 1 from tarot_comunidad.comentarios c
              where c.creado >= ahora - interval '30 minutes' and lower(c.nombre) = lower(firma))
     or (select count(*) from tarot_comunidad.comentarios c where c.creado >= ahora - interval '5 minutes') >= 8
     or (select count(*) from tarot_comunidad.comentarios c where c.creado >= ahora - interval '1 day') >= 80 then
    return 'esperar';
  end if;
  insert into tarot_comunidad.comentarios (nombre, comentario) values (firma, cuerpo);
  return 'recibido';
end
$$;

revoke all on function public.tarot_comentarios_publicados(bigint) from public, anon, authenticated;
revoke all on function public.tarot_dejar_comentario(text, text, text) from public, anon, authenticated;
grant execute on function public.tarot_comentarios_publicados(bigint) to anon, authenticated;
grant execute on function public.tarot_dejar_comentario(text, text, text) to anon, authenticated;
