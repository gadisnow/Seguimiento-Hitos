// Capa de datos. Toda lectura/escritura de datos principales pasa por aqui.
// La fuente de verdad es Supabase; la UI mantiene una copia en memoria para
// renderizar. RLS aplica los permisos del lado servidor.
import { supabase } from "./supabaseClient.js";
import { currentUserId, currentUserName } from "./authApi.js";
import * as M from "./mappers.js";
import DOMPurify from "dompurify";

function today() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function must({ error }) {
  if (error) throw error;
}

// Pizarra actualmente cargada. Fase 1 no tiene selector todavia: se resuelve
// a la primera pizarra visible por RLS en fetchInitialState(). Fase 2 la
// hara explicita via un selector de pizarras.
let currentPizarraId = null;
export function getCurrentPizarraId() { return currentPizarraId; }

// =====================================================================
// Carga inicial: arma el shape de estado que consume la UI actual.
// Si no se pasa pizarraId explicito (selector de pizarras, fase 2), se
// resuelve a la primera pizarra visible por RLS (comportamiento fase 1).
// =====================================================================
export async function fetchInitialState(pizarraId = null) {
  let pizarraRow = null;
  if (pizarraId) {
    const pizR = await supabase.from("pizarras").select("*").eq("id", pizarraId).maybeSingle();
    must(pizR);
    pizarraRow = pizR.data || null;
  } else {
    const pizR = await supabase.from("pizarras").select("*").order("created_at", { ascending: true }).limit(1);
    must(pizR);
    pizarraRow = (pizR.data || [])[0] || null;
  }
  currentPizarraId = pizarraRow ? pizarraRow.id : null;
  const pizarra = pizarraRow ? M.pizarraFromRow(pizarraRow) : null;

  const colR = await supabase.from("columnas").select("*").eq("pizarra_id", currentPizarraId).order("orden", { ascending: true });
  must(colR);
  const columnas = (colR.data || []).map(M.columnaFromRow);
  const columnaById = Object.fromEntries(columnas.map((c) => [c.id, c]));

  // hitos/comentarios/activity_log/documentos se filtran tambien por
  // pizarra_id (no solo se atan por tema_id/hito_id en memoria mas abajo):
  // ahora que esos ids son unicos por pizarra y no en toda la tabla, un
  // usuario con acceso a mas de un tablero podia traer del servidor filas
  // de OTRO tablero con el mismo codigo de tema/hito y el join por texto
  // (temaById[h.tema_id]) las pegaba igual, mezclando datos entre tableros.
  const [temasR, hitosR, expR, respR, comR, actR, docR, profR, etqR, notR, notGrR] = await Promise.all([
    supabase.from("temas").select("*").eq("pizarra_id", currentPizarraId).order("orden", { ascending: true, nullsFirst: false }).order("id"),
    supabase.from("hitos").select("*").eq("pizarra_id", currentPizarraId).order("orden", { ascending: true, nullsFirst: false }).order("id"),
    supabase.from("expedientes").select("*").eq("pizarra_id", currentPizarraId).order("numero"),
    supabase.from("responsables").select("*").eq("pizarra_id", currentPizarraId).order("nombre"),
    supabase.from("comentarios").select("*").eq("pizarra_id", currentPizarraId).order("created_at", { ascending: true }),
    fetchHistorial(currentPizarraId),
    supabase.from("documentos").select("*").eq("pizarra_id", currentPizarraId).order("created_at", { ascending: true }),
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("etiquetas").select("*").eq("pizarra_id", currentPizarraId).order("orden", { ascending: true, nullsFirst: false }).order("nombre"),
    supabase.from("notas").select("*").eq("pizarra_id", currentPizarraId).order("updated_at", { ascending: false }),
    supabase.from("notas_grupos").select("*").eq("pizarra_id", currentPizarraId).order("nombre")
  ]);
  for (const r of [temasR, hitosR, expR, respR, comR, actR, docR, profR, etqR, notR, notGrR]) must(r);

  const temas = (temasR.data || []).map((r) => M.temaFromRow(r, columnaById));
  const temaById = Object.fromEntries(temas.map((t) => [t.id, t]));

  (hitosR.data || []).forEach((h) => {
    const t = temaById[h.tema_id];
    if (t) t.hitos.push(M.hitoFromRow(h));
  });
  (comR.data || []).forEach((c) => {
    const t = temaById[c.tema_id];
    if (t) t.comentarios.push(M.comentarioFromRow(c));
  });
  (actR.data || []).forEach((a) => {
    const t = temaById[a.tema_id];
    if (t) t.historial.push(M.activityFromRow(a));
  });

  const expedientes = (expR.data || []).map(M.expedienteFromRow);
  const expByNum = Object.fromEntries(expedientes.map((e) => [e.numero, e]));

  const documentos = (docR.data || []).map(M.documentoFromRow);
  documentos.forEach((d) => {
    if (d.temaId && temaById[d.temaId]) temaById[d.temaId].documentos.push(d);
    if (d.expedienteNumero && expByNum[d.expedienteNumero]) expByNum[d.expedienteNumero].documentos.push(d);
  });

  const responsables = (respR.data || []).map(M.responsableFromRow);
  const usuarios = (profR.data || []).map(M.profileToUsuario);
  const etiquetas = (etqR.data || []).map(M.etiquetaFromRow);
  const notas = (notR.data || []).map(M.notaFromRow);
  const notasGrupos = (notGrR.data || []).map(M.notaGrupoFromRow);

  return { temas, expedientes, responsables, documentos, usuarios, etiquetas, notas, notasGrupos, columnas, pizarraId: currentPizarraId, pizarra };
}

