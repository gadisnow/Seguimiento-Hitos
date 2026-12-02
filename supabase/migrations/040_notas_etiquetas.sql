-- ---------------------------------------------------------------------
-- 040_notas_etiquetas.sql
-- Una nota puede llevar varias etiquetas, igual que un tema: array de
-- { nombre, color } (mismo formato que temas.etiquetas, ver 006/007). Las
-- opciones salen del catalogo de etiquetas de la app.
-- ---------------------------------------------------------------------

alter table public.notas add column if not exists etiquetas jsonb not null default '[]'::jsonb;
