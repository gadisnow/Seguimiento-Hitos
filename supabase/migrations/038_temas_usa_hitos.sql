-- ---------------------------------------------------------------------
-- 038_temas_usa_hitos.sql
-- Interruptor por tema "Este tema usa hitos": no todos los temas
-- necesitan desglosarse en hitos. Con usa_hitos = false la UI oculta la
-- seccion de hitos de ese tema (los hitos que tuviera NO se borran, solo
-- dejan de mostrarse y de generar alertas).
--
-- Default true para temas nuevos (mismo comportamiento que antes).
-- Backfill: los temas existentes sin ningun hito quedan en false.
-- ---------------------------------------------------------------------

alter table public.temas add column if not exists usa_hitos boolean not null default true;

update public.temas t
set usa_hitos = false
where not exists (
  select 1 from public.hitos h
  where h.tema_id = t.id and h.pizarra_id = t.pizarra_id
);