// =====================================================================
// Historial (activity_log)
// =====================================================================
// La base devuelve como mucho 1000 filas por pedido. Este historial es la
// unica tabla que ya supera esa cantidad: sin pedirlo por partes llegaban solo
// las 1000 mas viejas y la actividad nueva no aparecia en ningun lado.
async function fetchHistorial(pizarraId) {
  const POR_PEDIDO = 1000;
  const filas = [];
  for (;;) {
    const r = await supabase.from("activity_log").select("*").eq("pizarra_id", pizarraId)
      .order("created_at", { ascending: true }).order("id").range(filas.length, filas.length + POR_PEDIDO - 1);
    must(r);
    filas.push(...(r.data || []));
    if ((r.data || []).length < POR_PEDIDO) return { data: filas, error: null };
  }
}

export async function logActivity(temaId, event, opts = {}) {
  must(await supabase.from("activity_log").insert({
    tema_id: temaId,
    hito_id: opts.hitoId || null,
    pizarra_id: currentPizarraId,
    event,
    user_id: currentUserId(),
    actor_nombre: currentUserName()
  }));
}

// =====================================================================
// Temas
// =====================================================================
// temas.id es PK compuesta (pizarra_id, id): unica por pizarra, no en toda
// la tabla (cada tablero puede tener su propio T-001 en adelante). Trae solo
// los ids del tablero actual para calcular el proximo numero libre DENTRO
// de ese tablero.
export async function getMaxTemaIdNum() {
  const r = await supabase.from("temas").select("id").eq("pizarra_id", currentPizarraId);
  must(r);
  return Math.max(0, ...(r.data || []).map((t) => parseInt((t.id || "").replace(/\D/g, ""), 10) || 0));
}

export async function createTema(ui) {
  const row = { id: ui.id, codigo: ui.id, ...M.temaToRow(ui), pizarra_id: currentPizarraId, creado_por: currentUserId() };
  must(await supabase.from("temas").insert(row));
}

// id ya no es unico por si solo (PK compuesta con pizarra_id) -- todo
// update/delete por id debe acotarse tambien por pizarra_id actual o
// podria tocar la fila de otro tablero que comparte el mismo codigo.
export async function updateTema(id, ui) {
  must(await supabase.from("temas").update(M.temaToRow(ui)).eq("id", id).eq("pizarra_id", currentPizarraId));
}

export async function deleteTema(id) {
  must(await supabase.from("temas").delete().eq("id", id).eq("pizarra_id", currentPizarraId));
}

export async function updateTemaColumna(id, columnaId, extra = {}) {
  must(await supabase.from("temas")
    .update({ columna_id: columnaId, ultima_actualizacion: today(), ...extra })
    .eq("id", id).eq("pizarra_id", currentPizarraId));
}

