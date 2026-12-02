-- ---------------------------------------------------------------------
-- 039_notas_varios_temas.sql
-- Una nota puede vincularse a VARIOS temas (antes, 035: uno solo en
-- notas.tema_id). Se guarda como array de ids de tema (text, igual que
-- temas.id 'T-001'), referencia blanda validada en la app -- mismo
-- criterio que tema_id en 035 (la PK de temas es compuesta y no admite
-- una FK simple con "on delete set null").
--
-- Backfill desde tema_id. tema_id queda por compatibilidad con la
-- version de produccion, pero la app de test ya no lo usa.
-- ---------------------------------------------------------------------

alter table public.notas add column if not exists tema_ids text[] not null default '{}';

update public.notas
set tema_ids = array[tema_id]
where tema_id is not null and cardinality(tema_ids) = 0;

create index if not exists notas_tema_ids_idx on public.notas using gin (tema_ids);