// Guarda solo los campos recibidos (nombres de la UI): lo usa la Tabla, donde
// dos personas pueden editar a la vez celdas distintas del mismo tema --
// updateTema manda la fila entera y pisaria lo que cargo la otra. El select
// es para avisar cuando RLS no deja editar: el update no da error, solo no
// toca ninguna fila.
export async function updateTemaCampos(id, campos) {
  const r = await supabase.from("temas")
    .update({ ...M.temaCamposToRow(campos), ultima_actualizacion: today() })
    .eq("id", id).eq("pizarra_id", currentPizarraId)
    .select("id");
  must(r);
  if (!r.data.length) throw new Error("no tenés permiso para editar este tema, o ya no existe.");
}

export async function setTemaFechaLimite(id, fecha) {
  must(await supabase.from("temas")
    .update({ fecha_limite: fecha, ultima_actualizacion: today() })
    .eq("id", id).eq("pizarra_id", currentPizarraId));
}

// Reasigna 'orden' segun el orden recibido (ids de una columna del Kanban).
export async function reorderTemas(orderedIds) {
  await Promise.all(orderedIds.map((id, i) =>
    supabase.from("temas").update({ orden: i }).eq("id", id).eq("pizarra_id", currentPizarraId)
  ));
}

// =====================================================================
// Hitos
// =====================================================================
export async function createHito(temaId, ui) {
  const row = { id: ui.id, codigo: ui.id, tema_id: temaId, pizarra_id: currentPizarraId, ...M.hitoToRow(ui), orden: ui.orden ?? null };
  must(await supabase.from("hitos").insert(row));
}

// hitos.id es PK compuesta (pizarra_id, id) -- ver nota en updateTema.
export async function updateHito(id, ui) {
  must(await supabase.from("hitos").update(M.hitoToRow(ui)).eq("id", id).eq("pizarra_id", currentPizarraId));
}

export async function deleteHito(id) {
  must(await supabase.from("hitos").delete().eq("id", id).eq("pizarra_id", currentPizarraId));
}

// Reasigna 'orden' segun el orden recibido (arrastre manual en el tab Hitos).
export async function reorderHitos(orderedIds) {
  await Promise.all(orderedIds.map((id, i) =>
    supabase.from("hitos").update({ orden: i }).eq("id", id).eq("pizarra_id", currentPizarraId)
  ));
}

// =====================================================================
// Expedientes
// =====================================================================
export async function createExpediente(ui) {
  const row = { numero: ui.numero, ...M.expedienteToRow(ui), pizarra_id: currentPizarraId };
  must(await supabase.from("expedientes").insert(row));
}

export async function updateExpediente(oldNumero, ui) {
  const row = { numero: ui.numero, ...M.expedienteToRow(ui) };
  must(await supabase.from("expedientes").update(row).eq("numero", oldNumero));
  if (ui.numero && ui.numero !== oldNumero) {
    // temas.expediente_numero es texto libre: repuntar referencias visibles.
    await supabase.from("temas").update({ expediente_numero: ui.numero }).eq("expediente_numero", oldNumero);
  }
}

export async function deleteExpediente(numero) {
  must(await supabase.from("expedientes").delete().eq("numero", numero));
}

// =====================================================================
// Responsables
// =====================================================================
export async function createResponsable(ui) {
  const { data, error } = await supabase
    .from("responsables")
    .insert({ ...M.responsableToRow(ui), pizarra_id: currentPizarraId })
    .select()
    .single();
  if (error) throw error;
  return M.responsableFromRow(data);
}

export async function updateResponsable(id, ui) {
  must(await supabase.from("responsables").update(M.responsableToRow(ui)).eq("id", id));
}

export async function deleteResponsable(id, fullName) {
  // Limpia referencias de texto exactas (igual que la app original).
  if (fullName) {
    await Promise.all([
      supabase.from("temas").update({ responsable_text: "" }).eq("responsable_text", fullName),
      supabase.from("hitos").update({ responsable_text: "" }).eq("responsable_text", fullName),
      supabase.from("expedientes").update({ responsable_text: "" }).eq("responsable_text", fullName)
    ]);
  }
  must(await supabase.from("responsables").delete().eq("id", id));
}

// =====================================================================
// Comentarios
// =====================================================================
// texto llega como HTML de Quill; se sanitiza aca (no en el render) para
// que quede sanitizado en el origen sin importar desde donde se lea despues.
//
// El id se genera aca (no via RETURNING de Postgres) a proposito: con RLS,
// un insert().select() exige que la fila insertada TAMBIEN cumpla la
// politica de SELECT para poder devolverla -- y comentarios_select exige
// can_view_tema(), que en un tema privado es mas estricta que can_edit_board()
// (la que exige comentarios_insert): un Editor colaborador (no creador de
// la pizarra) puede comentar un tema privado pero NO verlo listado ahi
// via esa politica, asi que el insert quedaba en la tabla pero el
// select-back fallaba, el catch de withBusy lo mostraba como error, y en
// la UI parecia que el comentario "no se guardaba en ningun lado" (bug
// reportado). Generando el id en el cliente evitamos depender del
// RETURNING por completo: el insert es liso y llano, igual que siempre.
export async function createComentario(temaId, texto, { hitoId = null, menciones = [] } = {}) {
  const id = crypto.randomUUID();
  const userId = currentUserId();
  const autorNombre = currentUserName();
  const textoLimpio = DOMPurify.sanitize(texto);
  must(await supabase.from("comentarios").insert({
    id,
    tema_id: temaId,
    hito_id: hitoId,
    pizarra_id: currentPizarraId,
    menciones,
    user_id: userId,
    autor_nombre: autorNombre,
    texto: textoLimpio
  }));
  return {
    id, userId, hitoId, menciones,
    by: autorNombre,
    text: textoLimpio,
    at: today(),
    createdAt: new Date().toISOString()
  };
}

// El autor edita su propio comentario (o el creador de la pizarra, ver
// puedeEditarComentario en app.js — mismo criterio que comentarios_delete)
// — solo se toca texto, nunca autor/fecha/menciones originales.
export async function updateComentario(id, texto) {
  must(await supabase.from("comentarios").update({ texto: DOMPurify.sanitize(texto) }).eq("id", id));
}

// Mismo criterio de permiso que updateComentario (RLS comentarios_delete,
// ver puedeEditarComentario en app.js). Irreversible: la UI confirma antes
// de llamar esto.
export async function deleteComentario(id) {
  must(await supabase.from("comentarios").delete().eq("id", id));
}

// =====================================================================
// Notas (ver supabase/migrations/034 y 035) -- bloc de notas libres por
// pizarra, no atadas a un tema/hito puntual (aunque opcionalmente se
// pueden vincular a uno o varios temas, ver temaIds). A diferencia de
// comentarios, cualquier colaborador con permiso de edicion puede
// editar/borrar CUALQUIER nota del tablero (RLS can_edit_board, no
// restringido al autor). grupoId agrupa tipo carpeta (ver notas_grupos
// mas abajo) -- una nota pertenece a un grupo o ninguno.
// =====================================================================
export async function createNota(titulo, contenidoHtml, { grupoId = null, temaIds = [], etiquetas = [], orden = null } = {}) {
  const id = crypto.randomUUID();
  const userId = currentUserId();
  const autorNombre = currentUserName();
  const tituloLimpio = (titulo || "").trim();
  const contenidoLimpio = DOMPurify.sanitize(contenidoHtml);
  must(await supabase.from("notas").insert({
    id,
    pizarra_id: currentPizarraId,
    titulo: tituloLimpio,
    contenido: contenidoLimpio,
    grupo_id: grupoId,
    tema_ids: temaIds,
    tema_id: temaIds[0] || null,
    etiquetas,
    orden,
    user_id: userId,
    autor_nombre: autorNombre
  }));
  const now = new Date().toISOString();
  return { id, titulo: tituloLimpio, contenido: contenidoLimpio, grupoId, temaIds, etiquetas, orden, userId, autor: autorNombre, createdAt: now, updatedAt: now };
}

// orden: undefined = no tocar (default, para cuando solo cambia titulo/
// contenido/tema); se pasa un numero explicito cuando la nota entra a un
// grupo distinto del que tenia y hay que mandarla al final (ver
// nextOrdenEnGrupo en app.js).
// etiquetas: undefined = no tocar (mover de grupo no las pisa).
export async function updateNota(id, titulo, contenidoHtml, { grupoId = null, temaIds = [], etiquetas, orden } = {}) {
  const patch = {
    titulo: (titulo || "").trim(),
    contenido: DOMPurify.sanitize(contenidoHtml),
    grupo_id: grupoId,
    tema_ids: temaIds,
    tema_id: temaIds[0] || null,
    updated_at: new Date().toISOString()
  };
  if (orden !== undefined) patch.orden = orden;
  if (etiquetas !== undefined) patch.etiquetas = etiquetas;
  must(await supabase.from("notas").update(patch).eq("id", id).eq("pizarra_id", currentPizarraId));
}

export async function deleteNota(id) {
  must(await supabase.from("notas").delete().eq("id", id).eq("pizarra_id", currentPizarraId));
}

// Reasigna 'orden' segun el orden recibido (arrastre manual dentro del
// popup de un grupo) -- mismo patron que reorderTemas/reorderHitos.
export async function reorderNotas(orderedIds) {
  await Promise.all(orderedIds.map((id, i) =>
    supabase.from("notas").update({ orden: i }).eq("id", id).eq("pizarra_id", currentPizarraId)
  ));
}

// ---------------- notas_grupos (carpetas de notas) ----------------
export async function createNotaGrupo(nombre) {
  const id = crypto.randomUUID();
  const nombreLimpio = (nombre || "").trim();
  must(await supabase.from("notas_grupos").insert({ id, pizarra_id: currentPizarraId, nombre: nombreLimpio }));
  return { id, nombre: nombreLimpio };
}

export async function deleteNotaGrupo(id) {
  must(await supabase.from("notas_grupos").delete().eq("id", id).eq("pizarra_id", currentPizarraId));
}

export async function renameNotaGrupo(id, nombre) {
  must(await supabase.from("notas_grupos").update({ nombre: (nombre || "").trim() }).eq("id", id).eq("pizarra_id", currentPizarraId));
}

// =====================================================================
// Usuarios (profiles) - operaciones de administrador (protegidas por RLS)
// =====================================================================
export async function updateProfileRole(id, rol) {
  must(await supabase.from("profiles").update({ rol }).eq("id", id));
}

export async function deactivateProfile(id) {
  must(await supabase.from("profiles").update({ activo: false }).eq("id", id));
}

export async function deleteProfile(id) {
  must(await supabase.from("profiles").delete().eq("id", id));
}

// =====================================================================
// Documentos (Storage + metadata)
// =====================================================================
const BUCKET = "documentos";

function sanitizeName(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function uploadDocumento(file, { relacionadoTipo, temaId = null, hitoId = null, expedienteNumero = null }) {
  const scope = temaId || hitoId || expedienteNumero || "general";
  const path = `${relacionadoTipo}/${scope}/${Date.now()}_${sanitizeName(file.name)}`;

  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false
  });
  if (upErr) throw upErr;

  const meta = {
    nombre: file.name,
    tipo: (file.name.split(".").pop() || "").toUpperCase(),
    storage_path: path,
    relacionado_tipo: relacionadoTipo,
    tema_id: temaId,
    hito_id: hitoId,
    expediente_numero: expedienteNumero,
    pizarra_id: currentPizarraId,
    uploaded_by: currentUserId()
  };
  const { data, error } = await supabase.from("documentos").insert(meta).select().single();
  if (error) {
    // Rollback del archivo si la metadata falla.
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
  return M.documentoFromRow(data);
}

export async function getDocumentoUrl(storagePath) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteDocumento(doc) {
  if (doc.storagePath) await supabase.storage.from(BUCKET).remove([doc.storagePath]);
  must(await supabase.from("documentos").delete().eq("id", doc.id));
}

// =====================================================================
// Etiquetas (catalogo central, estilo Trello)
// =====================================================================
export async function createEtiqueta(ui) {
  const { data, error } = await supabase
    .from("etiquetas")
    .insert({ nombre: ui.nombre, color: ui.color, orden: ui.orden ?? null, pizarra_id: currentPizarraId })
    .select()
    .single();
  if (error) throw error;
  return M.etiquetaFromRow(data);
}

export async function updateEtiqueta(id, ui) {
  must(await supabase.from("etiquetas").update({ nombre: ui.nombre, color: ui.color }).eq("id", id));
}

export async function deleteEtiqueta(id) {
  must(await supabase.from("etiquetas").delete().eq("id", id));
}
