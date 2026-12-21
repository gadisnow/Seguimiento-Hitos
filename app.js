import * as authApi from "./src/authApi.js";
import * as dataApi from "./src/dataApi.js";
import * as pizarraApi from "./src/pizarraApi.js";
import * as realtimeApi from "./src/realtimeApi.js";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import DOMPurify from "dompurify";
import { informeDashboardPdf, excelAtencion } from "./src/dashboardInforme.js";

function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
  return String(h >>> 0);
}

const STATES = ["Pendiente", "En curso", "En revision", "Bloqueado", "Cerrado"];
const STATE_COLORS = {
  "Pendiente": "#ef4444",
  "En curso": "#3b82f6",
  "Bloqueado": "#f59e0b",
  "Cerrado": "#10b981",
  "En revision": "#8b5cf6"
};

// Menus de filtro multiseleccion (ver enhanceMultiSelect). Van aca arriba,
// antes de init(): bindEvents() ya los usa al arrancar, y una const
// declarada mas abajo todavia no existe en ese momento (pantalla en blanco).
const MS_CHEVRON = `<svg class="ms-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
const MS_CHECK = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const MS_DASH = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>`;
const MS_SEARCH_MIN = 8;
let msOpenEl = null;

const RESP_PALETTE = ["#4f46e5","#3b82f6","#06b6d4","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#84cc16","#f97316"];

// Paleta de 24 colores para etiquetas (estilo Google Calendar): nombre + hex
// de fondo/texto por modo claro y oscuro. Los pares bg/text superan contraste AA.
const TAG_COLORS = [
  { name: "Magenta",           light: { bg: "#AD1457", text: "#FFFFFF" }, dark: { bg: "#560A2B", text: "#FFFFFF" } },
  { name: "Rosa fuerte",       light: { bg: "#D81B60", text: "#FFFFFF" }, dark: { bg: "#6C0D30", text: "#FFFFFF" } },
  { name: "Salmón",            light: { bg: "#E67C73", text: "#FFFFFF" }, dark: { bg: "#733E39", text: "#FFFFFF" } },
  { name: "Rojo",              light: { bg: "#D50000", text: "#FFFFFF" }, dark: { bg: "#6A0000", text: "#FFFFFF" } },
  { name: "Naranja rojizo",    light: { bg: "#F4511E", text: "#FFFFFF" }, dark: { bg: "#7A280F", text: "#FFFFFF" } },
  { name: "Naranja",           light: { bg: "#EF6C00", text: "#FFFFFF" }, dark: { bg: "#773600", text: "#FFFFFF" } },
  { name: "Ámbar naranja",     light: { bg: "#F09300", text: "#FFFFFF" }, dark: { bg: "#784900", text: "#FFFFFF" } },
  { name: "Ámbar",             light: { bg: "#F6BF26", text: "#FFFFFF" }, dark: { bg: "#7B5F13", text: "#FFFFFF" } },
  { name: "Amarillo verdoso",  light: { bg: "#E4C441", text: "#FFFFFF" }, dark: { bg: "#726220", text: "#FFFFFF" } },
  { name: "Lima",              light: { bg: "#C0CA33", text: "#FFFFFF" }, dark: { bg: "#606519", text: "#FFFFFF" } },
  { name: "Verde claro",       light: { bg: "#7CB342", text: "#FFFFFF" }, dark: { bg: "#3E5921", text: "#FFFFFF" } },
  { name: "Verde",             light: { bg: "#0B8043", text: "#FFFFFF" }, dark: { bg: "#054021", text: "#FFFFFF" } },
  { name: "Verde esmeralda",   light: { bg: "#33B679", text: "#FFFFFF" }, dark: { bg: "#195B3C", text: "#FFFFFF" } },
  { name: "Verde azulado",     light: { bg: "#009688", text: "#FFFFFF" }, dark: { bg: "#004B44", text: "#FFFFFF" } },
  { name: "Celeste",           light: { bg: "#039BE5", text: "#FFFFFF" }, dark: { bg: "#014D72", text: "#FFFFFF" } },
  { name: "Azul",              light: { bg: "#4285F4", text: "#FFFFFF" }, dark: { bg: "#21427A", text: "#FFFFFF" } },
  { name: "Azul violáceo",     light: { bg: "#7986CB", text: "#FFFFFF" }, dark: { bg: "#3C4365", text: "#FFFFFF" } },
  { name: "Índigo",            light: { bg: "#3F51B5", text: "#FFFFFF" }, dark: { bg: "#1F285A", text: "#FFFFFF" } },
  { name: "Lavanda",           light: { bg: "#B39DDB", text: "#FFFFFF" }, dark: { bg: "#594E6D", text: "#FFFFFF" } },
  { name: "Púrpura mauve",     light: { bg: "#9E69AF", text: "#FFFFFF" }, dark: { bg: "#4F3457", text: "#FFFFFF" } },
  { name: "Púrpura",           light: { bg: "#8E24AA", text: "#FFFFFF" }, dark: { bg: "#471255", text: "#FFFFFF" } },
  { name: "Marrón",            light: { bg: "#795548", text: "#FFFFFF" }, dark: { bg: "#3C2A24", text: "#FFFFFF" } },
  { name: "Gris",              light: { bg: "#616161", text: "#FFFFFF" }, dark: { bg: "#303030", text: "#FFFFFF" } },
  { name: "Beige",             light: { bg: "#A79A8E", text: "#FFFFFF" }, dark: { bg: "#534D47", text: "#FFFFFF" } }
];

// La paleta original tenia 6 hex fijos guardados en Supabase; se mapean a su
// equivalente mas cercano de la paleta nueva para que sigan mostrandose bien.
const LEGACY_TAG_COLOR_MAP = {
  "#bbf7d0": "Verde", "#fef08a": "Ámbar", "#fed7aa": "Naranja",
  "#fecaca": "Rojo", "#e9d5ff": "Púrpura", "#bfdbfe": "Azul"
};

function isDarkTheme() {
  return document.documentElement.dataset.theme === "dark";
}

// Resuelve un color de etiqueta (nombre de TAG_COLORS, o hex legado) al par
// bg/text del modo claro u oscuro activo.
function resolveTagColor(nameOrLegacyHex) {
  const name = LEGACY_TAG_COLOR_MAP[nameOrLegacyHex] || nameOrLegacyHex;
  const entry = TAG_COLORS.find((c) => c.name === name) || TAG_COLORS[0];
  const set = isDarkTheme() ? entry.dark : entry.light;
  return { name: entry.name, bg: set.bg, text: set.text };
}

// Menu de seleccion de color reutilizable (menu "Etiquetas" y popover del
// formulario de tema): circulos solidos sin texto, estilo Google Calendar.
// Un solo color seleccionado a la vez — es para elegir el color de UNA etiqueta.
function tagColorGridHtml(selectedName) {
  return `<div class="tagcolor-grid" role="group" aria-label="Seleccionar color">
    ${TAG_COLORS.map((c) => {
      const set = isDarkTheme() ? c.dark : c.light;
      const isSel = c.name === selectedName;
      return `<button type="button" class="tagcolor-circle${isSel ? " selected" : ""}" data-tag-color="${c.name}"
        style="background:${set.bg}" aria-pressed="${isSel}" aria-label="${escHtml(c.name)}" title="${escHtml(c.name)}">
        ${isSel ? `<span class="tagcolor-check" aria-hidden="true" style="color:${set.text}">${icon("check", 12)}</span>` : ""}
      </button>`;
    }).join("")}
  </div>`;
}

function etiquetaChipHtml(et, opts = {}) {
  const { bg, text } = resolveTagColor(et.color);
  return `<span class="etiqueta-chip${opts.compact ? " compact" : ""}" style="background:${bg};color:${text}" title="${escHtml(et.nombre)}">
    ${opts.compact ? "" : escHtml(et.nombre)}
    ${opts.removable ? `<button type="button" class="etiqueta-chip-remove" data-etiqueta-remove="${opts.index}" aria-label="Quitar etiqueta">${icon("cerrar", 12)}</button>` : ""}
  </span>`;
}

// Preferencia visual: mostrar u ocultar el texto de las etiquetas en las tarjetas del Kanban.
let etiquetasExpandidas = localStorage.getItem("sgtemas_labels_expanded") === "1";

function toggleEtiquetasExpandidas() {
  etiquetasExpandidas = !etiquetasExpandidas;
  localStorage.setItem("sgtemas_labels_expanded", etiquetasExpandidas ? "1" : "0");
  renderAgenda();
}

// Etiquetas ya usadas en algun tema, para sugerir/reusar en vez de recrear con otro color.
function getEtiquetasRegistro() {
  const map = new Map();
  (state.etiquetas || []).forEach((e) => { if (e.nombre) map.set(e.nombre.toLowerCase(), { nombre: e.nombre, color: e.color }); });
  state.temas.forEach((t) => (t.etiquetas || []).forEach((et) => {
    if (et && et.nombre && !map.has(et.nombre.toLowerCase())) map.set(et.nombre.toLowerCase(), { nombre: et.nombre, color: et.color });
  }));
  return [...map.values()];
}

// Orden por encabezado de tabla (th.sortable con data-sort-table). Ninguna
// tabla lo usa por ahora: Expedientes y Alertas tienen su orden propio.
const tableSortState = {};

const tableSortGetters = {};

function sortTableData(items, tableId) {
  const config = tableSortState[tableId];
  const getters = tableSortGetters[tableId];
  if (!config || !getters || !config.key || !getters[config.key]) return Array.isArray(items) ? [...items] : items;
  return [...items].sort((a, b) => {
    const va = getters[config.key](a);
    const vb = getters[config.key](b);
    return String(va).localeCompare(String(vb), "es", { numeric: true, sensitivity: "base" }) * config.dir;
  });
}

// Ciclo del manual v3.2 (seccion 09): ascendente -> descendente -> orden original.
function setTableSort(tableId, key) {
  const st = tableSortState[tableId] || { key: null, dir: 1 };
  if (st.key !== key) { st.key = key; st.dir = 1; }
  else if (st.dir === 1) st.dir = -1;
  else { st.key = null; st.dir = 1; }
  tableSortState[tableId] = st;
  renderAll();
}

function updateSortHeaders() {
  document.querySelectorAll(".data-table th.sortable").forEach((th) => {
    th.classList.remove("sorted-asc", "sorted-desc");
    const cfg = tableSortState[th.dataset.sortTable];
    const activo = cfg && cfg.key === th.dataset.sortKey;
    if (activo) th.classList.add(cfg.dir === 1 ? "sorted-asc" : "sorted-desc");
    th.setAttribute("aria-sort", activo ? (cfg.dir === 1 ? "ascending" : "descending") : "none");
  });
}

// ---------------- Pestaña "Tabla" (ver renderTabla) ----------------
// tipo: como se edita la celda (texto | area | fecha | lista | multi); sin
// tipo, la columna es calculada y no se edita. "comentario" abre el panel de
// actividad del tema.
const TT_COL_NOMBRE = { key: "nombre", label: "Tema", tipo: "texto" };
const TT_COLUMNAS = [
  { key: "descripcion", label: "Descripción",       ancho: 260, tipo: "area" },
  { key: "estado",      label: "Estado",            ancho: 140, tipo: "lista" },
  { key: "etiquetas",   label: "Etiquetas",         ancho: 210, tipo: "multi" },
  { key: "responsable", label: "Responsables",      ancho: 190, tipo: "multi" },
  { key: "solicitante", label: "Solicitante",       ancho: 160, tipo: "texto" },
  { key: "prioridad",   label: "Prioridad",         ancho: 110, tipo: "lista" },
  { key: "provincia",   label: "Provincia",         ancho: 140, tipo: "lista" },
  { key: "municipio",   label: "Municipio",         ancho: 140, tipo: "texto" },
  { key: "expediente",  label: "Expediente",        ancho: 280, tipo: "texto" },
  { key: "fechaInicio", label: "Inicio",            ancho: 128, tipo: "fecha" },
  { key: "fechaLimite", label: "Vencimiento",       ancho: 128, tipo: "fecha" },
  { key: "dias",        label: "Días restantes",    ancho: 128 },
  { key: "avance",      label: "Avance de hitos",   ancho: 140 },
  { key: "documentos",  label: "Documentos",        ancho: 118 },
  { key: "comentario",  label: "Último comentario", ancho: 270, tipo: "comentario" }
];
const TT_PROVINCIAS = ["Buenos Aires", "CABA", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan", "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán"];
let ttCfg = null;               // preferencias del usuario (ver ttConfig)
let ttOrden = { key: null, dir: 1 };
let ttEditor = null;            // celda en edicion: { cerrar(guardar) }
let ttPanelCerrar = null;       // panel flotante abierto
let ttRenderPendiente = false;
let ttEnVuelo = [];             // cambios pintados que todavia se estan guardando
let ttGuardadoTimer = null;
let ttCreando = false;

// ---------------- Tablas (manual de marca v3.2, seccion 09) ----------------
// Se engancha una vez sobre cada .data-table y se reaplica sola cada vez que
// un render reemplaza el <tbody> (MutationObserver), sin tocar los render:
// - Paginacion de 25 filas con pie "1–25 de 120" + Anterior/Siguiente
//   (Anterior deshabilitado en la primera pagina). Si cambia la cantidad de
//   filas (otro filtro) vuelve a la pagina 1.
// - Movil: copia a cada <td> la marca data-m de su <th> (m-title, m-id,
//   m-estado, m-resp, m-vence, m-act) para armar la lista de tarjetas.
// - Filas clicables enfocables con teclado (Enter/Espacio las abren).
// - Fila de "tabla vacia" (un solo <td> con colspan): clase tb-empty.
function enhanceDataTables() {
  document.querySelectorAll(".data-table").forEach((table) => {
    const tbody = table.tBodies[0];
    if (!tbody || tbody._tb) return;
    const wrap = table.closest(".table-wrap") || table;
    const foot = document.createElement("div");
    foot.className = "tb-foot";
    foot.hidden = true;
    foot.innerHTML = `<span class="tb-foot-cnt"></span>
      <div class="tb-foot-pg"><button type="button" class="ghost" data-pg="-1">Anterior</button><button type="button" class="ghost" data-pg="1">Siguiente</button></div>`;
    wrap.after(foot);
    tbody._tb = { page: 0, count: -1, foot };
    foot.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pg]");
      if (!b || b.disabled) return;
      tbody._tb.page += Number(b.dataset.pg);
      applyDataTable(table);
      wrap.scrollTop = 0;
    });
    tbody.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const tr = e.target.closest?.("tr.clickable-row");
      if (!tr || e.target !== tr) return;
      e.preventDefault();
      tr.click();
    });
    new MutationObserver(() => applyDataTable(table)).observe(tbody, { childList: true });
    applyDataTable(table);
  });
}

function applyDataTable(table) {
  const POR_PAGINA = 25;
  const tbody = table.tBodies[0];
  const st = tbody._tb;
  const marcas = [...(table.tHead?.rows[0]?.cells || [])].map((th) => th.dataset.m || "");
  const esVacia = (tr) => tr.cells.length === 1 && tr.cells[0].colSpan > 1;
  const filas = [...tbody.rows];
  filas.forEach((tr) => {
    if (esVacia(tr)) { tr.cells[0].classList.add("tb-empty"); return; }
    [...tr.cells].forEach((td, i) => { if (marcas[i]) td.classList.add(`m-${marcas[i]}`); });
    if (tr.classList.contains("clickable-row") && !tr.hasAttribute("tabindex")) tr.tabIndex = 0;
  });
  const datos = filas.filter((tr) => !esVacia(tr));
  if (datos.length !== st.count) { st.page = 0; st.count = datos.length; }
  const paginas = Math.max(1, Math.ceil(datos.length / POR_PAGINA));
  st.page = Math.min(Math.max(0, st.page), paginas - 1);
  const desde = st.page * POR_PAGINA;
  datos.forEach((tr, i) => { tr.hidden = i < desde || i >= desde + POR_PAGINA; });
  st.foot.hidden = datos.length <= POR_PAGINA;
  st.foot.querySelector(".tb-foot-cnt").textContent = `${desde + 1}–${Math.min(desde + POR_PAGINA, datos.length)} de ${datos.length}`;
  st.foot.querySelector('[data-pg="-1"]').disabled = st.page === 0;
  st.foot.querySelector('[data-pg="1"]').disabled = st.page >= paginas - 1;
}

// seedData eliminado: la fuente de verdad ahora es Supabase.

// =========================================================
// State helpers
// =========================================================
function escHtml(s) {
  return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}


// Estado en memoria para renderizar. La fuente de verdad es Supabase.
function defaultReportFilters() {
  return {
    dateField: "fechaLimite",
    dateFrom: "", dateTo: "",
    estados: [], prioridades: [], responsables: [], dependencias: [], etiquetas: [],
    expediente: "",
    soloVencidos: false, incluirPrivados: false, soloConExpediente: false,
    secciones: { resumen: true, temas: true, hitos: true, expedientes: false, actividad: false }
  };
}

let state = {
  config: { currentUser: "", areaDefault: "SSOyS", rol: "Viewer" },
  temas: [], expedientes: [], responsables: [], documentos: [], usuarios: [], etiquetas: [], notas: [], notasGrupos: [],
  columnas: [], currentPizarraId: null, pizarraActual: null,
  profile: null,
  reportFilters: defaultReportFilters()
};

// Borrador editable del panel "Personalizar reporte" — separado de state.reportFilters
// para que Cancelar descarte cambios sin tocar el reporte vigente.
let reportFiltersDraft = defaultReportFilters();

// Datos principales NO se guardan en localStorage (viven en Supabase).
function saveState() { /* no-op: persistimos via dataApi */ }

function getDark() { return document.documentElement.dataset.theme === "dark"; }

// =========================================================
// Session & permissions
// =========================================================
function getSessionUser() { return state.profile; }

function getCurrentRol() { return state.profile ? state.profile.rol : "Viewer"; }

function puedeEditar() { const r = getCurrentRol(); return r === "Admin" || r === "Editor"; }
function puedeEliminar() { return getCurrentRol() === "Admin"; }
function esAdmin() { return getCurrentRol() === "Admin"; }
// Creador de la pizarra ACTUALMENTE cargada (no el rol global Admin): unico
// que puede marcar temas privados, invitar colaboradores o habilitar
// accesorios (ver spec fase 3/4).
function esCreadorPizarra() { return Boolean(state.pizarraActual && state.pizarraActual.creadorId === activeUserId()); }
// Eliminar un TEMA especifico: el dueno de la pizarra, o el colaborador que
// creo ese tema puntual (no cualquier colaborador con permiso de editar --
// ver temas_delete en supabase/migrations, mismo criterio server-side).
function puedeEliminarTema(tema) {
  return esCreadorPizarra() || Boolean(tema?.creadoPor && tema.creadoPor === activeUserId());
}
// "Tema en estado final" = Cerrado O Archivados (mismo bloqueo de solo
// lectura para ambos, ver columnas.es_archivado en 032_columna_archivados.sql
// -- no reusa es_final porque hay como maximo una columna es_final por
// pizarra). Usar este helper en vez de comparar tema.estado === "Cerrado"
// a mano: sobrevive a que alguien renombre la columna "Cerrado".
function esTemaFinalizado(tema) {
  return Boolean(tema && (tema.esFinal || tema.esArchivado));
}
// Variante para los pocos lugares que solo tienen el nombre del estado como
// string (reportes, tono de fecha en tablas) y no el tema/columna completo
// para poder chequear esFinal/esArchivado -- "Archivados" queda como unico
// nombre asumido a proposito (no hay otro dato disponible ahi).
function esNombreEstadoFinalizado(estado) {
  return estado === "Cerrado" || estado === "Archivados";
}
// Columna que no se puede reordenar/eliminar desde el menu de columnas:
// inicial, final (Cerrado) o archivado (Archivados) -- puede haber mas de
// una columna fija en la punta final del tablero.
function esColumnaFija(c) {
  return Boolean(c && (c.esInicial || c.esFinal || c.esArchivado));
}
function activeUserName() { return state.profile ? state.profile.nombre : state.config.currentUser; }
function activeUserId() { return state.profile ? state.profile.id : null; }

// --------- Persistencia / recarga desde Supabase ---------
// pizarraId: si se pasa, cambia de tablero (selector de pizarras); si se
// omite, refresca el tablero actualmente cargado. fetchInitialState(null)
// por su cuenta resuelve al PRIMER tablero (comportamiento fase 1, sin
// selector) — hay que pasarle explicitamente state.currentPizarraId o todo
// reloadState() sin argumento (guardar un tema, un hito, etc.) te saca del
// tablero 2+ de vuelta al primero.
async function reloadState(pizarraId) {
  const data = await dataApi.fetchInitialState(pizarraId || state.currentPizarraId);
  // Vencimiento = ultimo hito (ver fechaLimiteDesdeHitos); cubre tambien
  // datos guardados antes de esta regla.
  data.temas.forEach((t) => { const f = fechaLimiteDesdeHitos(t); if (f) t.fechaLimite = f; });
  // Celdas de la Tabla que se estan guardando: estos datos pueden ser de un
  // instante antes (ver ttGuardar).
  ttEnVuelo.filter((v) => v.pizarraId === data.pizarraId).forEach(({ id, cambios }) => {
    const t = data.temas.find((x) => x.id === id);
    if (t) Object.assign(t, cambios);
  });
  state.temas = data.temas;
  state.expedientes = data.expedientes;
  state.responsables = data.responsables;
  state.documentos = data.documentos;
  state.usuarios = data.usuarios;
  state.etiquetas = data.etiquetas;
  state.notas = data.notas;
  state.notasGrupos = data.notasGrupos;
  state.columnas = data.columnas;
  state.currentPizarraId = data.pizarraId;
  state.pizarraActual = data.pizarra;
  renderAll();
  ensureBoardRealtimeSubscription(data.pizarraId);
  refreshBoardMembers(data.pizarraId);
}

// =========================================================
// Realtime: ver cambios de otros colaboradores sin esperar una accion
// propia ni un F5 (ver src/realtimeApi.js y supabase/migrations/024).
// Cualquier cambio en la pizarra abierta dispara un refetch completo
// (reusa reloadState/renderAll tal cual, sin merge fila a fila) -- pero
// SOLO si no hay un modal abierto: openTemaForm deja "draft" como
// referencia viva a un objeto de state.temas, y un reloadState a mitad de
// una edicion lo dejaria huerfano (el Submit final pisaria con datos
// viejos cualquier cambio ajeno llegado en el medio). Con un modal
// abierto, el refresh se difiere hasta que el usuario lo cierra.
// =========================================================
let boardChannel = null;
let boardChannelPizarraId = null;
let pendingRemoteRefresh = false;
let remoteChangeTimer = null;
let boardResubscribeTimer = null;

// force=true reabre la suscripcion aunque ya este "puesta" para esa misma
// pizarraId -- lo usan el reintento de abajo (onBoardChannelStatus) y el
// refresh al volver a la pestana (ver bindEvents/visibilitychange), que
// necesitan poder recrear un canal que quedo colgado sin que cambie el id.
function ensureBoardRealtimeSubscription(pizarraId, force = false) {
  if (!force && pizarraId === boardChannelPizarraId) return;
  realtimeApi.unsubscribeBoard(boardChannel);
  clearTimeout(boardResubscribeTimer);
  boardChannel = pizarraId
    ? realtimeApi.subscribeToBoard(pizarraId, onRemoteBoardChange, (status) => onBoardChannelStatus(pizarraId, status))
    : null;
  boardChannelPizarraId = pizarraId || null;
}

// El socket de Realtime se puede caer en silencio (wifi, laptop en suspenso,
// token vencido) sin que la app se entere -- antes no habia forma de
// recuperarse salvo un F5 manual, que era justo el sintoma reportado
// ("los cambios de otro usuario no se ven en vivo"). Con el status callback
// de subscribeToBoard, un CHANNEL_ERROR/TIMED_OUT/CLOSED dispara un
// reintento a los 3s (solo si seguimos en esa misma pizarra).
function onBoardChannelStatus(pizarraId, status) {
  if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT" && status !== "CLOSED") return;
  if (pizarraId !== boardChannelPizarraId) return;
  clearTimeout(boardResubscribeTimer);
  boardResubscribeTimer = setTimeout(() => ensureBoardRealtimeSubscription(pizarraId, true), 3000);
}

function teardownBoardRealtimeSubscription() {
  clearTimeout(boardResubscribeTimer);
  realtimeApi.unsubscribeBoard(boardChannel);
  boardChannel = null;
  boardChannelPizarraId = null;
  pendingRemoteRefresh = false;
}

function hayModalAbierto() {
  return Boolean((els.modalTask && els.modalTask.open) || (els.modalForm && els.modalForm.open));
}

// Debounced: varios cambios seguidos (ej. reordenar 5 columnas) disparan
// un solo refetch, no uno por evento.
function onRemoteBoardChange() {
  clearTimeout(remoteChangeTimer);
  remoteChangeTimer = setTimeout(() => {
    if (hayModalAbierto()) {
      if (!pendingRemoteRefresh) showToast("Hay cambios nuevos de otro usuario. Se van a mostrar cuando cierres esta ventana.");
      pendingRemoteRefresh = true;
      return;
    }
    reloadState(state.currentPizarraId);
  }, 150);
}

// =========================================================
// Presence: quien esta conectado ahora mismo (ver src/realtimeApi.js).
// Cada cliente manda un heartbeat con su ultima actividad local (mouse/
// teclado/scroll); el resto calcula el color a partir de ese timestamp:
// <=15min activo (verde), <=60min inactivo (amarillo), >60min o sin datos
// de presencia = desconectado (rojo). Usado en la vista Usuarios (punto de
// estado) y en el stack de avatares junto al boton Colaboradores (filtrado
// a los miembros de la pizarra actual).
// =========================================================
const PRESENCE_HEARTBEAT_MS = 30000;
// Mismo umbral que presenceStatus() usa para marcar a alguien "desconectado"
// (rojo) a los demas -- si vos mismo llevas 60min sin mover el mouse/teclado,
// tiene sentido que tu propia sesion se cierre, no solo que se vea roja.
const IDLE_LOGOUT_MS = 60 * 60 * 1000;
// lastLocalActivity es una variable en memoria: si se cierra el navegador o
// el SO descarta la pestana (laptop suspendida, tab discarded), se pierde y
// un boot() nuevo la reinicia en "ahora", sin recordar que en realidad hacia
// horas que no habia actividad -- la sesion de Supabase (que dura mucho mas
// que 60min) quedaba entrando directo sin pasar por el chequeo de inactividad.
// Se persiste en localStorage para que boot() pueda reconstruir cuanto
// tiempo real paso antes de confiar en una sesion existente.
const LAST_ACTIVITY_LS_KEY = "sgtemas_last_activity";
let presenceChannel = null;
let presenceHeartbeatTimer = null;
let idleLogoutTimer = null;
let presenceLastActivity = {}; // userId -> timestamp ms de su ultima actividad conocida
let lastLocalActivity = Date.now();
let boardMembers = []; // creador + colaboradores aceptados de la pizarra actual (id/nombre/email)

function startPresence() {
  if (!state.profile || presenceChannel) return;
  presenceChannel = realtimeApi.subscribeToPresence(state.profile, onPresenceSync);
  presenceHeartbeatTimer = setInterval(sendPresenceHeartbeat, PRESENCE_HEARTBEAT_MS);
  idleLogoutTimer = setInterval(checkIdleLogout, PRESENCE_HEARTBEAT_MS);
}

function stopPresence() {
  clearInterval(presenceHeartbeatTimer);
  presenceHeartbeatTimer = null;
  clearInterval(idleLogoutTimer);
  idleLogoutTimer = null;
  realtimeApi.unsubscribePresence(presenceChannel);
  presenceChannel = null;
  presenceLastActivity = {};
}

// Logout automatico por inactividad: chequea en el mismo tick que el
// heartbeat de presencia (cada 30s) si paso 1 hora desde el ultimo
// mousemove/keydown/click/scroll/touchstart local (ver listener mas abajo).
async function checkIdleLogout() {
  if (!state.profile) return;
  localStorage.setItem(LAST_ACTIVITY_LS_KEY, String(lastLocalActivity));
  if (Date.now() - lastLocalActivity < IDLE_LOGOUT_MS) return;
  await performLogout();
  showToast("Se cerro tu sesion por inactividad (60 minutos).");
}

// Logout compartido por los 4 puntos de salida (boton del topbar, boton del
// selector de pizarras, "Volver al login" de cuenta pendiente/desactivada, y
// el auto-logout por inactividad de arriba) -- antes cada uno repetia esta
// secuencia a mano y alguno se olvidaba stopPresence(), dejando el heartbeat
// corriendo despues de cerrar sesion.
async function performLogout() {
  await withBusy(() => authApi.logout());
  state.profile = null;
  localStorage.removeItem(LAST_ACTIVITY_LS_KEY);
  teardownBoardRealtimeSubscription();
  stopPresence();
  showLoginScreen();
}

function sendPresenceHeartbeat() {
  realtimeApi.trackPresence(presenceChannel, { nombre: activeUserName(), last_activity: lastLocalActivity });
}

function onPresenceSync(rawState) {
  const next = {};
  for (const [userId, metas] of Object.entries(rawState)) {
    next[userId] = metas.reduce((max, m) => Math.max(max, m.last_activity || 0), 0);
  }
  presenceLastActivity = next;
  if (document.getElementById("view-usuarios")?.classList.contains("active")) renderUsuarios();
  renderTopbarPresence();
}

function presenceStatus(userId) {
  const last = presenceLastActivity[userId];
  if (!last) return "red";
  const diffMin = (Date.now() - last) / 60000;
  if (diffMin <= 15) return "green";
  if (diffMin <= 60) return "yellow";
  return "red";
}

const PRESENCE_LABEL = { green: "Activo", yellow: "Inactivo (+15 min)", red: "Desconectado" };

function presenceDot(userId) {
  const status = presenceStatus(userId);
  return `<span class="presence-dot presence-dot-${status}" title="${PRESENCE_LABEL[status]}"></span>`;
}

// Miembros de la pizarra abierta (para el stack de avatares del topbar) --
// se refresca en cada reloadState, ver mas abajo.
function refreshBoardMembers(pizarraId) {
  if (!pizarraId) { boardMembers = []; renderTopbarPresence(); return; }
  pizarraApi.getBoardMembers(pizarraId)
    .then((members) => { boardMembers = members || []; renderTopbarPresence(); })
    .catch(() => { boardMembers = []; });
}

function renderTopbarPresence() {
  const wrap = $("topbarPresenceStack");
  if (!wrap) return;
  const conectados = boardMembers
    .filter((m) => m.id !== activeUserId())
    .map((m) => ({ ...m, status: presenceStatus(m.id) }))
    .filter((m) => m.status !== "red");
  if (!conectados.length) { wrap.innerHTML = ""; return; }
  const shown = conectados.slice(0, 4);
  const extra = conectados.length - shown.length;
  wrap.innerHTML = shown.map((m) => `
    <span class="presence-avatar presence-avatar-${m.status}" title="${escHtml(m.nombre)} · ${PRESENCE_LABEL[m.status]}">${initialsOf(m.nombre)}</span>
  `).join("") + (extra > 0 ? `<span class="presence-avatar presence-avatar-extra" title="${extra} mas conectados">+${extra}</span>` : "");
}

// Cualquier movimiento de mouse/teclado cuenta como actividad -- se manda
// en el proximo heartbeat, no en cada evento (evita spamear el canal).
["mousemove", "keydown", "click", "scroll", "touchstart"].forEach((evt) => {
  window.addEventListener(evt, () => { lastLocalActivity = Date.now(); }, { passive: true });
});

// Ejecuta una mutacion async y muestra un toast si falla.
async function withBusy(fn) {
  try { await fn(); return true; }
  catch (e) { console.error(e); showToast("Error: " + (e && e.message ? e.message : e)); return false; }
}

function isPersistedTema(tema) { return tema && tema.__persisted !== false; }

function isTemaVisible(t) {
  if (!t.privado) return true;
  return t.creadoPor === activeUserId();
}

function nextUsuarioId() {
  const nums = state.usuarios.map((u) => parseInt(u.id.replace("U-",""), 10)).filter((n) => !isNaN(n));
  return `U-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3,"0")}`;
}

function initTheme() {
  const saved = localStorage.getItem("sgtemas_theme") || "light";
  document.documentElement.dataset.theme = saved;
  applyDarkVisual(saved === "dark");
}

function applyDarkVisual(isDark) {
  const sw = document.getElementById("darkToggleSwitch");
  if (sw) sw.classList.toggle("on", isDark);
}

// Desde el menu de usuario o desde el boton del Dashboard.
function alternarModoOscuro() {
  const isDark = !getDark();
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  localStorage.setItem("sgtemas_theme", isDark ? "dark" : "light");
  applyDarkVisual(isDark);
  renderDashboard();
}

function canDelete() { return puedeEliminar(); }

// =========================================================
// GDE integration
// =========================================================
const GDE_BASE_URL = "https://eue.gde.gob.ar/expedientes-web/buzonesYConsultas.zul?idUser&numeroConsulta=";
let _gdeWindow = null;
let _toastTimer = null;

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
}

function buildGdeSearchUrl(expediente) {
  if (!expediente || !expediente.trim() || expediente === "N/A") return null;
  const encoded = expediente
    .replace(/ /g, "+")
    .replace(/#/g, "%23");
  return GDE_BASE_URL + encoded;
}

function openGDE(expedienteNumero) {
  const url = buildGdeSearchUrl(expedienteNumero);
  if (!url) return;
  if (_gdeWindow && !_gdeWindow.closed) {
    _gdeWindow.location.href = url;
    _gdeWindow.focus();
  } else {
    _gdeWindow = window.open(url, "gde_session");
  }
  showToast(`Abriendo en GDE: ${expedienteNumero}`);
}

// =========================================================
// DOM refs
// =========================================================
const $ = (id) => document.getElementById(id);

const els = {
  globalSearch:       $("globalSearch"),
  dash:               $("view-dashboard"),
  dashFPrograma:      $("dashFPrograma"),
  dashFResponsable:   $("dashFResponsable"),
  dashFEstado:        $("dashFEstado"),
  dashFPrioridad:     $("dashFPrioridad"),
  dashClearFilters:   $("dashClearFilters"),
  agendaKanban:       $("agendaKanban"),
  tableExpedientes:   $("tableExpedientes"),
  notasGrid:          $("notasGrid"),
  notaGrupoPills:     $("notaGrupoPills"),
  tableAlertas:       $("tableAlertas"),
  reportCards:        $("reportCards"),
  drawer:             $("drawer"),
  drawerBody:         $("drawerBody"),
  drawerOverlay:      $("drawerOverlay"),
  closeDrawer:        $("closeDrawer"),
  closeDrawerX:       $("closeDrawerX"),
  modalForm:          $("modalForm"),
  dynamicForm:        $("dynamicForm"),
  modalTask:          $("modalTask"),
  taskForm:           $("taskForm"),
  modalImagePreview:  $("modalImagePreview"),
  respGrid:           $("respGrid"),
  respTarjetas:       $("respTarjetas"),
  respLista:          $("respLista"),
  tbodyResponsables:  $("tbodyResponsables"),
  cfgNombre:          $("cfgNombre"),
  cfgEmail:           $("cfgEmail"),
  cfgPassActual:      $("cfgPassActual"),
  cfgPassNueva:       $("cfgPassNueva"),
  cfgPassConfirmar:   $("cfgPassConfirmar"),
  mfaCardBody:        $("mfaCardBody"),
  userMenu:           $("userMenu"),
  userMenuTrigger:    $("userMenuTrigger"),
  userMenuDropdown:   $("userMenuDropdown"),
  userMenuName:       $("userMenuName"),
  dropdownUserName:   $("dropdownUserName"),
  dropdownLastLogin:  $("dropdownLastLogin"),
  fResponsable:       $("fResponsable"),
  fEstado:            $("fEstado"),
  fPrioridad:         $("fPrioridad"),
  fEtiqueta:          $("fEtiqueta"),
  btnMisTemas:        $("btnMisTemas"),
  fTResponsable:      $("fTResponsable"),
  fTEstado:           $("fTEstado"),
  fTPrioridad:        $("fTPrioridad"),
  fTEtiqueta:         $("fTEtiqueta"),
  btnMisTemasTabla:   $("btnMisTemasTabla"),
  clearTablaFilters:  $("clearTablaFilters"),
  ttWrap:             $("ttWrap"),
  ttTabla:            $("ttTabla"),
  ttCols:             $("ttCols"),
  ttHead:             $("ttHead"),
  ttBody:             $("ttBody"),
  ttPieFila:          $("ttPieFila"),
  ttPieResto:         $("ttPieResto"),
  ttNuevo:            $("ttNuevo"),
  ttCuenta:           $("ttCuenta"),
  ttGuardado:         $("ttGuardado"),
  ttAgruparBtn:       $("ttAgruparBtn"),
  ttColumnasBtn:      $("ttColumnasBtn"),
  ttExportarBtn:      $("ttExportarBtn"),
  calGrid:            $("calGrid"),
  calTitle:           $("calTitle"),
  boardMenuBtn:       $("boardMenuBtn"),
  boardMenu:          $("boardMenu"),
  boardMenuOverlay:   $("boardMenuOverlay"),
  boardMenuBack:      $("boardMenuBack"),
  boardMenuTitle:     $("boardMenuTitle"),
  boardMenuClose:     $("boardMenuClose"),
  boardMenuBody:      $("boardMenuBody"),
  toggleReportFilters:      $("toggleReportFilters"),
  reportFiltersPanel:       $("reportFiltersPanel"),
  reportFiltersGrid:        $("reportFiltersGrid"),
  reportDateField:          $("reportDateField"),
  reportDateFrom:           $("reportDateFrom"),
  reportDateTo:             $("reportDateTo"),
  reportChipsEstado:        $("reportChipsEstado"),
  reportChipsPrioridad:     $("reportChipsPrioridad"),
  reportChipsResponsable:   $("reportChipsResponsable"),
  reportChipsDependencia:   $("reportChipsDependencia"),
  reportChipsEtiqueta:      $("reportChipsEtiqueta"),
  reportExpediente:         $("reportExpediente"),
  reportSoloVencidos:       $("reportSoloVencidos"),
  reportIncluirPrivados:    $("reportIncluirPrivados"),
  reportIncluirPrivadosRow: $("reportIncluirPrivadosRow"),
  reportSoloConExpediente:  $("reportSoloConExpediente"),
  reportSeccionResumen:     $("reportSeccionResumen"),
  reportSeccionTemas:       $("reportSeccionTemas"),
  reportSeccionHitos:       $("reportSeccionHitos"),
  reportSeccionExpedientes: $("reportSeccionExpedientes"),
  reportSeccionActividad:   $("reportSeccionActividad"),
  reportFiltersHint:        $("reportFiltersHint"),
  resetReportFilters:       $("resetReportFilters"),
  cancelReportFilters:      $("cancelReportFilters"),
  applyReportFilters:       $("applyReportFilters"),
  planillaSplitBtn:   $("planillaSplitBtn"),
  planillaArrow:      $("planillaArrow"),
  planillaMenu:       $("planillaMenu"),
  planillaExcelBtn:   $("planillaExcelBtn"),
  planillaPdfBtn:     $("planillaPdfBtn"),
  informeSplitBtn:    $("informeSplitBtn"),
  informeArrow:       $("informeArrow"),
  informeMenu:        $("informeMenu"),
  informeWordBtn:     $("informeWordBtn"),
  informePdfBtn:      $("informePdfBtn"),
  pizarraSwitcher:       $("pizarraSwitcher"),
  pizarraSwitcherList:   $("pizarraSwitcherList"),
  pizarraSwitcherCreate: $("pizarraSwitcherCreate"),
  menuCambiarPizarra:    $("menuCambiarPizarra"),
  topbarPizarraBtn:      $("topbarPizarraBtn"),
  topbarPizarraNombre:   $("topbarPizarraNombre"),
  topbarInviteBtn:       $("topbarInviteBtn")
};

let calCursor = new Date();
let drawerHasUnsavedChanges = false;
let currentDrawerTemaId = null;
let respViewMode = "tarjetas";
let showMisTemasOnly = false;
let showMisTemasTabla = false;
const PRIORIDAD_COLORS = { "Alta": "#dc2626", "Media": "#f59e0b", "Baja": "#3b82f6" };

// Dashboard (ver datosDashboard). Colores de los estados base segun el manual
// de tableros; una columna creada por el usuario usa el de su columna.
const DASH_ESTADO_TONO = { "En curso": "info", "Bloqueado": "crit", "En revision": "warn", "Pendiente": "none" };
const DASH_BARRAS = 12; // barras por grafico, el resto se agrupa
const DASH_FILAS = 5;   // filas de una lista antes de "Ver todos"
const dashAbiertas = new Set(); // listas con "Ver todos" abierto
let kpiSnapshotSavedKey = null; // `${pizarraId}:${fecha}` ya guardado esta sesion

// =========================================================
// Init / events
// =========================================================
init();

function init() {
  initTheme();
  bindEvents();
  fillFilterOptions();
  renderAppVersion();
  boot();
}

// __APP_VERSION__ lo define vite.config.js a partir de package.json al
// buildear (ver ese archivo). Solo cambia cuando bump-version.yml lo
// commitea a main tras un despliegue a produccion — un build de test/preview
// muestra siempre el numero que ya estaba commiteado en esa rama.
function renderAppVersion() {
  const el = $("loginVersion");
  if (!el) return;
  const [major, minor] = __APP_VERSION__.split(".");
  el.textContent = `Notby V.${major}.${minor}`;
}

// Muestra el chrome del login (pantalla completa, centrado) sin decidir todavia
// que formulario renderizar adentro -- lo comparten el camino de password
// recovery, el gate de MFA y showLoginScreen().
function showLoginScreenChrome() {
  const ls = $("loginScreen");
  const app = document.querySelector(".app");
  if (ls) { ls.style.display = "grid"; ls.style.placeItems = "center"; }
  if (app) app.style.display = "none";
}

// Resuelve la sesion de Supabase y decide que pantalla mostrar.
async function boot() {
  // La sesion vino de clickear el link de "olvide mi contrasena": no es un
  // login normal, hay que forzar elegir una nueva antes de entrar a la app.
  if (authApi.isPasswordRecovery()) {
    showLoginScreenChrome();
    renderNewPassword();
    return;
  }

  let session;
  try { session = await authApi.getSession(); }
  catch (e) { console.error(e); }

  if (!session) { showLoginScreen(); return; }

  // La sesion de Supabase (dura dias via refresh token) no sabe nada de
  // nuestro umbral de 60min de inactividad -- eso solo vivia en la variable
  // lastLocalActivity, que se pierde si se cierra el navegador o el SO
  // descarta la pestana. Reconstruimos esa marca desde localStorage antes de
  // confiar en la sesion: si paso el umbral, cerramos sesion aca en vez de
  // dejar entrar directo (ver LAST_ACTIVITY_LS_KEY).
  const storedActivity = Number(localStorage.getItem(LAST_ACTIVITY_LS_KEY));
  if (storedActivity && Date.now() - storedActivity >= IDLE_LOGOUT_MS) {
    localStorage.removeItem(LAST_ACTIVITY_LS_KEY);
    await authApi.logout();
    showLoginScreen();
    showToast("Se cerro tu sesion por inactividad (60 minutos).");
    return;
  }

  // 2FA (opcional, TOTP): si el usuario ya enrolo y verifico un factor, la
  // sesion recien autenticada por password queda en aal1 -- nextLevel pasa a
  // aal2 y hay que desafiarlo antes de cargar su perfil/datos. Quien nunca
  // activo 2FA sigue con currentLevel === nextLevel siempre, asi que este
  // chequeo es un no-op para el resto de los usuarios.
  let aal = null;
  try { aal = await authApi.mfaGetAal(); } catch (e) { console.error(e); }
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    showLoginScreenChrome();
    renderMfaChallenge();
    return;
  }

  let profile = null;
  try { profile = await authApi.loadProfile(); }
  catch (e) { console.error(e); }

  if (!profile) { showLoginScreen(); return; }
  if (!profile.aprobado) { showAccessNotice("pendiente"); return; }
  if (!profile.activo) { showAccessNotice("desactivada"); return; }

  state.profile = profile;
  state.config.currentUser = profile.nombre;
  state.config.rol = profile.rol;
  lastLocalActivity = Date.now();
  localStorage.setItem(LAST_ACTIVITY_LS_KEY, String(lastLocalActivity));
  startPresence();

  let pizarras = [];
  try { pizarras = await pizarraApi.listMyPizarras(); }
  catch (e) { console.error(e); }

  const lastId = localStorage.getItem(PIZARRA_LS_KEY);
  const target = pizarras.length === 1 ? pizarras[0].id : pizarras.find((p) => p.id === lastId)?.id;

  if (target) await enterPizarra(target);
  else await showPizarraSwitcher();
}

// =========================================================
// Selector de pizarras (tableros)
// =========================================================
const PIZARRA_LS_KEY = "sgtemas_last_pizarra";

async function enterPizarra(id) {
  localStorage.setItem(PIZARRA_LS_KEY, id);
  if (els.pizarraSwitcher) els.pizarraSwitcher.classList.remove("open");
  showApp();
  const ok = await withBusy(() => reloadState(id));
  if (ok) authApi.touchLastAccess().catch(() => {});
}

async function showPizarraSwitcher() {
  const app = document.querySelector(".app");
  const ls = $("loginScreen");
  if (app) app.style.display = "none";
  if (ls) ls.style.display = "none";
  els.pizarraSwitcher.classList.add("open");
  await renderPizarraSwitcherScreen();
}

async function renderPizarraSwitcherScreen() {
  let pizarras = [];
  try { pizarras = await pizarraApi.listMyPizarras(); }
  catch (e) { console.error(e); }

  els.pizarraSwitcherList.innerHTML = pizarras.length
    ? pizarras.map((p) => `
      <button type="button" class="pizarra-row" data-pizarra-enter="${p.id}">
        <span class="pizarra-row-main">
          ${icon(p.tipo === "colaborativa" ? "pizarraColaborativa" : "usuario", 18)}
          <span class="pizarra-row-nombre">${escHtml(p.nombre)}</span>
        </span>
        <span class="pizarra-row-type">${p.tipo === "colaborativa" ? "Colaborativa" : "Personal"}</span>
      </button>`).join("")
    : `<p class="login-sub" style="margin-bottom:8px">Todavia no tenes ninguna pizarra. Crea la primera abajo.</p>`;

  els.pizarraSwitcherList.querySelectorAll("[data-pizarra-enter]").forEach((btn) => {
    btn.addEventListener("click", () => enterPizarra(btn.dataset.pizarraEnter));
  });

  els.pizarraSwitcherCreate.innerHTML = `
    <form id="pizarraCreateForm" class="pizarra-create-form">
      <label>Nombre de la pizarra nueva<input name="nombre" required placeholder="Ej: Obra Norte" /></label>
      <label>Tipo
        <select name="tipo">
          <option value="personal">Personal (solo yo)</option>
          <option value="colaborativa">Colaborativa</option>
        </select>
      </label>
      <button class="pizarra-create-btn" type="submit">${icon("dashboardGrid", 15)} Crear pizarra</button>
    </form>
    <button type="button" class="pizarra-logout-btn" id="pizarraSwitcherLogout">Salir</button>
  `;
  document.getElementById("pizarraCreateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const nombre = (data.nombre || "").trim();
    if (!nombre) return;
    await withBusy(async () => {
      const nueva = await pizarraApi.createPizarra({ nombre, tipo: data.tipo });
      await enterPizarra(nueva.id);
    });
  });

  document.getElementById("pizarraSwitcherLogout")?.addEventListener("click", async () => {
    if (!confirm("Cerrar sesion?")) return;
    await performLogout();
  });
}

function bindEvents() {
  document.getElementById("tabbar").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-item");
    if (!btn) return;
    navigateTo(btn.dataset.view);
  });

  document.querySelectorAll(".data-table th.sortable").forEach((th) => {
    th.addEventListener("click", () => setTableSort(th.dataset.sortTable, th.dataset.sortKey));
  });

  els.userMenuTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    els.userMenu.classList.toggle("open");
  });

  els.userMenuDropdown.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-item").forEach((m) => m.classList.remove("active"));
      showView(btn.dataset.view);
    });
  });

  els.userMenuDropdown.addEventListener("click", (e) => {
    if (e.target.closest(".user-menu-item")) els.userMenu.classList.remove("open");
  });

  els.menuCambiarPizarra?.addEventListener("click", () => showPizarraSwitcher());
  els.topbarPizarraBtn?.addEventListener("click", () => showPizarraSwitcher());
  els.topbarInviteBtn?.addEventListener("click", () => openColaboradoresModal());

  els.modalImagePreview.addEventListener("click", (e) => {
    if (e.target === els.modalImagePreview) els.modalImagePreview.close();
  });
  document.getElementById("imgPreviewCloseBtn").addEventListener("click", () => els.modalImagePreview.close());

  $("btnNewTema").addEventListener("click", () => openTemaForm());
  $("btnNewExpediente").addEventListener("click", () => openExpedienteForm());
  $("btnNewNota").addEventListener("click", (e) => openNotaDetailEditForm(null, null, e.currentTarget));
  $("btnNewResponsable").addEventListener("click", () => openResponsableForm());
  $("btnNewUsuario").addEventListener("click", () => openUsuarioForm());

  document.querySelectorAll(".resp-tab").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".resp-tab").forEach((x) => x.classList.remove("active"));
      t.classList.add("active");
      respViewMode = t.dataset.respTab;
      renderResponsables();
    });
  });

  [els.fResponsable, els.fEstado, els.fPrioridad, els.fEtiqueta,
   els.fTResponsable, els.fTEstado, els.fTPrioridad, els.fTEtiqueta,
   els.dashFPrograma, els.dashFResponsable, els.dashFEstado, els.dashFPrioridad].forEach(enhanceMultiSelect);
  enhanceDataTables();
  // Punto de color por opcion: solo en el filtro de estados (manual v3.1).
  [els.fEstado, els.fTEstado, els.dashFEstado].forEach((s) => (s.dataset.dots = "estado"));

  $("clearFilters").addEventListener("click", () => {
    [els.fResponsable, els.fEstado, els.fPrioridad, els.fEtiqueta].forEach(clearSel);
    showMisTemasOnly = false;
    els.btnMisTemas.classList.remove("mis-temas-active");
    renderAll();
  });

  [els.fResponsable, els.fEstado, els.fPrioridad, els.fEtiqueta].forEach((s) => s.addEventListener("change", renderAll));

  bindDashboard();
  els.globalSearch.addEventListener("input", renderAll);

  els.btnMisTemas.addEventListener("click", () => {
    showMisTemasOnly = !showMisTemasOnly;
    els.btnMisTemas.classList.toggle("mis-temas-active", showMisTemasOnly);
    renderAll();
  });

  const filtrosTabla = [els.fTResponsable, els.fTEstado, els.fTPrioridad, els.fTEtiqueta];
  filtrosTabla.forEach((s) => s.addEventListener("change", renderTabla));
  els.clearTablaFilters.addEventListener("click", () => {
    filtrosTabla.forEach(clearSel);
    showMisTemasTabla = false;
    els.btnMisTemasTabla.classList.remove("mis-temas-active");
    renderTabla();
  });
  els.btnMisTemasTabla.addEventListener("click", () => {
    showMisTemasTabla = !showMisTemasTabla;
    els.btnMisTemasTabla.classList.toggle("mis-temas-active", showMisTemasTabla);
    renderTabla();
  });
  bindTabla();

  wireKanbanPanScroll();

  els.closeDrawer.addEventListener("click", attemptCloseDrawer);
  els.closeDrawerX.addEventListener("click", attemptCloseDrawer);
  els.drawerOverlay.addEventListener("click", attemptCloseDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.drawer.classList.contains("open")) attemptCloseDrawer();
  });

  els.boardMenuBtn.addEventListener("click", openBoardMenu);
  els.boardMenuClose.addEventListener("click", closeBoardMenu);
  els.boardMenuOverlay.addEventListener("click", closeBoardMenu);
  els.boardMenuBack.addEventListener("click", boardMenuGoBack);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.boardMenu.classList.contains("hidden")) closeBoardMenu();
  });

  $("calToday").addEventListener("click", calGoToday);
  $("calPrev").addEventListener("click", () => calStep(-1));
  $("calNext").addEventListener("click", () => calStep(1));
  document.querySelectorAll("[data-cal-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      calViewMode = btn.dataset.calView;
      document.querySelectorAll("[data-cal-view]").forEach((b) => b.classList.toggle("active", b === btn));
      renderCalendar();
    });
  });

  $("saveConfig").addEventListener("click", async () => {
    const user = getSessionUser();
    if (!user) return;
    const nombre = els.cfgNombre.value.trim();
    const email = els.cfgEmail.value.trim().toLowerCase();
    if (!nombre) { showToast("El nombre es requerido"); return; }
    if (!email) { showToast("El email es requerido"); return; }
    await withBusy(async () => {
      const updated = await authApi.updateOwnProfile({ nombre, email });
      if (updated) {
        state.profile = updated;
        state.config.currentUser = updated.nombre;
      }
      renderAll();
      showToast("Datos guardados");
    });
  });

  $("savePassword").addEventListener("click", async () => {
    const user = getSessionUser();
    if (!user) return;
    const actual = els.cfgPassActual.value;
    const nueva = els.cfgPassNueva.value;
    const confirmar = els.cfgPassConfirmar.value;
    if (nueva.length < 6) { showToast("La nueva contraseña debe tener al menos 6 caracteres"); return; }
    if (nueva !== confirmar) { showToast("Las contraseñas no coinciden"); return; }
    try {
      await authApi.changePassword(actual, nueva);
      els.cfgPassActual.value = "";
      els.cfgPassNueva.value = "";
      els.cfgPassConfirmar.value = "";
      showToast("Contraseña actualizada");
    } catch (err) {
      if (err && err.code === "bad_current_password") showToast("Contraseña actual incorrecta");
      else showToast("No se pudo actualizar la contraseña");
    }
  });

  wirePasswordToggles();
  wireReportFiltersPanel();

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".resp-dropdown")) closeAllRespDropdowns();
    if (!e.target.closest("#userMenu")) {
      els.userMenu.classList.remove("open");
    }
  });
  // El panel de responsables es position:fixed (ver positionRespDropdown) --
  // ya no se mueve solo con el scroll de su contenedor (ej. el body del
  // modal de tema), asi que si el usuario scrollea con el panel abierto se
  // desprende visualmente del trigger. Mas simple cerrarlo que reposicionar
  // en cada scroll. Capture:true porque "scroll" no burbujea en elementos
  // que no sean window/document -- en fase de captura si llega igual. OJO:
  // el scroll interno de la propia lista (.resp-dropdown-options, cuando
  // hay muchos responsables) tambien dispara este evento -- sin el chequeo
  // de e.target, el desplegable se cerraba solo con intentar scrollearlo.
  window.addEventListener("scroll", (e) => {
    if (e.target?.closest?.(".resp-dropdown-panel")) return;
    closeAllRespDropdowns();
  }, true);

  $("darkToggle")?.addEventListener("click", alternarModoOscuro);

  // Cambios remotos diferidos mientras un modal estaba abierto (ver
  // onRemoteBoardChange): se aplican recien al cerrarlo, sin importar si
  // se cerro por Cancelar, Escape, o un Submit que ya disparo su propio
  // reloadState (ese caso queda un refetch de mas, inofensivo).
  [els.modalTask, els.modalForm].forEach((dialog) => {
    dialog?.addEventListener("close", () => {
      if (!pendingRemoteRefresh) return;
      pendingRemoteRefresh = false;
      reloadState(state.currentPizarraId);
    });
  });

  // Botones "Cancelar/Cerrar" de formularios dentro de modalForm (varios
  // renders distintos: renamePizarra, invitar colaborador, expediente,
  // responsable, aviso de registro) -- delegado en vez de un onclick=""
  // inline por boton, para no necesitar 'unsafe-inline' en script-src (CSP).
  els.modalForm?.addEventListener("click", (e) => {
    if (e.target.closest(".js-close-modal-form")) { els.modalForm.close(); return; }
    // Imagenes/enlaces del detalle de una nota (.nota-popup-body, ver
    // openNotaDetailPopup) -- mismo lightbox/apertura en pestana nueva
    // que ya usa el feed de comentarios (wireFeedPanel).
    const img = e.target.closest(".nota-popup-body img");
    if (img) { openImagePreview(img.src); return; }
    const link = e.target.closest(".nota-popup-body a[href]");
    if (link) { e.preventDefault(); window.open(link.href, "_blank", "noopener,noreferrer"); }
  });

  // Click afuera de la nota (en el backdrop -- clickear el <dialog>
  // mismo, no su contenido, da e.target === el dialog) cierra el popup,
  // con el mismo aviso de cambios sin guardar que la X. Solo para notas
  // (.nota-popup-open, puesto por prepareNotaPopupOpen) -- el resto de
  // los usos de este dialog generico (Expedientes, Responsables, etc) no
  // pidieron este comportamiento y quedan con su flujo de siempre.
  //
  // Menos sensible que un click cualquiera en el dialog: (1) el click
  // tiene que empezar Y terminar afuera -- un click que arranca adentro
  // (ej. seleccionar texto) y se suelta afuera tambien llega con
  // e.target === dialog y antes cerraba; (2) se ignora una franja de
  // MARGEN px alrededor de la ventana, para que un click que erra el
  // borde por poco no la cierre; (3) si el puntero se movio mas de
  // MOVIMIENTO px entre apretar y soltar es un arrastre, no un click.
  if (els.modalForm) {
    const MARGEN = 24, MOVIMIENTO = 6;
    let downAt = null;
    const lejosDeLaVentana = (e) => {
      const r = els.modalForm.getBoundingClientRect();
      return e.clientX < r.left - MARGEN || e.clientX > r.right + MARGEN
        || e.clientY < r.top - MARGEN || e.clientY > r.bottom + MARGEN;
    };
    els.modalForm.addEventListener("pointerdown", (e) => {
      downAt = (e.target === els.modalForm && lejosDeLaVentana(e)) ? { x: e.clientX, y: e.clientY } : null;
    });
    els.modalForm.addEventListener("click", (e) => {
      const d = downAt;
      downAt = null;
      if (!d || e.target !== els.modalForm || !els.modalForm.classList.contains("nota-popup-open")) return;
      if (!lejosDeLaVentana(e) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > MOVIMIENTO) return;
      closeNotaPopupOrWarn();
    });
  }
  // Misma regla para Escape: el evento "cancel" nativo del <dialog> se
  // frena (preventDefault) si hay cambios sin guardar, en vez de dejar
  // que cierre solo -- sin esto Escape se saltaba el aviso que si frena
  // al click en la X o afuera.
  els.modalForm?.addEventListener("cancel", (e) => {
    if (els.modalForm.classList.contains("nota-popup-open") && notaPopupDirty) {
      e.preventDefault();
      showToast("Tenés cambios sin guardar. Guardalos o cancelá antes de cerrar.");
    }
  });

  // Reset permanente del transform-origin/clase que prepareNotaPopupOpen
  // deja puestos en el dialog generico -- sin esto, el proximo uso de
  // #modalForm para OTRA cosa (Expedientes, Responsables, etc) heredaria
  // el "crecer desde el tile" de la ultima nota abierta.
  els.modalForm?.addEventListener("close", () => {
    els.modalForm.classList.remove("nota-popup-open");
    els.modalForm.style.transformOrigin = "";
  });

  // Mismo lightbox para las imagenes de una nota SUELTA en la grilla
  // (.nota-card-body) -- delegado en #notasGrid (se cablea una sola vez
  // acá; sobrevive a que renderNotas() reemplace el innerHTML adentro).
  els.notasGrid?.addEventListener("click", (e) => {
    const img = e.target.closest(".nota-card-body img");
    if (img) { openImagePreview(img.src); return; }
    const link = e.target.closest(".nota-card-body a[href]");
    if (link) { e.preventDefault(); window.open(link.href, "_blank", "noopener,noreferrer"); }
  });

  // Red de seguridad independiente del estado del canal Realtime: al volver
  // a esta pestana (otro monitor, otra app, la laptop durmiendo) se fuerza
  // un refetch y se recrea la suscripcion, sin depender de haber detectado
  // bien que el socket se habia caido (ver onBoardChannelStatus).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (!state.currentPizarraId) return;
    if (hayModalAbierto()) return;
    ensureBoardRealtimeSubscription(state.currentPizarraId, true);
    reloadState(state.currentPizarraId);
  });

  const logoutBtn = $("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (!confirm("Cerrar sesion?")) return;
      await performLogout();
    });
  }
}

function showView(view) {
  if (view === "usuarios" && !esAdmin()) view = "dashboard";
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(`view-${view}`);
  if (target) target.classList.add("active");
  document.querySelector(".main")?.classList.toggle("main-fill", view === "calendario" || view === "tabla");
  if (view === "agenda") renderAgenda();
  if (view === "tabla") renderTabla();
  if (view === "calendario") renderCalendar();
  if (view === "notas") renderNotas();
  if (view === "responsables") renderResponsables();
  if (view === "usuarios") renderUsuarios();
  if (view === "mispizarras") renderMisPizarras();
  if (view === "configuracion") renderSeguridadCard();
}

function navigateTo(view) {
  document.querySelectorAll(".tab-item").forEach((m) => m.classList.remove("active"));
  const tab = document.querySelector(`.tab-item[data-view="${view}"]`);
  if (tab) tab.classList.add("active");
  showView(view);
}

function showLoginScreen() {
  showLoginScreenChrome();
  if (els.pizarraSwitcher) els.pizarraSwitcher.classList.remove("open");
  renderLogin();
}

function showApp() {
  const ls = $("loginScreen");
  const app = document.querySelector(".app");
  if (ls) ls.style.display = "none";
  if (app) app.style.display = "";
  if (els.pizarraSwitcher) els.pizarraSwitcher.classList.remove("open");
  updateHeaderForRole();
}

// Aviso en la pantalla de login para cuentas pendientes/desactivadas.
function showAccessNotice(kind) {
  const ls = $("loginScreen");
  const app = document.querySelector(".app");
  if (ls) { ls.style.display = "grid"; ls.style.placeItems = "center"; }
  if (app) app.style.display = "none";
  if (els.pizarraSwitcher) els.pizarraSwitcher.classList.remove("open");
  const wrap = $("loginFormWrap");
  if (!wrap) return;
  const isOff = kind === "desactivada";
  const msg = isOff
    ? "Tu cuenta esta desactivada. Contacta a un administrador."
    : "Tu solicitud de acceso esta pendiente de aprobacion por un administrador.";
  wrap.innerHTML = `
    <div class="login-${isOff ? "error" : "success"}">${msg}</div>
    <button type="button" class="login-link" id="noticeLogout" style="margin-top:10px">Volver al login</button>`;
  $("noticeLogout").addEventListener("click", async () => {
    await performLogout();
  });
}

function updateHeaderForRole() {
  const mu = $("menuUsuarios");
  if (mu) mu.style.display = esAdmin() ? "" : "none";
  const btnNU = $("btnNewUsuario");
  if (btnNU) btnNU.style.display = esAdmin() ? "" : "none";
  const btnNT = $("btnNewTema");
  if (btnNT) btnNT.style.display = puedeEditar() ? "" : "none";
  const btnNTT = $("btnNewTemaTabla");
  if (btnNTT) btnNTT.style.display = puedeEditar() ? "" : "none";
  const btnNE = $("btnNewExpediente");
  if (btnNE) btnNE.style.display = puedeEditar() ? "" : "none";
  const btnNN = $("btnNewNota");
  if (btnNN) btnNN.style.display = puedeEditar() ? "" : "none";
  const btnNR = $("btnNewResponsable");
  if (btnNR) btnNR.style.display = puedeEditar() ? "" : "none";

  const user = getSessionUser();
  if (user) {
    if (els.userMenuName) els.userMenuName.textContent = user.nombre;
    if (els.dropdownUserName) els.dropdownUserName.textContent = user.nombre;
    const initials = user.nombre.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    const topbarAv = $("topbarAvatar");
    if (topbarAv) topbarAv.textContent = initials;
  }
  if (els.dropdownLastLogin) {
    const last = state.profile ? state.profile.ultimoAcceso : "";
    els.dropdownLastLogin.textContent = `Ultima conexion: ${last ? fmtDateTimeNice(last) : "—"}`;
  }

  if (els.topbarPizarraNombre) els.topbarPizarraNombre.textContent = state.pizarraActual ? state.pizarraActual.nombre : "";
  if (els.topbarPizarraBtn) els.topbarPizarraBtn.style.display = state.pizarraActual ? "" : "none";
  // Invitar colaborador: solo el creador de la pizarra actual puede sumar
  // gente (mismo criterio que la policy pc_insert de pizarra_colaboradores).
  if (els.topbarInviteBtn) els.topbarInviteBtn.style.display = esCreadorPizarra() ? "" : "none";
}

// =========================================================
// Login / Register UI
// =========================================================
function renderLogin() {
  const wrap = $("loginFormWrap");
  if (!wrap) return;
  wrap.innerHTML = `
    <form class="login-form" id="loginFormEl">
      <label>Email<input type="email" id="loginEmail" autocomplete="email" required /></label>
      <label>Contraseña<input type="password" id="loginPass" autocomplete="current-password" required /></label>
      <div id="loginMsg"></div>
      <button type="submit" class="login-btn">Ingresar</button>
      <button type="button" class="login-link" id="goForgot">¿Olvidaste tu contraseña?</button>
      <button type="button" class="login-link" id="goRegister">Crear cuenta</button>
    </form>`;
  $("goForgot").addEventListener("click", renderForgotPassword);
  $("loginFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("loginEmail").value.trim().toLowerCase();
    const pass  = $("loginPass").value;
    const msg   = $("loginMsg");
    const btn   = e.target.querySelector(".login-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Ingresando..."; }
    try {
      await authApi.login(email, pass);
      await boot();
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = "Ingresar"; }
      msg.innerHTML = `<div class="login-error">Email o contraseña incorrectos.</div>`;
    }
  });
  $("goRegister").addEventListener("click", renderRegister);
}

function renderRegister() {
  const wrap = $("loginFormWrap");
  if (!wrap) return;
  wrap.innerHTML = `
    <form class="login-form" id="regFormEl">
      <label>Nombre<input type="text" id="regNombre" required /></label>
      <label>Apellido<input type="text" id="regApellido" required /></label>
      <label>Email<input type="email" id="regEmail" required /></label>
      <label>Contraseña<input type="password" id="regPass" required /></label>
      <label>Confirmar contraseña<input type="password" id="regPass2" required /></label>
      <div id="regMsg"></div>
      <button type="submit" class="login-btn">Crear cuenta</button>
      <button type="button" class="login-link" id="goLogin">Volver al login</button>
    </form>`;
  $("goLogin").addEventListener("click", renderLogin);
  $("regFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("regMsg");
    const nombre = `${$("regNombre").value.trim()} ${$("regApellido").value.trim()}`.trim();
    const email  = $("regEmail").value.trim().toLowerCase();
    const pass   = $("regPass").value;
    const pass2  = $("regPass2").value;
    if (pass !== pass2) { msg.innerHTML = `<div class="login-error">Las contraseñas no coinciden.</div>`; return; }
    if (pass.length < 6) { msg.innerHTML = `<div class="login-error">La contraseña debe tener al menos 6 caracteres.</div>`; return; }
    const btn = e.target.querySelector(".login-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Enviando..."; }
    try {
      const { session } = await authApi.register(nombre, email, pass);
      if (session) {
        // Cuenta aprobada al instante (sin intervencion de un admin, ver
        // handle_new_user en supabase/migrations/021): ya hay sesion activa
        // y boot() encuentra la pizarra personal recien creada por el
        // trigger, asi que entra directo a la app.
        await boot();
        return;
      }
      // El proyecto exige confirmar el email antes de dar sesion (distinto
      // entre entornos: ver nota de mailer_autoconfirm en 021) -- la cuenta
      // y su pizarra personal ya existen, solo falta que confirme el mail.
      msg.innerHTML = `<div class="login-success">Te mandamos un correo a ${escHtml(email)} para confirmar tu cuenta. Confirmala y volve a entrar.</div>`;
      setTimeout(() => renderLogin(), 3500);
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = "Crear cuenta"; }
      const already = /registered|already/i.test(err && err.message ? err.message : "");
      msg.innerHTML = `<div class="login-error">${already ? "Ya existe un usuario con ese email." : "No se pudo completar el registro."}</div>`;
    }
  });
}

// =========================================================
// Recuperar contraseña — email -> link de un solo uso -> nueva contraseña.
//
// Nota: el pedido original era un flujo por CODIGO de 6 digitos, no por
// link (ver TODO en authApi.requestPasswordReset con el motivo exacto:
// Supabase no deja personalizar la plantilla del email sin plan pago o SMTP
// propio). Mientras tanto usamos el link que Supabase manda por defecto:
// vuelve a esta misma app (redirectTo) con una sesion de recuperacion
// activa, y boot() (ver mas arriba) detecta esa sesion via
// authApi.isPasswordRecovery() y muestra renderNewPassword() directamente,
// sin pasar por el login normal.
// =========================================================

// Clasifica el error de un intento de envio de email: 429 = limite de envios
// (mensaje especifico); cualquier otro status numerico = respuesta real del
// servidor (seguimos igual, sin revelar si el email existe o no); sin status
// = nunca llego a golpear la API (fallo de red real, ahi si avisamos).
function classifyMailError(err) {
  if (err && err.status === 429) return "rate_limited";
  if (err && typeof err.status === "number") return "server_response";
  return "network";
}

function renderForgotPassword() {
  const wrap = $("loginFormWrap");
  if (!wrap) return;

  function showSuccess() {
    wrap.innerHTML = `
      <div class="login-success">Si el email está registrado, te llega un correo con un link para elegir tu nueva contraseña. Revisá también la carpeta de spam.</div>
      <button type="button" class="login-link" id="goLoginFromForgot2">Volver al login</button>`;
    $("goLoginFromForgot2").addEventListener("click", renderLogin);
  }

  wrap.innerHTML = `
    <form class="login-form" id="forgotFormEl">
      <p class="login-sub" style="margin:0 0 4px">Ingresá el email con el que creaste tu usuario. Te vamos a mandar un link para elegir una nueva contraseña.</p>
      <label>Email<input type="email" id="forgotEmail" autocomplete="email" required /></label>
      <div id="forgotMsg"></div>
      <button type="submit" class="login-btn">Enviar link</button>
      <button type="button" class="login-link" id="goLoginFromForgot">Volver al login</button>
    </form>`;
  $("goLoginFromForgot").addEventListener("click", renderLogin);
  $("forgotFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("forgotEmail").value.trim().toLowerCase();
    const msg = $("forgotMsg");
    const btn = e.target.querySelector(".login-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Enviando..."; }
    try {
      await authApi.requestPasswordReset(email);
      showSuccess();
    } catch (err) {
      const kind = classifyMailError(err);
      if (kind === "server_response") { showSuccess(); return; }
      if (btn) { btn.disabled = false; btn.textContent = "Enviar link"; }
      msg.innerHTML = kind === "rate_limited"
        ? `<div class="login-error">Ya pediste un link hace poco. Esperá un minuto y probá de nuevo.</div>`
        : `<div class="login-error">No se pudo enviar el link. Revisá tu conexión e intentá de nuevo.</div>`;
    }
  });
}

function renderNewPassword() {
  const wrap = $("loginFormWrap");
  if (!wrap) return;
  wrap.innerHTML = `
    <form class="login-form" id="newPassFormEl">
      <p class="login-sub" style="margin:0 0 4px">Elegí tu nueva contraseña.</p>
      <label>Nueva contraseña<input type="password" id="newPass1" autocomplete="new-password" required /></label>
      <label>Confirmar contraseña<input type="password" id="newPass2" autocomplete="new-password" required /></label>
      <div id="newPassMsg"></div>
      <button type="submit" class="login-btn">Guardar contraseña</button>
    </form>`;
  $("newPassFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("newPassMsg");
    const p1 = $("newPass1").value;
    const p2 = $("newPass2").value;
    if (p1 !== p2) { msg.innerHTML = `<div class="login-error">Las contraseñas no coinciden.</div>`; return; }
    if (p1.length < 6) { msg.innerHTML = `<div class="login-error">La contraseña debe tener al menos 6 caracteres.</div>`; return; }
    const btn = e.target.querySelector(".login-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
    try {
      await authApi.completePasswordReset(p1);
      state.profile = null;
      wrap.innerHTML = `<div class="login-success">Contraseña actualizada. Iniciá sesión con tu nueva contraseña.</div>`;
      setTimeout(() => renderLogin(), 2500);
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = "Guardar contraseña"; }
      msg.innerHTML = `<div class="login-error">No se pudo actualizar la contraseña. Volvé a pedir un código.</div>`;
    }
  });
}

// Pantalla de desafio de 2FA -- boot() redirige aca (en vez de cargar el
// perfil) cuando la sesion recien autenticada por password esta en aal1 pero
// el usuario tiene un factor TOTP verificado (nextLevel aal2). Quien nunca
// activo 2FA nunca pasa por esta pantalla.
async function renderMfaChallenge() {
  const wrap = $("loginFormWrap");
  if (!wrap) return;
  let factorId = null;
  try {
    const factors = await authApi.mfaListFactors();
    factorId = factors.totp?.find((f) => f.status === "verified")?.id || null;
  } catch (e) { console.error(e); }

  wrap.innerHTML = `
    <form class="login-form" id="mfaChallengeFormEl">
      <p class="login-sub" style="margin:0 0 4px">Ingresá el código de 6 dígitos de tu app de autenticación.</p>
      <label>Código<input type="text" id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required autofocus /></label>
      <div id="mfaChallengeMsg"></div>
      <button type="submit" class="login-btn">Verificar</button>
    </form>
    <button type="button" class="link" id="mfaLogoutBtn" style="margin-top:10px;border:0;background:transparent;cursor:pointer;display:block">Cerrar sesión</button>
  `;

  $("mfaLogoutBtn").addEventListener("click", async () => {
    await authApi.logout();
    showLoginScreen();
  });

  $("mfaChallengeFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("mfaChallengeMsg");
    const code = $("mfaCode").value.trim();
    if (!factorId) {
      msg.innerHTML = `<div class="login-error">No se encontró tu método de verificación. Cerrá sesión y contactá a un administrador.</div>`;
      return;
    }
    const btn = e.target.querySelector(".login-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Verificando..."; }
    try {
      await authApi.mfaChallengeAndVerify(factorId, code);
      await boot();
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = "Verificar"; }
      msg.innerHTML = `<div class="login-error">Código inválido o expirado. Probá de nuevo.</div>`;
    }
  });
}

// =========================================================
// Usuarios view
// =========================================================
function renderUsuarios() {
  const tbActivos = $("tableUsuariosActivos");
  if (!tbActivos) return;
  if (!esAdmin()) { tbActivos.innerHTML = ""; return; }

  const activos = state.usuarios.filter((u) => u.aprobado && u.activo);

  tbActivos.innerHTML = activos.map((u) => `
    <tr>
      <td>${presenceDot(u.id)}</td>
      <td>${escHtml(u.nombre)}</td>
      <td>${escHtml(u.email)}</td>
      <td><span class="rol-badge rol-${u.rol.toLowerCase()}">${u.rol}</span></td>
      <td>${u.ultimoAcceso ? fmtDateTimeNice(u.ultimoAcceso) : "—"}</td>
      <td>
        <div style="display:flex;gap:6px">
          <select class="pill" style="font-size:12px;padding:3px 8px" data-rol-select="${u.id}">
            ${["Admin","Editor","Viewer"].map((r) => `<option ${u.rol === r ? "selected" : ""}>${r}</option>`).join("")}
          </select>
          ${u.id !== state.profile.id ? `<button class="ghost" style="font-size:12px;color:#dc2626" data-desactivar="${u.id}">Desactivar</button>` : ""}
          ${u.id !== state.profile.id ? `<button class="ghost" style="font-size:12px;color:#dc2626" data-eliminar="${u.id}">Eliminar</button>` : ""}
        </div>
      </td>
    </tr>`).join("") || `<tr><td colspan="6">Todavía no hay usuarios activos.</td></tr>`;

  tbActivos.querySelectorAll("[data-eliminar]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const u = state.usuarios.find((x) => x.id === btn.dataset.eliminar);
      if (!u || !confirm(`Eliminar a ${u.nombre} definitivamente?`)) return;
      try {
        await dataApi.deleteProfile(u.id);
        await reloadState();
        renderUsuarios();
      } catch (err) {
        // 23503 = foreign_key_violation: ya creo temas/comentarios/documentos
        // (esas tablas no tienen ON DELETE CASCADE/SET NULL hacia profiles a
        // proposito, para no perder la atribucion de contenido existente) --
        // no se puede borrar de raiz, "Desactivar" es el camino real.
        if (err && err.code === "23503") {
          showToast(`No se puede eliminar a ${u.nombre}: ya creo contenido en la app. Probá "Desactivar" en su lugar.`);
        } else {
          console.error(err);
          showToast("Error: " + (err && err.message ? err.message : err));
        }
      }
    });
  });

  tbActivos.querySelectorAll("[data-rol-select]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const u = state.usuarios.find((x) => x.id === sel.dataset.rolSelect);
      if (u) await withBusy(async () => {
        await dataApi.updateProfileRole(u.id, sel.value);
        await reloadState();
        showToast("Rol actualizado");
      });
    });
  });
  tbActivos.querySelectorAll("[data-desactivar]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const u = state.usuarios.find((x) => x.id === btn.dataset.desactivar);
      if (u && confirm(`Desactivar a ${u.nombre}?`)) {
        await withBusy(async () => { await dataApi.deactivateProfile(u.id); await reloadState(); renderUsuarios(); });
      }
    });
  });
}

// =========================================================
// Vista "Mis pizarras" — pizarras propias (colaboradores, renombrar,
// eliminar) y pizarras donde colaboro (mi rol, salir). A diferencia de
// Usuarios, la ve cualquier usuario logueado, no solo Admin.
// =========================================================
async function renderMisPizarras() {
  const elPropias = $("misPizarrasPropias");
  const elColaboro = $("misPizarrasColaboro");
  if (!elPropias || !elColaboro) return;
  elPropias.innerHTML = `<p style="color:var(--muted);font-size:13px">Cargando...</p>`;
  elColaboro.innerHTML = "";

  let pizarras = [];
  try { pizarras = await pizarraApi.listMyPizarras(); }
  catch (e) {
    console.error(e);
    elPropias.innerHTML = `<p style="color:var(--muted);font-size:13px">No se pudieron cargar tus pizarras.</p>`;
    return;
  }

  const myId = activeUserId();
  const propias = pizarras.filter((p) => p.creadorId === myId);
  const colaboro = pizarras.filter((p) => p.creadorId !== myId);

  elPropias.innerHTML = propias.map((p) => `
    <div class="pizarra-mgmt-row">
      <span class="pizarra-mgmt-main">
        ${icon(p.tipo === "colaborativa" ? "pizarraColaborativa" : "usuario", 18)}
        <span class="pizarra-mgmt-nombre">${escHtml(p.nombre)}</span>
        <span class="pizarra-mgmt-type">${p.tipo === "colaborativa" ? "Colaborativa" : "Personal"}</span>
      </span>
      <span class="pizarra-mgmt-actions">
        <button type="button" class="ghost" data-pizarra-entrar="${p.id}">Entrar</button>
        <button type="button" class="ghost" data-pizarra-colab="${p.id}">Colaboradores</button>
        <button type="button" class="ghost" data-pizarra-renombrar="${p.id}">Renombrar</button>
        ${p.protegida
          ? `<span class="pizarra-mgmt-protegida" title="Esta pizarra no se puede eliminar">Protegida</span>`
          : `<button type="button" class="ghost" style="color:#dc2626" data-pizarra-eliminar="${p.id}">Eliminar</button>`}
      </span>
    </div>
  `).join("") || `<p style="color:var(--muted);font-size:13px">Todavía no administrás ninguna pizarra.</p>`;

  elPropias.querySelectorAll("[data-pizarra-entrar]").forEach((btn) => {
    btn.addEventListener("click", () => enterPizarra(btn.dataset.pizarraEntrar));
  });
  elPropias.querySelectorAll("[data-pizarra-colab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = propias.find((x) => x.id === btn.dataset.pizarraColab);
      if (p) openColaboradoresModal(p.id, p.nombre);
    });
  });
  elPropias.querySelectorAll("[data-pizarra-renombrar]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = propias.find((x) => x.id === btn.dataset.pizarraRenombrar);
      if (p) openRenamePizarraModal(p);
    });
  });
  elPropias.querySelectorAll("[data-pizarra-eliminar]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const p = propias.find((x) => x.id === btn.dataset.pizarraEliminar);
      if (!p || !confirm(`Eliminar la pizarra "${p.nombre}" para siempre? Se borra todo su contenido (temas, hitos, documentos, etc).`)) return;
      const eraActiva = state.currentPizarraId === p.id;
      const ok = await withBusy(() => pizarraApi.deletePizarra(p.id));
      if (!ok) return;
      showToast("Pizarra eliminada");
      // Si era la pizarra abierta, boot() vuelve a decidir donde entrar
      // (misma resolucion que ya usa el flujo de registro nuevo).
      if (eraActiva) await boot(); else await renderMisPizarras();
    });
  });

  let misPermisos = [];
  try { misPermisos = await pizarraApi.listMisColaboraciones(); } catch (e) { console.error(e); }
  const permisoPorPizarra = Object.fromEntries(misPermisos.map((c) => [c.pizarra_id, c.permiso]));

  const filasColaboro = await Promise.all(colaboro.map(async (p) => {
    let dueno = "";
    try {
      const miembros = await pizarraApi.getBoardMembers(p.id);
      dueno = miembros.find((m) => m.id === p.creadorId)?.nombre || "";
    } catch (e) { console.error(e); }
    const permiso = permisoPorPizarra[p.id] === "edit" ? "Editor" : "Visualizador";
    return `
      <div class="pizarra-mgmt-row">
        <span class="pizarra-mgmt-main">
          ${icon("pizarraColaborativa", 18)}
          <span class="pizarra-mgmt-nombre">${escHtml(p.nombre)}</span>
          <span class="pizarra-mgmt-type">${escHtml(permiso)}${dueno ? ` · de ${escHtml(dueno)}` : ""}</span>
        </span>
        <span class="pizarra-mgmt-actions">
          <button type="button" class="ghost" data-pizarra-entrar="${p.id}">Entrar</button>
          <button type="button" class="ghost" style="color:#dc2626" data-pizarra-salir="${p.id}">Salir</button>
        </span>
      </div>`;
  }));

  elColaboro.innerHTML = filasColaboro.join("") || `<p style="color:var(--muted);font-size:13px">Todavía no colaborás en ninguna pizarra ajena.</p>`;

  elColaboro.querySelectorAll("[data-pizarra-entrar]").forEach((btn) => {
    btn.addEventListener("click", () => enterPizarra(btn.dataset.pizarraEntrar));
  });
  elColaboro.querySelectorAll("[data-pizarra-salir]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const p = colaboro.find((x) => x.id === btn.dataset.pizarraSalir);
      if (!p || !confirm(`Salir de la pizarra "${p.nombre}"?`)) return;
      const eraActiva = state.currentPizarraId === p.id;
      const ok = await withBusy(() => pizarraApi.removeColaborador(p.id, myId));
      if (!ok) return;
      showToast("Saliste de la pizarra");
      if (eraActiva) await boot(); else await renderMisPizarras();
    });
  });
}

// Modal chico para renombrar una pizarra sin tocar nada mas (colaboradores,
// columnas, etc quedan intactos: renamePizarra solo escribe pizarras.nombre).
function openRenamePizarraModal(pizarra) {
  els.dynamicForm.innerHTML = `
    <h3>Renombrar pizarra</h3>
    <label>Nombre<input type="text" id="renamePizarraNombre" value="${escHtml(pizarra.nombre)}" required autofocus /></label>
    <div class="btn-group">
      <button class="primary" value="submit">Guardar</button>
      <button class="ghost js-close-modal-form" type="button">Cancelar</button>
    </div>
  `;
  els.dynamicForm.onsubmit = async (e) => {
    e.preventDefault();
    const nombre = document.getElementById("renamePizarraNombre").value.trim();
    if (!nombre) return;
    const ok = await withBusy(async () => {
      await pizarraApi.renamePizarra(pizarra.id, nombre);
      if (state.currentPizarraId === pizarra.id) await reloadState(state.currentPizarraId);
    });
    if (!ok) return;
    els.modalForm.close();
    showToast("Pizarra renombrada");
    await renderMisPizarras();
  };
  els.modalForm.showModal();
}

// =========================================================
// Filter helpers
// =========================================================
function unique(arr) { return [...new Set(arr.filter(Boolean))]; }

function fillFilterOptions() {
  const visibles = state.temas.filter(isTemaVisible);
  fillSelect(els.fResponsable, unique(visibles.map((t) => t.responsable)), "Responsable");
  fillSelect(els.fEstado, state.columnas.slice().sort((a, b) => a.orden - b.orden).map((c) => c.nombre), "Estado");
  fillSelect(els.fPrioridad, ["Alta", "Media", "Baja"], "Prioridad");
  // Solo etiquetas usadas en temas activos (no Cerrado), para no listar etiquetas muertas.
  const etiquetasActivas = unique(
    visibles.filter((t) => !esTemaFinalizado(t)).flatMap((t) => (t.etiquetas || []).map((e) => e.nombre))
  );
  fillSelect(els.fEtiqueta, etiquetasActivas, "Etiquetas");

  // Tabla: una opcion por persona (no por combinacion de responsables).
  fillSelect(els.fTResponsable, unique(visibles.flatMap(ttNombresResp)).sort((a, b) => a.localeCompare(b, "es")), "Responsable");
  fillSelect(els.fTEstado, state.columnas.slice().sort((a, b) => a.orden - b.orden).map((c) => c.nombre), "Estado");
  fillSelect(els.fTPrioridad, ["Alta", "Media", "Baja"], "Prioridad");
  fillSelect(els.fTEtiqueta, etiquetasActivas, "Etiquetas");

  // Dashboard: no cuenta los archivados, asi que sus filtros tampoco.
  const cartera = visibles.filter((t) => !t.esArchivado);
  const porNombre = (lista) => unique(lista).sort((a, b) => a.localeCompare(b, "es"));
  fillSelect(els.dashFPrograma, porNombre(cartera.flatMap((t) => (t.etiquetas || []).map((e) => e.nombre))), "Programa");
  fillSelect(els.dashFResponsable, porNombre(cartera.flatMap(ttNombresResp)), "Responsable");
  fillSelect(els.dashFEstado, state.columnas.filter((c) => !c.esArchivado).sort((a, b) => a.orden - b.orden).map((c) => c.nombre), "Estado");
  fillSelect(els.dashFPrioridad, ["Alta", "Media", "Baja"], "Prioridad");
}

function fillSelect(el, options, placeholder) {
  // Filtro multiseleccion (enhanceMultiSelect): sin opcion placeholder, y
  // se conservan las elegidas que sigan existiendo.
  if (el.multiple) {
    const prev = new Set(selVals(el));
    el.innerHTML = options.map((o) => `<option${prev.has(o) ? " selected" : ""}>${escHtml(o)}</option>`).join("");
    syncMultiSelect(el);
    return;
  }
  const prev = el.value;
  el.innerHTML = `<option value="">${placeholder}</option>` + options.map((o) => `<option>${escHtml(o)}</option>`).join("");
  el.value = options.includes(prev) ? prev : "";
}

// ---------------- Filtros con multiseleccion ----------------
// Menu desplegable multiseleccion segun el manual de marca v3.1 (seccion
// 08). Los <select class="pill"> de filtros (Dashboard, Temas, Tabla) pasan
// a multiple y quedan ocultos: siguen siendo la fuente de verdad, cada
// cambio marca sus <option> y dispara "change", asi los listeners de
// siempre no cambian. Sin nada elegido = sin filtro; varias = cualquiera (OR).
// - Disparador: nombre del filtro / la opcion elegida / filtro + contador
//   azul. Borde azul con seleccion o abierto.
// - Panel (escritorio/tablet): popover anclado abajo (o arriba si no hay
//   lugar), 320px max de ancho y alto, "Seleccionar todo" (con estado
//   parcial) + "Limpiar", casillas de 18px, busqueda desde 8 opciones,
//   punto de color solo en Estado. Cada cambio aplica al instante.
// - Movil (<=640px): hoja inferior sobre velo, opciones de 44px, "Limpiar"
//   arriba y "Listo (n)" al pie; aplica recien al tocar Listo.
// - Teclado: Enter/Espacio/flecha abajo abren; flechas, Inicio/Fin, Espacio
//   alterna, escribir salta por inicial; Esc cierra y vuelve al disparador;
//   Tab cierra. Un solo menu abierto a la vez.
// - Cada opcion elegida aparece como chip de filtro junto a los controles;
//   la x del chip la desmarca.

function selVals(el) { return [...el.selectedOptions].map((o) => o.value).filter(Boolean); }
function matchSel(el, valor) { const v = selVals(el); return !v.length || v.includes(valor); }
function matchSelAny(el, valores) { const v = selVals(el); return !v.length || valores.some((x) => v.includes(x)); }
function clearSel(el) { [...el.options].forEach((o) => (o.selected = false)); syncMultiSelect(el); }

function msIsSheet() { return window.matchMedia("(max-width: 640px)").matches; }
function msNorm(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function msDotColor(nombre) {
  const col = (state.columnas || []).find((c) => c.nombre === nombre);
  if (col?.color) return columnaColorHex(col.color);
  return STATE_COLORS[nombre] || "#94a3b8";
}
function msAnnounce(texto) {
  let live = document.getElementById("msLive");
  if (!live) {
    live = document.createElement("div");
    live.id = "msLive";
    live.className = "sr-only";
    live.setAttribute("aria-live", "polite");
    document.body.appendChild(live);
  }
  live.textContent = "";
  setTimeout(() => { live.textContent = texto; }, 30);
}

function enhanceMultiSelect(el) {
  if (!el || el.multiple) return;
  el.dataset.placeholder = el.options[0]?.textContent || "";
  el.querySelector('option[value=""]')?.remove();
  el.multiple = true;
  el.tabIndex = -1;
  el.setAttribute("aria-hidden", "true");
  const wrap = document.createElement("div");
  wrap.className = "ms";
  wrap.innerHTML = `
    <button type="button" class="ms-trigger" aria-haspopup="listbox" aria-expanded="false">
      <span class="ms-label"></span><span class="ms-badge" hidden></span>${MS_CHEVRON}
    </button>
    <div class="ms-overlay" hidden></div>
    <div class="ms-panel" hidden></div>`;
  el.before(wrap);
  wrap.appendChild(el);
  el._ms = { wrap, draft: null, query: "" };
  const trigger = wrap.querySelector(".ms-trigger");
  const panel = wrap.querySelector(".ms-panel");

  trigger.addEventListener("click", () => (msOpenEl === el ? closeMultiSelect(el, { focus: false }) : openMultiSelect(el)));
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && msOpenEl !== el) { e.preventDefault(); openMultiSelect(el); }
  });
  wrap.querySelector(".ms-overlay").addEventListener("click", () => closeMultiSelect(el));

  panel.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest(".ms-clear")) { msSetSelected(el, new Set()); return; }
    if (t.closest(".ms-done")) { msCommitDraft(el); closeMultiSelect(el); return; }
    const row = t.closest(".ms-opt");
    if (row) msToggleRow(el, row);
  });
  panel.addEventListener("input", (e) => {
    if (!e.target.classList.contains("ms-search-input")) return;
    el._ms.query = e.target.value;
    renderMultiSelectPanel(el, { keepSearchFocus: true });
  });
  panel.addEventListener("keydown", (e) => msPanelKeydown(el, e));

  // Hoja movil: arrastrar el agarre hacia abajo la cierra (sin aplicar).
  let dragY = null;
  panel.addEventListener("touchstart", (e) => { if (e.target.closest(".ms-grab, .ms-sheet-title")) dragY = e.touches[0].clientY; }, { passive: true });
  panel.addEventListener("touchmove", (e) => {
    if (dragY == null) return;
    const dy = Math.max(0, e.touches[0].clientY - dragY);
    panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  panel.addEventListener("touchend", (e) => {
    if (dragY == null) return;
    const dy = e.changedTouches[0].clientY - dragY;
    dragY = null;
    panel.style.transform = "";
    if (dy > 80) closeMultiSelect(el);
  });

  syncMultiSelect(el);
}

function msSelected(el) { return el._ms.draft ? new Set(el._ms.draft) : new Set(selVals(el)); }
function msVisibleOptions(el) {
  const q = msNorm(el._ms.query.trim());
  return [...el.options].map((o, i) => ({ i, value: o.value, text: o.textContent }))
    .filter((o) => !q || msNorm(o.text).includes(q));
}
function msSetSelected(el, set) {
  if (el._ms.draft) {
    el._ms.draft = set;
    renderMultiSelectPanel(el);
    return;
  }
  [...el.options].forEach((o) => (o.selected = set.has(o.value)));
  syncMultiSelect(el);
  renderMultiSelectPanel(el);
  el.dispatchEvent(new Event("change"));
}
function msCommitDraft(el) {
  if (!el._ms.draft) return;
  const set = el._ms.draft;
  el._ms.draft = null;
  msSetSelected(el, set);
}
function msToggleRow(el, row) {
  const set = msSelected(el);
  if (row.dataset.key === "all") {
    const vis = msVisibleOptions(el).map((o) => o.value);
    const todos = vis.length && vis.every((v) => set.has(v));
    vis.forEach((v) => (todos ? set.delete(v) : set.add(v)));
  } else {
    const o = el.options[Number(row.dataset.key)];
    if (!o) return;
    set.has(o.value) ? set.delete(o.value) : set.add(o.value);
  }
  msSetSelected(el, set);
}

function openMultiSelect(el) {
  if (msOpenEl && msOpenEl !== el) closeMultiSelect(msOpenEl, { focus: false });
  const { wrap } = el._ms;
  const trigger = wrap.querySelector(".ms-trigger");
  const panel = wrap.querySelector(".ms-panel");
  const sheet = msIsSheet();
  el._ms.query = "";
  el._ms.draft = sheet ? new Set(selVals(el)) : null;
  wrap.classList.toggle("is-sheet", sheet);
  wrap.classList.add("open");
  trigger.setAttribute("aria-expanded", "true");
  panel.hidden = false;
  wrap.querySelector(".ms-overlay").hidden = !sheet;
  if (sheet) document.documentElement.classList.add("ms-lock");
  renderMultiSelectPanel(el);
  // Popover: abajo del disparador, o arriba si abajo no entra.
  wrap.classList.remove("up");
  if (!sheet) {
    const r = trigger.getBoundingClientRect();
    const alto = Math.min(panel.scrollHeight, 340);
    if (window.innerHeight - r.bottom < alto + 12 && r.top > window.innerHeight - r.bottom) wrap.classList.add("up");
  }
  msOpenEl = el;
  document.addEventListener("pointerdown", msOnOutside, true);
  // Foco a la primera opcion elegida, o a la primera de la lista.
  const rows = [...panel.querySelectorAll('.ms-opt:not([data-key="all"])')];
  (rows.find((r) => r.getAttribute("aria-selected") === "true") || rows[0] || panel.querySelector(".ms-search-input"))?.focus();
}
function msOnOutside(e) {
  if (msOpenEl && !msOpenEl._ms.wrap.contains(e.target)) closeMultiSelect(msOpenEl, { focus: false });
}
function closeMultiSelect(el, { focus = true } = {}) {
  const { wrap } = el._ms;
  if (!wrap.classList.contains("open")) return;
  el._ms.draft = null;
  el._ms.query = "";
  wrap.classList.remove("open", "up", "is-sheet");
  wrap.querySelector(".ms-trigger").setAttribute("aria-expanded", "false");
  wrap.querySelector(".ms-panel").hidden = true;
  wrap.querySelector(".ms-overlay").hidden = true;
  document.documentElement.classList.remove("ms-lock");
  document.removeEventListener("pointerdown", msOnOutside, true);
  if (msOpenEl === el) msOpenEl = null;
  const n = selVals(el).length;
  msAnnounce(n === 1 ? "1 seleccionado" : `${n} seleccionados`);
  if (focus) wrap.querySelector(".ms-trigger").focus();
}

function renderMultiSelectPanel(el, { keepSearchFocus = false } = {}) {
  const { wrap } = el._ms;
  const panel = wrap.querySelector(".ms-panel");
  if (panel.hidden) return;
  const focusedKey = document.activeElement?.closest?.(".ms-opt")?.dataset.key;
  const ph = el.dataset.placeholder || "";
  const total = el.options.length;
  const sel = msSelected(el);
  const vis = msVisibleOptions(el);
  const sheet = wrap.classList.contains("is-sheet");
  const conDot = el.dataset.dots === "estado";
  const visSel = vis.filter((o) => sel.has(o.value)).length;
  const masterState = !vis.length || visSel === 0 ? "off" : visSel === vis.length ? "on" : "mixed";
  const box = (st) => `<span class="ms-box${st !== "off" ? " on" : ""}">${st === "on" ? MS_CHECK : st === "mixed" ? MS_DASH : ""}</span>`;
  const head = sheet
    ? `<div class="ms-grab" aria-hidden="true"></div>
       <div class="ms-sheet-title"><span>${escHtml(ph)}</span>${total ? `<button type="button" class="ms-clear ms-link">Limpiar</button>` : ""}</div>`
    : "";
  const search = total >= MS_SEARCH_MIN
    ? `<label class="ms-search">${icon("buscar", 14)}<input type="text" class="ms-search-input" placeholder="Buscar ${escHtml(ph.toLowerCase())}" value="${escHtml(el._ms.query)}" aria-label="Buscar ${escHtml(ph.toLowerCase())}" /></label>`
    : "";
  const master = total > 2 && vis.length
    ? `<div class="ms-opt ms-master" role="option" tabindex="-1" data-key="all" aria-selected="${masterState === "on"}">
         ${box(masterState)}<span class="ms-opt-text">Seleccionar todo</span>
         ${sheet ? "" : `<button type="button" class="ms-clear ms-link" tabindex="-1">Limpiar</button>`}
       </div><div class="ms-sep" role="presentation"></div>`
    : "";
  const opts = vis.map((o) => {
    const on = sel.has(o.value);
    return `<div class="ms-opt" role="option" tabindex="-1" data-key="${o.i}" aria-selected="${on}">
      ${box(on ? "on" : "off")}${conDot ? `<span class="ms-dot" style="background:${msDotColor(o.value)}"></span>` : ""}<span class="ms-opt-text">${escHtml(o.text)}</span>
    </div>`;
  }).join("");
  const vacio = !total ? `<div class="ms-empty">Sin opciones</div>` : !vis.length ? `<div class="ms-empty">Sin resultados</div>` : "";
  const foot = sheet ? `<div class="ms-sheet-foot"><button type="button" class="primary ms-done">Listo (${sel.size})</button></div>` : "";
  panel.innerHTML = `${head}${search}
    <div class="ms-list" role="listbox" aria-multiselectable="true" aria-label="${escHtml(ph)}">${master}${opts}${vacio}</div>${foot}`;
  if (keepSearchFocus) {
    const inp = panel.querySelector(".ms-search-input");
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  } else if (focusedKey != null) {
    panel.querySelector(`.ms-opt[data-key="${focusedKey}"]`)?.focus();
  }
}

function msPanelKeydown(el, e) {
  const panel = el._ms.wrap.querySelector(".ms-panel");
  const rows = [...panel.querySelectorAll(".ms-opt")];
  const inSearch = e.target.classList?.contains("ms-search-input");
  const idx = rows.indexOf(document.activeElement);
  const go = (i) => { e.preventDefault(); rows[Math.max(0, Math.min(rows.length - 1, i))]?.focus(); };
  switch (e.key) {
    case "Escape": e.preventDefault(); e.stopPropagation(); closeMultiSelect(el); return;
    case "Tab": closeMultiSelect(el, { focus: false }); return;
    case "ArrowDown": return go(idx + 1);
    case "ArrowUp":
      if (idx <= 0 && panel.querySelector(".ms-search-input")) { e.preventDefault(); panel.querySelector(".ms-search-input").focus(); return; }
      return go(idx - 1);
    case "Home": if (!inSearch) go(0); return;
    case "End": if (!inSearch) go(rows.length - 1); return;
    case " ":
    case "Enter":
      if (inSearch && e.key === " ") return;
      if (idx >= 0) { e.preventDefault(); msToggleRow(el, rows[idx]); }
      return;
    default:
      // Escribir salta a la opcion que empieza con esas letras.
      if (!inSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ms = el._ms;
        ms.typed = (Date.now() - (ms.typedAt || 0) < 700 ? ms.typed || "" : "") + msNorm(e.key);
        ms.typedAt = Date.now();
        const hit = rows.find((r) => r.dataset.key !== "all" && msNorm(r.textContent.trim()).startsWith(ms.typed));
        if (hit) { e.preventDefault(); hit.focus(); }
      }
  }
}

function syncMultiSelect(el) {
  const wrap = el.parentElement;
  if (!wrap?.classList.contains("ms")) return;
  const vals = selVals(el);
  const ph = el.dataset.placeholder || "";
  // data-vacio: texto sin nada elegido cuando el nombre del filtro ya esta
  // escrito arriba (Dashboard).
  const vacio = el.dataset.vacio;
  wrap.querySelector(".ms-label").textContent = vals.length === 1 ? vals[0] : !vals.length && vacio ? vacio : ph;
  const badge = wrap.querySelector(".ms-badge");
  badge.hidden = vals.length < 2;
  badge.textContent = vals.length;
  const trigger = wrap.querySelector(".ms-trigger");
  trigger.title = vals.length ? `${ph}: ${vals.join(", ")}` : ph;
  if (vacio) trigger.setAttribute("aria-label", `${ph}: ${vals.join(", ") || vacio}`);
  trigger.disabled = el.options.length === 0;
  wrap.classList.toggle("has-value", vals.length > 0);
  renderMultiSelectChips(wrap.closest(".filter-pills"));
  if (!el._ms?.draft) renderMultiSelectPanel(el);
}

// Chips de filtro: una por opcion elegida, junto a los controles de la barra.
function renderMultiSelectChips(bar) {
  if (!bar) return;
  const ultimo = [...bar.querySelectorAll(".ms")].pop();
  if (!ultimo) return;
  let box = bar.querySelector(".ms-chips");
  if (!box) {
    box = document.createElement("div");
    box.className = "ms-chips";
    box.addEventListener("click", (e) => {
      const x = e.target.closest(".ms-chip-x");
      if (!x) return;
      const sel = document.getElementById(x.dataset.sel);
      const o = sel && [...sel.options].find((op) => op.value === x.dataset.v);
      if (!o) return;
      o.selected = false;
      syncMultiSelect(sel);
      sel.dispatchEvent(new Event("change"));
    });
  }
  // Siempre despues del ultimo filtro (los filtros se arman de a uno).
  if (ultimo.nextElementSibling !== box) ultimo.after(box);
  box.innerHTML = [...bar.querySelectorAll(".ms > select")].flatMap((sel) =>
    selVals(sel).map((v) => `<span class="ms-chip">${escHtml(v)}<button type="button" class="ms-chip-x" data-sel="${sel.id}" data-v="${escHtml(v)}" aria-label="Quitar filtro ${escHtml(v)}" title="Quitar">${icon("cerrar", 12)}</button></span>`)
  ).join("");
  box.hidden = !box.innerHTML;
}

// Nombre de etiqueta -> color (nombre de TAG_COLORS o hex legado). Catalogo
// (state.etiquetas) primero, y si una etiqueta no esta ahi (legado suelto en
// un tema) se completa con el primer uso que se encuentre.
function tagColorMap() {
  const map = new Map();
  (state.etiquetas || []).forEach((e) => { if (e.nombre) map.set(e.nombre, e.color); });
  state.temas.forEach((t) => (t.etiquetas || []).forEach((e) => { if (e.nombre && !map.has(e.nombre)) map.set(e.nombre, e.color); }));
  return map;
}

// Cartera del Dashboard sin ningun filtro (solo visibilidad/archivado): es
// tambien lo unico que tiene sentido guardar como foto historica -- una foto
// por cada combinacion posible de filtros no tendria utilidad ninguna.
function dashboardTrueBaseTemas() {
  return state.temas.filter(isTemaVisible).filter((t) => !t.esArchivado);
}

// Hitos que cuentan para vistas, alertas y reportes: un tema con "usa
// hitos" apagado (ver 038_temas_usa_hitos.sql) no muestra los suyos, aunque
// los tenga guardados. El formulario del tema sigue usando t.hitos directo.
function hitosDe(t) {
  return t && t.usaHitos !== false ? (t.hitos || []) : [];
}

// Si la tarjeta usa hitos y alguno tiene fecha, el vencimiento del tema es
// la fecha del ULTIMO hito (la mas tardia, este cerrado o no). null = el
// tema no tiene hitos con fecha y conserva su vencimiento propio.
function fechaLimiteDesdeHitos(t) {
  const fechas = hitosDe(t).map((h) => h.fechaLimite).filter(Boolean).sort();
  return fechas.length ? fechas[fechas.length - 1] : null;
}

// Aplica fechaLimiteDesdeHitos al tema (en memoria y, si ya existe en la
// base, tambien en Supabase) y actualiza el campo del formulario si esta
// abierto. Se llama despues de agregar/editar/borrar un hito.
async function sincronizarFechaTema(tema) {
  const f = fechaLimiteDesdeHitos(tema);
  const input = document.getElementById("taskFechaLimiteInput");
  if (input) {
    input.readOnly = Boolean(f);
    input.classList.toggle("fecha-desde-hitos", Boolean(f));
    input.title = f ? "Se toma de la fecha del ultimo hito" : "";
  }
  if (!f || f === tema.fechaLimite) return;
  tema.fechaLimite = f;
  if (input) { input.value = f; input.dispatchEvent(new Event("input")); }
  if (!isPersistedTema(tema)) return;
  try {
    await dataApi.setTemaFechaLimite(tema.id, f);
  } catch (err) {
    console.error(err);
    showToast("No se pudo actualizar el vencimiento del tema");
  }
}

function computeDashboardKpis(temas) {
  const today = fmtDate(new Date());
  const allHitos = temas.flatMap(hitosDe);
  const activos = temas.filter((t) => !esTemaFinalizado(t)).length;
  const vencidosTemas = temas.filter((t) => !esTemaFinalizado(t) && daysUntil(t.fechaLimite) < 0).length;
  const hitosVencidos = allHitos.filter((h) => h.estado !== "Cerrado" && daysUntil(h.fechaLimite) < 0).length;
  const sinActividad = temas.filter((t) => !esTemaFinalizado(t) && daysBetween(t.ultimaActualizacion, today) > 14).length;
  const bloqueados = temas.filter((t) => t.estado === "Bloqueado").length;
  const temasCerrados = temas.filter((t) => esTemaFinalizado(t));
  const cerradosHoy = temasCerrados.filter((t) => t.fechaCierre === today).length;
  const cerradosHistoricos = temasCerrados.length;
  const tiempoPromResolucion = avgResolutionDays(temas);
  return { activos, vencidosTemas, hitosVencidos, sinActividad, bloqueados, cerradosHoy, cerradosHistoricos, tiempoPromResolucion };
}

// Guarda la foto de "hoy" (una sola vez por pizarra+dia+sesion). Sin
// gating de rol en el cliente: la RLS de dashboard_kpi_snapshots decide
// si este usuario puede escribir (can_edit_board) -- un Viewer sin
// permiso simplemente no deja rastro ese dia, sin romper nada.
async function maybeSaveKpiSnapshot(pizarraId, kpisHoy) {
  const hoy = fmtDate(new Date());
  const key = `${pizarraId}:${hoy}`;
  if (kpiSnapshotSavedKey === key) return;
  kpiSnapshotSavedKey = key;
  try {
    await pizarraApi.upsertKpiSnapshotToday(pizarraId, hoy, kpisHoy);
  } catch {
    // no critico: sin permiso de edicion en esta pizarra, o error de red.
  }
}
// Buscador general (q ya en minusculas): datos del tema o de sus hitos.
function temaCoincideBusqueda(t, q) {
  if (!q) return true;
  const blobTema = [t.id, t.nombre, t.expediente, t.responsable, t.solicitante, t.descripcion, t.estado].join(" ").toLowerCase();
  if (blobTema.includes(q)) return true;
  return hitosDe(t).some((h) => [h.nombre, h.responsable, h.descripcion || "", h.estado, h.expediente || ""].join(" ").toLowerCase().includes(q));
}

function getFilteredTemas() {
  const q = (els.globalSearch.value || "").trim().toLowerCase();
  const results = state.temas.filter((t) => {
    if (!isTemaVisible(t)) return false;
    if (showMisTemasOnly && !t.responsable.includes(activeUserName())) return false;
    if (!matchSel(els.fResponsable, t.responsable)) return false;
    if (!matchSel(els.fEstado, t.estado)) return false;
    if (!matchSel(els.fPrioridad, t.prioridad)) return false;
    if (!matchSelAny(els.fEtiqueta, (t.etiquetas || []).map((e) => e.nombre))) return false;
    return temaCoincideBusqueda(t, q);
  });
  const sc = $("searchCount");
  if (sc) {
    if (q) { sc.textContent = `${results.length} tema${results.length !== 1 ? "s" : ""} encontrado${results.length !== 1 ? "s" : ""}`; sc.classList.remove("hidden"); }
    else sc.classList.add("hidden");
  }
  return results;
}

// Filtra state.temas segun el panel "Personalizar reporte" de la vista Reportes —
// estado independiente de los filtros globales de arriba (fResponsable, fEstado, etc).
function getReportTemas(filters) {
  const f = filters || state.reportFilters;
  const dependenciasSet = f.dependencias.length
    ? new Set(
        state.responsables
          .filter((r) => f.dependencias.includes(r.dependencia))
          .map((r) => [r.nombre, r.apellido].filter(Boolean).join(" "))
      )
    : null;
  return state.temas.filter((t) => {
    if (!isTemaVisible(t)) return false;
    if (t.privado && !f.incluirPrivados) return false;
    if (f.dateFrom && (t[f.dateField] || "") < f.dateFrom) return false;
    if (f.dateTo && (t[f.dateField] || "") > f.dateTo) return false;
    if (f.estados.length && !f.estados.includes(t.estado)) return false;
    if (f.prioridades.length && !f.prioridades.includes(t.prioridad)) return false;
    const nombresTema = (t.responsable || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (f.responsables.length && !f.responsables.some((r) => nombresTema.includes(r))) return false;
    if (dependenciasSet && !nombresTema.some((n) => dependenciasSet.has(n))) return false;
    if (f.etiquetas.length && !(t.etiquetas || []).some((e) => f.etiquetas.includes(e.nombre))) return false;
    if (f.expediente && !(t.expediente || "").toLowerCase().includes(f.expediente.toLowerCase())) return false;
    if (f.soloVencidos && !(!esTemaFinalizado(t) && daysUntil(t.fechaLimite) < 0)) return false;
    if (f.soloConExpediente && !t.expediente) return false;
    return true;
  });
}

// =========================================================
// Render orchestrator
// =========================================================
function isKnownResp(singleName) {
  const n = (singleName || "").trim();
  if (!n) return false;
  return state.responsables.some((r) => [r.nombre, r.apellido].filter(Boolean).join(" ") === n);
}

function respDisplay(name) {
  if (!name || !name.trim()) return `<span class="resp-unassigned">${icon("alerta", 12)} Sin responsable</span>`;
  return name.split(",").map((s) => {
    const p = s.trim();
    if (!p) return "";
    if (!isKnownResp(p)) {
      return `<span class="resp-unknown" title="No registrado en la base de responsables">${icon("alerta", 12)} ${escHtml(p)}</span>`;
    }
    return escHtml(p);
  }).filter(Boolean).join(", ");
}

function renderAll() {
  fillFilterOptions();
  renderDashboard();
  renderAgenda();
  renderTabla();
  renderExpedientes();
  renderNotas();
  renderAlertas();
  renderReportes();
  renderResponsables();
  renderConfig();
  updateSortHeaders();
  updateHeaderForRole();
}

function renderConfig() {
  const user = getSessionUser();
  if (user) {
    els.cfgNombre.value = user.nombre;
    els.cfgEmail.value = user.email;
  }
  const topbarAv = $("topbarAvatar");
  if (user) {
    const initials = user.nombre.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    if (els.userMenuName) els.userMenuName.textContent = user.nombre;
    if (els.dropdownUserName) els.dropdownUserName.textContent = user.nombre;
    if (topbarAv) topbarAv.textContent = initials;
  } else {
    if (els.userMenuName) els.userMenuName.textContent = state.config.currentUser;
    if (els.dropdownUserName) els.dropdownUserName.textContent = state.config.currentUser;
  }
}

// 2FA opcional (TOTP) -- solo se pide/consulta cuando el usuario entra a
// Configuracion (ver showView), no en cada renderAll() como renderConfig().
let mfaFactorsCache = null;

async function renderSeguridadCard() {
  if (!els.mfaCardBody) return;
  try { mfaFactorsCache = await authApi.mfaListFactors(); }
  catch (e) { console.error(e); mfaFactorsCache = null; }

  const factor = mfaFactorsCache?.totp?.find((f) => f.status === "verified") || null;
  els.mfaCardBody.innerHTML = factor
    ? `
      <p>Activada — método agregado el ${fmtDateNice(String(factor.created_at).slice(0, 10))}.</p>
      <button type="button" class="ghost" id="mfaDisableBtn" style="color:#dc2626">Desactivar</button>
    `
    : `
      <p style="color:var(--muted)">No está activada. Sumá un paso extra de seguridad con una app de autenticación (Google Authenticator, Authy, etc).</p>
      <button type="button" class="primary" id="mfaEnableBtn">Activar</button>
    `;

  $("mfaEnableBtn")?.addEventListener("click", openMfaEnrollModal);
  $("mfaDisableBtn")?.addEventListener("click", async () => {
    if (!confirm("¿Desactivar la verificación en dos pasos? Ya no se te va a pedir un código extra al iniciar sesión.")) return;
    const ok = await withBusy(() => authApi.mfaUnenroll(factor.id));
    if (ok) { showToast("Autenticación de dos factores desactivada."); renderSeguridadCard(); }
  });
}

// Modal de enrolamiento: se abre ya (con un placeholder) y se puebla cuando
// responde enroll(), mismo patron que openColaboradoresModal -- se percibe
// mas rapido que esperar a la red antes de mostrar el dialog. La limpieza
// del factor sin verificar se engancha al evento nativo "close" del dialog
// (no solo al click de Cancelar) para cubrir tambien la tecla Escape.
function openMfaEnrollModal() {
  let verified = false;
  let factorId = null;

  els.dynamicForm.innerHTML = `<p style="color:var(--muted)">Generando código...</p>`;
  els.modalForm.showModal();

  const onClose = () => {
    els.modalForm.removeEventListener("close", onClose);
    if (!verified && factorId) authApi.mfaUnenroll(factorId).catch(() => {});
  };
  els.modalForm.addEventListener("close", onClose);

  authApi.mfaEnroll().then((data) => {
    factorId = data.id;
    const qrSvg = DOMPurify.sanitize(data.totp.qr_code, { USE_PROFILES: { svg: true, svgFilters: true } });
    els.dynamicForm.innerHTML = `
      <h3>Activar verificación en dos pasos</h3>
      <p>Escaneá este código con tu app de autenticación:</p>
      <div style="display:flex;justify-content:center;margin:12px 0">${qrSvg}</div>
      <p style="font-size:12px;color:var(--muted)">¿No podés escanear? Ingresá este código manualmente: <code>${escHtml(data.totp.secret)}</code></p>
      <label>Código de 6 dígitos<input id="mfaEnrollCode" type="text" inputmode="numeric" maxlength="6" required autofocus /></label>
      <div id="mfaEnrollMsg"></div>
      <div class="btn-group" style="justify-content:flex-end;margin-top:6px">
        <button class="primary" type="submit">Verificar y activar</button>
        <button class="ghost js-close-modal-form" type="button">Cancelar</button>
      </div>
    `;
    els.dynamicForm.onsubmit = async (e) => {
      e.preventDefault();
      const code = $("mfaEnrollCode").value.trim();
      const msg = $("mfaEnrollMsg");
      try {
        await authApi.mfaChallengeAndVerify(factorId, code);
        verified = true;
        els.modalForm.close();
        showToast("Autenticación de dos factores activada.");
        renderSeguridadCard();
      } catch (err) {
        msg.innerHTML = `<div class="login-error">Código inválido. Probá de nuevo.</div>`;
      }
    };
  }).catch(() => {
    els.dynamicForm.innerHTML = `<div class="login-error">No se pudo generar el código. Cerrá esta ventana y probá de nuevo.</div>`;
  });
}

// =========================================================
// DASHBOARD — tablero de control de gestion
// =========================================================
// datosDashboard() calcula todo; renderDashboard() lo dibuja y el informe
// (src/dashboardInforme.js) usa los mismos datos, asi pantalla, PDF y Excel
// no pueden dar numeros distintos.

// Los <select> son la unica fuente de los filtros. "Programa" = etiquetas.
function dashSeleccion() {
  return {
    etiqueta: selVals(els.dashFPrograma), responsable: selVals(els.dashFResponsable),
    estado: selVals(els.dashFEstado), prioridad: selVals(els.dashFPrioridad)
  };
}

// `sin` deja afuera un filtro: los graficos de responsables y de etiquetas
// muestran siempre todas sus barras (atenuadas las no elegidas), para poder
// cambiar o sumar otra con un clic.
function dashTemas(sin = "") {
  const f = dashSeleccion();
  const pasa = (clave, valores) => clave === sin || !f[clave].length || valores.some((v) => f[clave].includes(v));
  return dashboardTrueBaseTemas().filter((t) =>
    pasa("etiqueta", (t.etiquetas || []).map((e) => e.nombre)) && pasa("responsable", ttNombresResp(t)) &&
    pasa("estado", [t.estado]) && pasa("prioridad", [t.prioridad]));
}

// Clic en una barra o en un estado: elige solo ese valor (o lo saca, si ya
// era el unico). Con Ctrl/Cmd se suma o se saca de los ya elegidos.
function dashAlternarFiltro(clave, valor, sumar) {
  const sel = { etiqueta: els.dashFPrograma, responsable: els.dashFResponsable, estado: els.dashFEstado }[clave];
  const actuales = selVals(sel);
  const ya = actuales.includes(valor);
  const nuevos = sumar
    ? (ya ? actuales.filter((v) => v !== valor) : [...actuales, valor])
    : (ya && actuales.length === 1 ? [] : [valor]);
  [...sel.options].forEach((o) => (o.selected = nuevos.includes(o.value)));
  syncMultiSelect(sel);
  renderDashboard();
}

// Cuantos temas tienen cada valor. Un tema suma una vez por valor, aunque lo
// tenga repetido.
function dashContar(temas, valores) {
  const m = new Map();
  temas.forEach((t) => unique(valores(t)).forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
  return [...m].map(([nombre, cant]) => ({ nombre, cant }))
    .sort((a, b) => b.cant - a.cant || a.nombre.localeCompare(b.nombre, "es"));
}

// Etiquetas: toda la cartera. Responsables: solo temas activos.
function dashPorEtiqueta(temas) { return dashContar(temas, (t) => (t.etiquetas || []).map((e) => e.nombre)); }
function dashPorResponsable(temas) {
  return dashContar(temas.filter((t) => !esTemaFinalizado(t)), (t) => {
    const nombres = ttNombresResp(t);
    return nombres.length ? nombres : ["Sin responsable"];
  });
}

// Cada hito cae en un solo grupo: primero si esta cumplido, despues por su
// fecha y recien al final por su estado.
const DASH_HITOS = [
  { clave: "cumplidos", nombre: "Cumplidos", tono: "ok" }, { clave: "vencidos", nombre: "Vencidos", tono: "crit" },
  { clave: "ejecucion", nombre: "En ejecución", tono: "info" }, { clave: "proximos", nombre: "Próximos a vencer", tono: "warn" },
  { clave: "bloqueados", nombre: "Bloqueados", tono: "crit" }, { clave: "pendientes", nombre: "Pendientes", tono: "none" }
];
function dashGrupoHito(h) {
  if (h.estado === "Cerrado") return "cumplidos";
  const dias = h.fechaLimite ? daysUntil(h.fechaLimite) : Infinity;
  if (dias < 0) return "vencidos";
  if (dias <= 7) return "proximos";
  if (h.estado === "Bloqueado") return "bloqueados";
  return h.estado === "Pendiente" ? "pendientes" : "ejecucion";
}

function datosDashboard() {
  const hoy = fmtDate(new Date());
  const sel = dashSeleccion();
  const temas = dashTemas();
  const abierto = (t) => !esTemaFinalizado(t);
  const activos = temas.filter(abierto);

  const etiquetas = dashPorEtiqueta(dashTemas("etiqueta"));
  const responsables = dashPorResponsable(dashTemas("responsable"));

  const antiguedad = [["0 a 15 días", 15], ["16 a 30 días", 30], ["31 a 60 días", 60], ["61 a 90 días", 90], ["Más de 90 días", Infinity]]
    .map(([nombre, hasta]) => ({ nombre, hasta, cant: 0 }));
  const conInicio = activos.filter((t) => t.fechaInicio);
  conInicio.forEach((t) => antiguedad.find((x) => daysBetween(t.fechaInicio, hoy) <= x.hasta).cant++);

  // Semanas de lunes a domingo; la ultima es la actual.
  const lunes = sumarDias(hoy, -((new Date(`${hoy}T00:00:00`).getDay() + 6) % 7));
  const semanas = Array.from({ length: 8 }, (_, i) => {
    const desde = sumarDias(lunes, 7 * (i - 7)), hasta = sumarDias(desde, 6);
    const en = (f) => Boolean(f) && f >= desde && f <= hasta;
    return { nombre: fmtDateFeed(desde), ingresados: temas.filter((t) => en(t.fechaInicio)).length, cerrados: temas.filter((t) => !abierto(t) && en(t.fechaCierre)).length };
  });

  const grupos = temas.flatMap(hitosDe).map(dashGrupoHito);
  const hitos = DASH_HITOS.map((x) => ({ ...x, cant: grupos.filter((g) => g === x.clave).length }))
    .filter((x) => x.cant || x.clave !== "bloqueados");

  return {
    hoy, sel, hitos, etiquetas, responsables, antiguedad, semanas,
    pizarra: state.pizarraActual?.nombre || "",
    total: temas.length, cartera: dashboardTrueBaseTemas().length,
    kpis: computeDashboardKpis(temas),
    alta: activos.filter((t) => t.prioridad === "Alta").length,
    sinInicio: activos.length - conInicio.length,
    estados: dashContar(activos, (t) => [t.estado]).map((e) => ({ ...e, texto: REPORT_ESTADO_DISPLAY[e.nombre] || e.nombre })),
    totalHitos: grupos.length,
    avance: activos.filter((t) => hitosDe(t).length).map((t) => {
      const hechos = hitosDe(t).filter((h) => h.estado === "Cerrado").length, total = hitosDe(t).length;
      return { id: t.id, nombre: t.nombre, hechos, total, pct: Math.round((hechos / total) * 100) };
    }).sort((a, b) => b.pct - a.pct || b.total - a.total),
    atencion: activos.filter((t) => daysUntil(t.fechaLimite) < 0)
      .sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite))
      .map((t) => ({ tema: t, atraso: -daysUntil(t.fechaLimite) })),
    actividad: temas.flatMap((t) => (t.historial || []).map((h) => ({ ...h, temaId: t.id, temaNombre: t.nombre })))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, DASH_FILAS)
  };
}

function dashPct(v, total, conDecimal = false) {
  if (!total) return "0\u00a0%";
  const n = ((v / total) * 100).toFixed(1).replace(".", ",");
  return `${conDecimal ? n : n.replace(",0", "")}\u00a0%`; // espacio que no corta el renglon
}
function dashCant(n, uno, varios) { return `${n} ${n === 1 ? uno : varios}`; }

// Primeras N barras y una ultima "Resto (n)". Las elegidas en el filtro se
// muestran siempre, aunque caigan en el resto.
function dashConResto(filas, elegidas, max = DASH_BARRAS) {
  if (filas.length <= max + 1) return { filas, resto: [] };
  const resto = filas.slice(max).filter((f) => !elegidas.includes(f.nombre));
  const visibles = filas.filter((f) => !resto.includes(f));
  return { filas: resto.length ? [...visibles, { nombre: `Resto (${resto.length})`, cant: sum(resto.map((f) => f.cant)), esResto: true }] : visibles, resto };
}

function dashBarrasHtml(clave, filas, elegidas) {
  if (!filas.length) return `<p class="dg-vacio">Sin temas para mostrar.</p>`;
  const max = Math.max(...filas.map((f) => f.cant));
  return `<div class="dg-barras">${filas.map((f) => {
    const fija = f.esResto || f.nombre === "Sin responsable";
    const color = fija ? "resto" : f.nombre.toLowerCase() === "procrear" ? "procrear" : "blue";
    const cuerpo = `<span class="dg-barra-n">${escHtml(f.nombre)}</span><span class="dg-barra-t"><i style="width:calc((100% - 34px) * ${(f.cant / max).toFixed(4)});background:var(--dg-${color})"></i><b>${f.cant}</b></span>`;
    const atenuada = elegidas.length && !elegidas.includes(f.nombre) ? " atenuada" : "";
    return fija
      ? `<div class="dg-barra${atenuada}">${cuerpo}</div>`
      : `<button type="button" class="dg-barra${atenuada}" data-foco="${clave}:${escHtml(f.nombre)}" data-dash-filtro="${clave}" data-valor="${escHtml(f.nombre)}" aria-pressed="${elegidas.includes(f.nombre)}" title="${escHtml(f.nombre)}: ${dashCant(f.cant, "tema", "temas")}. Clic para filtrar; Ctrl + clic para sumar.">${cuerpo}</button>`;
  }).join("")}</div>`;
}

function dashColorEstado(nombre) {
  if (DASH_ESTADO_TONO[nombre]) return `var(--dg-${DASH_ESTADO_TONO[nombre]})`;
  const col = state.columnas.find((c) => c.nombre === nombre);
  return col ? columnaColorHex(col.color) : "var(--dg-none)";
}

function dashTemaHtml(id, nombre, clase) {
  return `<button type="button" class="dg-enlace ${clase}" data-foco="tema:${id}" data-tema="${id}" title="${escHtml(nombre)}">${escHtml(nombre)}</button>`;
}

// "Ver todos (n)" / "Ver menos" al pie de una lista recortada.
function dashMasHtml(lista, total) {
  if (total <= DASH_FILAS) return "";
  return `<button type="button" class="dg-enlace dg-mas" data-foco="mas:${lista}" data-dash-mas="${lista}" aria-expanded="${dashAbiertas.has(lista)}">${dashAbiertas.has(lista) ? "Ver menos" : `Ver todos (${total})`}</button>`;
}

function renderDashboard() {
  if (!els.dash) return;
  // El contenido se redibuja entero: se guarda que boton tenia el foco.
  const foco = document.activeElement?.closest?.("#view-dashboard [data-foco]")?.dataset.foco;
  const d = datosDashboard();
  const { activos, cerradosHistoricos: cerrados, vencidosTemas: vencidos, bloqueados, sinActividad, tiempoPromResolucion } = d.kpis;

  // Foto diaria de indicadores: siempre del tablero completo, sin filtros.
  if (state.currentPizarraId) maybeSaveKpiSnapshot(state.currentPizarraId, computeDashboardKpis(dashboardTrueBaseTemas()));

  const corte = `${fmtDateFeed(d.hoy)} ${d.hoy.slice(0, 4)}`;
  $("dgTema").textContent = getDark() ? "Modo claro" : "Modo oscuro";
  $("dgCuenta").textContent = `Mostrando ${d.total} de ${dashCant(d.cartera, "tema", "temas")}`;
  els.dashClearFilters.disabled = !Object.values(d.sel).some((v) => v.length);

  const kpi = (rotulo, valor, detalle, barra, tono = "blue") => `
    <article class="dg-card dg-kpi"><span class="dg-lbl">${rotulo}</span><span class="dg-kpi-v">${valor}</span><span class="dg-kpi-s">${detalle}</span>${
      barra ? `<span class="dg-pista"><i style="width:${barra[1] ? ((barra[0] / barra[1]) * 100).toFixed(1) : 0}%;background:var(--dg-${tono})"></i></span>` : ""}</article>`;
  $("dgKpis").innerHTML = [
    kpi("Total de temas", d.total, Object.values(d.sel).some((v) => v.length) ? "Con los filtros" : "Cartera total"),
    kpi("Temas activos", activos, `${dashPct(activos, d.total)} del total`, [activos, d.total]),
    kpi("Temas cerrados", cerrados, `${dashPct(cerrados, d.total)} del total`, [cerrados, d.total]),
    kpi("Vencidos", vencidos, `${dashPct(vencidos, activos)} de los activos`, [vencidos, activos], "crit"),
    kpi("Bloqueados", bloqueados, `${dashPct(bloqueados, activos)} de los activos`, [bloqueados, activos], "crit"),
    kpi("Sin actividad", sinActividad, `Más de 14 días · ${dashPct(sinActividad, activos)}`, [sinActividad, activos]),
    kpi("Prioridad alta", d.alta, `${dashPct(d.alta, activos)} de los activos`, [d.alta, activos]),
    kpi("Tiempo de resolución", cerrados ? `${tiempoPromResolucion}<small>${tiempoPromResolucion === 1 ? "día" : "días"}</small>` : "—", cerrados ? "Promedio" : "Sin temas cerrados")
  ].join("");

  $("dgEstado").innerHTML = `
    <div class="dg-total">${activos}<small>${activos === 1 ? "tema activo" : "temas activos"}</small></div>
    ${activos ? `<div class="dg-apilada" aria-hidden="true">${d.estados.map((e) => `<span style="width:${((e.cant / activos) * 100).toFixed(2)}%;background:${dashColorEstado(e.nombre)}" title="${escHtml(e.texto)}: ${e.cant}"></span>`).join("")}</div>
    <table><thead><tr><th>Estado</th><th class="dg-r">Temas</th><th class="dg-r">% de los activos</th></tr></thead><tbody>${d.estados.map((e) => `
      <tr><td><button type="button" class="dg-enlace" data-foco="estado:${escHtml(e.nombre)}" data-dash-filtro="estado" data-valor="${escHtml(e.nombre)}" title="Filtrar por este estado"><span class="dg-muestra" style="background:${dashColorEstado(e.nombre)}"></span>${escHtml(e.texto)}</button></td><td class="dg-r">${e.cant}</td><td class="dg-r">${dashPct(e.cant, activos)}</td></tr>`).join("")}
    </tbody></table>` : ""}`;

  $("dgResponsables").innerHTML = dashBarrasHtml("responsable", dashConResto(d.responsables, d.sel.responsable).filas, d.sel.responsable);
  const etq = dashConResto(d.etiquetas, d.sel.etiqueta);
  $("dgEtiquetas").innerHTML = dashBarrasHtml("etiqueta", etq.filas, d.sel.etiqueta);

  const ALTO = 136;
  const maxAnt = Math.max(1, ...d.antiguedad.map((x) => x.cant));
  $("dgAntiguedad").innerHTML = `<div class="dg-cols">${d.antiguedad.map((x) => `<div><span class="dg-val">${x.cant} · ${dashPct(x.cant, activos, true)}</span><i style="height:${((x.cant / maxAnt) * ALTO).toFixed(1)}px;background:var(--dg-blue)"></i></div>`).join("")}</div>
    <div class="dg-ejes">${d.antiguedad.map((x) => `<span>${x.nombre}</span>`).join("")}</div>`;
  const maxSem = Math.max(1, ...d.semanas.flatMap((s) => [s.ingresados, s.cerrados]));
  const col = (v, color) => `<span><span class="dg-val">${v}</span><i style="height:${((v / maxSem) * ALTO).toFixed(1)}px;background:var(--dg-${color})"></i></span>`;
  $("dgSemanas").innerHTML = `<div class="dg-cols">${d.semanas.map((s) => `<div title="Semana del ${s.nombre}: ${dashCant(s.ingresados, "ingresado", "ingresados")}, ${dashCant(s.cerrados, "cerrado", "cerrados")}"><span class="dg-par">${col(s.ingresados, "navy")}${col(s.cerrados, "blue")}</span></div>`).join("")}</div>
    <div class="dg-ejes dg-fechas">${d.semanas.map((s) => `<span>${s.nombre}</span>`).join("")}</div>
    <div class="dg-leyenda"><span><span class="dg-muestra" style="background:var(--dg-navy)"></span>Ingresados</span><span><span class="dg-muestra" style="background:var(--dg-blue)"></span>Cerrados</span></div>`;

  $("dgHitos").innerHTML = `<table><thead><tr><th>Estado</th><th class="dg-r">Hitos</th><th class="dg-r">%</th></tr></thead><tbody>${d.hitos.map((h) => `
    <tr><td><span class="dg-pill dg-${h.tono}">${h.nombre}</span></td><td class="dg-r">${h.cant}</td><td class="dg-r">${dashPct(h.cant, d.totalHitos)}</td></tr>`).join("")}
    <tr class="dg-fila-total"><td>Total</td><td class="dg-r">${d.totalHitos}</td><td class="dg-r">${d.totalHitos ? "100 %" : "0 %"}</td></tr></tbody></table>`;
  $("dgAvance").innerHTML = d.avance.length
    ? `<div class="dg-avance${dashAbiertas.has("avance") ? " dg-abierta" : ""}">${(dashAbiertas.has("avance") ? d.avance : d.avance.slice(0, DASH_FILAS)).map((x) => `
      <div class="dg-avance-f">${dashTemaHtml(x.id, x.nombre, "dg-2lineas")}<span class="dg-pista" title="${x.hechos} de ${x.total} hitos cumplidos"><i style="width:${x.pct}%;background:var(--dg-blue)"></i></span><b>${x.pct} %</b></div>`).join("")}</div>${dashMasHtml("avance", d.avance.length)}`
    : `<p class="dg-vacio">Sin temas activos con hitos.</p>`;

  $("dgExcel").disabled = !d.atencion.length;
  $("dgAtencion").innerHTML = d.atencion.length
    ? `<div${dashAbiertas.has("atencion") ? ` class="dg-abierta"` : ""}><table><thead><tr><th>Tema</th><th class="dg-col-resp">Responsable</th><th class="dg-r">Vencimiento</th><th class="dg-r">Atraso</th></tr></thead><tbody>${(dashAbiertas.has("atencion") ? d.atencion : d.atencion.slice(0, DASH_FILAS)).map(({ tema: t, atraso }) => `
      <tr><td><b style="font-weight:600">${dashTemaHtml(t.id, t.nombre, "dg-2lineas")}</b><span class="dg-resp-movil">${escHtml(unique(ttNombresResp(t)).join(" / ") || "Sin responsable")}</span></td><td class="dg-col-resp">${unique(ttNombresResp(t)).map(escHtml).join("&nbsp;/<br>") || "Sin responsable"}</td><td class="dg-r">${fmtDateNice(t.fechaLimite)}</td><td class="dg-r"><span class="dg-pill dg-${atraso > 7 ? "crit" : "warn"}">${dashCant(atraso, "día", "días")}</span></td></tr>`).join("")}</tbody></table></div>${dashMasHtml("atencion", d.atencion.length)}`
    : `<p class="dg-vacio">No hay temas vencidos.</p>`;

  $("dgActividad").innerHTML = d.actividad.length
    ? `<table><thead><tr><th>Fecha</th><th>Actividad</th><th>Tema</th></tr></thead><tbody>${d.actividad.map((ev) => `
      <tr title="${escHtml(ev.by)}"><td>${fmtDateNice(ev.at)}</td><td>${escHtml(ev.event).replace(/\bH-\d+-\d+\b/g, `<span class="dg-mono">$&</span>`)}</td><td>${dashTemaHtml(ev.temaId, ev.temaNombre, "dg-azul dg-2lineas")}</td></tr>`).join("")}</tbody></table>`
    : `<p class="dg-vacio">Sin actividad registrada.</p>`;

  const resumen = dashResumen(d);
  $("dgResumen").innerHTML = resumen.parrafos.map((p) => `<p>${p.map((x) => (Array.isArray(x) ? `<b>${escHtml(x[0])}</b>` : escHtml(x))).join("")}</p>`).join("");
  $("dgAcciones").innerHTML = resumen.acciones.map((a) => `<li>${escHtml(a)}</li>`).join("");
  $("dgNota").textContent = dashNota(d, etq.resto, corte);

  if (foco) els.dash.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}

// Textos del resumen: lo que va en negrita es un array de un elemento.
function dashResumen(d) {
  const { activos, cerradosHistoricos: cerrados, vencidosTemas: vencidos, bloqueados, sinActividad } = d.kpis;
  const fecha = new Date(`${d.hoy}T00:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
  const filtrado = Object.values(d.sel).some((v) => v.length) ? " con los filtros elegidos" : "";
  const parrafos = [[`Al ${fecha} se ${d.total === 1 ? "registra" : "registran"} `, [dashCant(d.total, "tema", "temas")], `${filtrado}, de los cuales `,
    [dashCant(activos, "permanece activo", "permanecen activos")], ` y ${dashCant(cerrados, "se encuentra cerrado", "se encuentran cerrados")}.`]];
  if (activos) {
    parrafos.push(["El ", [dashPct(vencidos, activos)], " de los temas activos presenta vencimientos, el ", [dashPct(bloqueados, activos)],
      " se encuentra bloqueado y el ", [dashPct(sinActividad, activos)], " registra más de 14 días sin actividad."]);
    const primera = d.etiquetas[0];
    parrafos.push([...(primera && !d.sel.etiqueta.length ? [`${primera.nombre} concentra la mayor cantidad de temas etiquetados, con ${dashCant(primera.cant, "registro", "registros")}. Asimismo, se `] : ["Se "]),
      d.alta === 1 ? "identifica " : "identifican ", [`${dashCant(d.alta, "tema", "temas")} de prioridad alta`], "."]);
  }
  const acciones = [
    bloqueados && (bloqueados === 1 ? "Revisar el motivo de bloqueo del tema bloqueado." : `Revisar los motivos de bloqueo de los ${bloqueados} temas.`),
    sinActividad && (sinActividad === 1 ? "Actualizar el tema sin actividad." : `Actualizar los ${sinActividad} temas sin actividad.`),
    vencidos && "Priorizar los vencimientos de mayor antigüedad.",
    (bloqueados || vencidos) && "Identificar los temas que requieren intervención de las autoridades."
  ].filter(Boolean);
  return { parrafos, acciones: acciones.length ? acciones : ["Sin acciones pendientes."] };
}

function dashNota(d, resto, corte) {
  return [
    `Activos y cerrados se calculan sobre ${d.total === 1 ? "el único tema" : `los ${d.total} temas`} de la cartera, sin los archivados; vencidos, bloqueados, sin actividad, prioridad alta, antigüedad y temas por responsable, sobre ${d.kpis.activos === 1 ? "el activo" : `los ${d.kpis.activos} activos`}; temas por etiqueta, sobre toda la cartera.`,
    "Un tema puede tener más de un responsable y más de una etiqueta: por eso esos dos gráficos pueden sumar más que la cartera.",
    "La antigüedad y los ingresos usan la fecha de inicio del tema; los cierres, su fecha de cierre. Las semanas van de lunes a domingo.",
    "Un hito está próximo a vencer cuando le quedan 7 días o menos; en ejecución incluye los que están en curso y en revisión.",
    d.sinInicio ? `${dashCant(d.sinInicio, "tema activo no tiene", "temas activos no tienen")} fecha de inicio y no ${d.sinInicio === 1 ? "entra" : "entran"} en la antigüedad.` : "",
    resto.length ? `Resto (${resto.length}): ${resto.map((r) => `${r.nombre} ${r.cant}`).join(", ")}.` : "",
    `Fuente: Notby, al ${corte}.`
  ].filter(Boolean).join(" ");
}

function bindDashboard() {
  const filtros = [els.dashFPrograma, els.dashFResponsable, els.dashFEstado, els.dashFPrioridad];
  filtros.forEach((s) => s.addEventListener("change", renderDashboard));
  els.dashClearFilters.addEventListener("click", () => { filtros.forEach(clearSel); renderDashboard(); });
  $("dgTema").addEventListener("click", alternarModoOscuro);

  els.dash.addEventListener("click", (e) => {
    const filtro = e.target.closest("[data-dash-filtro]");
    if (filtro) return dashAlternarFiltro(filtro.dataset.dashFiltro, filtro.dataset.valor, e.ctrlKey || e.metaKey);
    const mas = e.target.closest("[data-dash-mas]");
    if (mas) {
      const lista = mas.dataset.dashMas;
      dashAbiertas.has(lista) ? dashAbiertas.delete(lista) : dashAbiertas.add(lista);
      return renderDashboard();
    }
    const tema = e.target.closest("[data-tema]");
    if (tema) openTemaFormById(tema.dataset.tema);
  });

  const exportar = (boton, armar) => boton.addEventListener("click", async () => {
    boton.disabled = true;
    await withBusy(armar);
    boton.disabled = false;
  });
  exportar($("dgInforme"), async () => {
    const d = datosDashboard();
    // En el informe no hay barras atenuadas: cuenta solo lo filtrado.
    const etq = dashConResto(dashPorEtiqueta(dashTemas()), []);
    const corte = `${fmtDateFeed(d.hoy)} ${d.hoy.slice(0, 4)}`;
    download(`informe-control-de-gestion-${d.hoy}.pdf`, await informeDashboardPdf({
      ...d, corte, pct: dashPct, resumen: dashResumen(d), nota: dashNota(d, etq.resto, corte), filasEtiqueta: etq.filas,
      filasResponsable: dashConResto(dashPorResponsable(dashTemas()), []).filas,
      atencion: dashFilasAtencion(d), actividad: d.actividad.map((ev) => [fmtDateNice(ev.at), ev.event, ev.temaNombre]),
      generado: fmtDateTimeNice(new Date().toISOString()),
      filtros: [["Programa", d.sel.etiqueta], ["Responsable", d.sel.responsable], ["Estado", d.sel.estado], ["Prioridad", d.sel.prioridad]]
        .filter(([, v]) => v.length).map(([n, v]) => `${n}: ${v.join(", ")}`).join(" · ") || "ninguno"
    }), "application/pdf");
  });
  exportar($("dgExcel"), async () => {
    const d = datosDashboard();
    download(`temas-que-requieren-atencion-${d.hoy}.xlsx`, await excelAtencion(dashFilasAtencion(d)), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });
}

function dashFilasAtencion(d) {
  return d.atencion.map(({ tema: t, atraso }) => ({
    id: t.id, nombre: t.nombre, responsable: unique(ttNombresResp(t)).join(", ") || "Sin responsable",
    etiquetas: (t.etiquetas || []).map((e) => e.nombre).join(", "), estado: REPORT_ESTADO_DISPLAY[t.estado] || t.estado,
    prioridad: t.prioridad, expediente: t.expediente, fechaLimite: t.fechaLimite, vencimiento: fmtDateNice(t.fechaLimite), atraso
  }));
}

// =========================================================
// AGENDA — 5-column Kanban / Lista / Calendario
// =========================================================
// Ancho de columna: preferencia de tablero (no de usuario) desde fase 2 —
// se persiste server-side por columna (columnas.ancho_px), ver pizarraApi.
const KANBAN_COL_MIN_W = 220;
const KANBAN_COL_MAX_W = 800;
const KANBAN_COL_DEFAULT_W = 260;

// Paleta de color de columnas: propiedad independiente del nombre
// (columnas.color), elegible por el usuario para cualquier columna,
// incluidas las 5 base. Las primeras 5 son la paleta original protegida
// (Pendiente/En curso/En revision/Bloqueado/Cerrado) — renombrar o
// reordenar una columna nunca las toca, solo un cambio explicito desde
// el selector. Las 7 siguientes son complementarias, para columnas
// nuevas que arma el usuario.
const COLUMNA_COLOR_PALETTE = [
  { key: "red",        label: "Rojo",              hex: "#EF4444" },
  { key: "blue",       label: "Azul",              hex: "#3B82F6" },
  { key: "violet",     label: "Violeta",           hex: "#8B5CF6" },
  { key: "amber",      label: "Ámbar",             hex: "#F59E0B" },
  { key: "green",      label: "Verde",             hex: "#10B981" },
  // Complementarios rediseñados en el manual v2.4 (misma familia OKLCH que
  // la base, contraste >=3:1 con texto blanco en los 7). Las keys se
  // mantienen iguales a las viejas para que las columnas ya guardadas en
  // Supabase (guardan la key, no el hex) recoloreen solas sin migracion.
  { key: "pink",       label: "Rosa",              hex: "#DB2777" },
  { key: "cyan",       label: "Celeste",           hex: "#0891B2" },
  { key: "lime",       label: "Lima",              hex: "#4D7C0F" },
  { key: "magenta",    label: "Fucsia",            hex: "#C026D3" },
  { key: "teal",       label: "Índigo",            hex: "#4F46E5" },
  { key: "amber-dark", label: "Marrón",            hex: "#92400E" },
  { key: "warm-gray",  label: "Gris",              hex: "#71717A" }
];
function columnaColorHex(key) {
  return (COLUMNA_COLOR_PALETTE.find((c) => c.key === key) || COLUMNA_COLOR_PALETTE.find((c) => c.key === "warm-gray")).hex;
}
function columnaColorGridHtml(selectedKey) {
  return `<div class="tagcolor-grid" role="group" aria-label="Seleccionar color de columna">
    ${COLUMNA_COLOR_PALETTE.map((c) => {
      const isSel = c.key === selectedKey;
      return `<button type="button" class="tagcolor-circle${isSel ? " selected" : ""}" data-columna-color="${c.key}"
        style="background:${c.hex}" aria-pressed="${isSel}" aria-label="${escHtml(c.label)}" title="${escHtml(c.label)}">
        ${isSel ? `<span class="tagcolor-check" aria-hidden="true" style="color:#fff">${icon("check", 12)}</span>` : ""}
      </button>`;
    }).join("")}
  </div>`;
}

function renderAgenda() {
  const temas = getFilteredTemas();
  const columnasOrdenadas = state.columnas.slice().sort((a, b) => a.orden - b.orden);

  els.agendaKanban.innerHTML = columnasOrdenadas.map((col, idx) => {
    const items = temas.filter((t) => t.columnaId === col.id);
    const estado = col.nombre;
    const safe = estado.replace(/\s+/g, "-");
    const width = clamp(col.anchoPx || KANBAN_COL_DEFAULT_W, KANBAN_COL_MIN_W, KANBAN_COL_MAX_W);
    const label = `${String(idx + 1).padStart(2, "0")} · ${estado}`;
    const accent = columnaColorHex(col.color);
    return `
      <section class="col col-${safe}" data-estado="${escHtml(estado)}" data-columna-id="${col.id}" style="--col-w:${width}px;background:${accent}14">
        <div class="col-head" style="background:${accent}">
          <span>${escHtml(label)}</span>
          <span class="col-count">${items.length}</span>
        </div>
        <div class="col-resize-handle" data-resize-col title="Arrastrar para ensanchar"></div>
        <div class="kcards">
          ${items.map((t) => {
            const totalH = hitosDe(t).length;
            const doneH = hitosDe(t).filter((h) => h.estado === "Cerrado").length;
            const hitoBar = totalH > 0 ? `
              <div class="hito-progress-wrap">
                <div class="hito-progress-bar"><div class="hito-progress-fill" style="width:${Math.round(doneH/totalH*100)}%"></div></div>
                <span class="hito-progress-label">${doneH}/${totalH}</span>
              </div>` : "";
            return `
              <article class="kcard" draggable="true" data-id="${t.id}">
                <button type="button" class="kcard-actions-btn" draggable="false" data-kcard-menu-btn title="Acciones" aria-label="Acciones">${icon("masOpciones", 14)}</button>
                ${t.etiquetas && t.etiquetas.length ? `<div class="etiquetas-chips">${t.etiquetas.map((et) => etiquetaChipHtml(et, { compact: !etiquetasExpandidas })).join("")}</div>` : ""}
                <div class="title">${t.privado ? `${icon("candado", 12)} ` : ""}${escHtml(t.nombre)}</div>
                <div class="kcard-meta-row">
                  <span class="meta mono">${t.id}</span>
                  <span class="meta">${respDisplay(t.responsable)}</span>
                </div>
                ${hitoBar}
                <div class="row">
                  <span class="date-pill ${dateTone(t.fechaLimite, t.estado)}" title="Vencimiento">
                    <span class="ico"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg></span>${fmtDateNice(t.fechaLimite)}
                  </span>
                  <span class="prio prio-${(t.prioridad || "media").toLowerCase()}">${t.prioridad || "Media"}</span>
                </div>
              </article>`;
          }).join("")}
        </div>
        ${puedeEditar() ? `<button class="col-add" data-add-estado="${escHtml(estado)}">+ Agregar tema</button>` : ""}
      </section>`;
  }).join("");

  bindKanban();
}

// Cierre del tema al cambiarlo de columna (tablero y Tabla).
function extraPorCambioDeColumna(tema, columna) {
  const eraFinal = esTemaFinalizado(tema);
  const seraFinal = Boolean(columna.esFinal || columna.esArchivado);
  if (seraFinal && !eraFinal) return { fecha_cierre: fmtDate(new Date()), cerrado_por: activeUserName() };
  // Se revierte el cierre: la fecha de cierre se limpia para que los dias
  // restantes vuelvan a contar contra hoy.
  if (!seraFinal && eraFinal) return { fecha_cierre: null, cerrado_por: null };
  // Si eraFinal && seraFinal (ej. Cerrado -> Archivados o viceversa),
  // fecha_cierre/cerrado_por no se tocan: se preserva el cierre original,
  // archivar no es "volver a cerrar".
  return {};
}

function bindKanban() {
  let dragId = "";
  els.agendaKanban.querySelectorAll(".kcard").forEach((card) => {
    card.addEventListener("dragstart", () => { dragId = card.dataset.id; card.classList.add("dragging"); });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dragging = els.agendaKanban.querySelector(".kcard.dragging");
      if (!dragging || dragging === card) return;
      const rect = card.getBoundingClientRect();
      const before = (e.clientY - rect.top) < rect.height / 2;
      card.parentElement.insertBefore(dragging, before ? card : card.nextSibling);
    });
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-kcard-menu-btn]")) return;
      if (e.target.closest(".etiquetas-chips")) { toggleEtiquetasExpandidas(); return; }
      openTemaFormById(card.dataset.id);
    });
    const menuBtn = card.querySelector("[data-kcard-menu-btn]");
    menuBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      openKcardMenu(menuBtn, card.dataset.id);
    });
  });
  els.agendaKanban.querySelectorAll(".col").forEach((col) => {
    col.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (e.target.closest(".kcard")) return;
      const dragging = els.agendaKanban.querySelector(".kcard.dragging");
      const kcards = col.querySelector(".kcards");
      if (dragging && kcards && dragging.parentElement !== kcards) kcards.appendChild(dragging);
    });
    col.addEventListener("drop", async () => {
      if (!dragId) return;
      const id = dragId; dragId = "";
      const tema = state.temas.find((t) => t.id === id);
      const nuevoEstado = col.dataset.estado;
      const nuevaColumna = state.columnas.find((c) => c.nombre === nuevoEstado);
      const orderedIds = Array.from(col.querySelectorAll(".kcard")).map((c) => c.dataset.id);
      await withBusy(async () => {
        if (tema && tema.estado !== nuevoEstado && nuevaColumna) {
          await dataApi.updateTemaColumna(id, nuevaColumna.id, extraPorCambioDeColumna(tema, nuevaColumna));
          await dataApi.logActivity(id, `Cambio a ${nuevoEstado}`);
        }
        await dataApi.reorderTemas(orderedIds);
        await reloadState();
        const landedCard = els.agendaKanban.querySelector(`.kcard[data-id="${id}"]`);
        if (landedCard) landedCard.classList.add("landed");
      });
    });
  });
  els.agendaKanban.querySelectorAll("[data-add-estado]").forEach((btn) => {
    btn.addEventListener("click", () => openTemaForm(null, btn.dataset.addEstado));
  });

  wireColumnResize();
}

// Arrastrar el handle del borde derecho de una columna para ensancharla/
// angostarla. Las tarjetas adentro no cambian de ancho (grid auto-fill de
// 234px fijos en .kcards) — al ensanchar, simplemente entran mas por fila.
function wireColumnResize() {
  els.agendaKanban.querySelectorAll("[data-resize-col]").forEach((handle) => {
    const col = handle.closest(".col");
    let startX = 0, startWidth = 0;

    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      startX = e.clientX;
      startWidth = col.getBoundingClientRect().width;
      col.classList.add("resizing");
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", (e) => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const width = clamp(startWidth + (e.clientX - startX), KANBAN_COL_MIN_W, KANBAN_COL_MAX_W);
      col.style.setProperty("--col-w", `${width}px`);
    });
    const stop = (e) => {
      if (!handle.hasPointerCapture?.(e.pointerId)) return;
      handle.releasePointerCapture(e.pointerId);
      col.classList.remove("resizing");
      const width = Math.round(col.getBoundingClientRect().width);
      const columnaId = col.dataset.columnaId;
      const columna = state.columnas.find((c) => c.id === columnaId);
      if (columna) columna.anchoPx = width;
      pizarraApi.updateColumnaAncho(columnaId, width).catch((err) => console.error(err));
    };
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  });
}

// Desplazar el tablero completo con el mouse (boton izquierdo apretado)
// cuando las columnas ensanchadas superan el ancho de la pantalla. El
// scroll con teclado (flechas) ya lo da gratis el navegador gracias al
// tabindex="0" del contenedor — no hace falta JS para eso.
function wireKanbanPanScroll() {
  const board = els.agendaKanban;
  let dragging = false;
  let startX = 0, startScrollLeft = 0;

  board.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest(".kcard, .col-resize-handle, button, a, input, textarea, select")) return;
    dragging = true;
    startX = e.clientX;
    startScrollLeft = board.scrollLeft;
    board.classList.add("panning");
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    board.scrollLeft = startScrollLeft - (e.clientX - startX);
  });
  const stopPan = () => { dragging = false; board.classList.remove("panning"); };
  board.addEventListener("pointerup", stopPan);
  board.addEventListener("pointercancel", stopPan);
}

// Sistema de iconos de marca — ver design/notby-manual-de-marca.html, seccion
// 04 (Iconografia). Geometria tomada 1:1 del manual donde existe un icono
// equivalente; el resto (correo, maletin, llave) se autoro en el mismo
// lenguaje visual (grid 24x24, trazo 1.75, cabos/uniones redondeados) porque
// el manual no los cubre explicitamente. Reemplaza los emojis/glifos unicode
// que se usaban antes como iconos ad hoc.
const ICONS = {
  candado: `<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>`,
  papelera: `<path d="M4.5 7h15"/><path d="M6.5 7l1 12.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1L17.5 7"/><path d="M9.5 7V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7"/><path d="M10.2 11v6M13.8 11v6"/>`,
  lapiz: `<path d="M4 20l.9-4 10-10 3.1 3.1-10 10-4 .9z"/><path d="M13.5 6.5l3.1 3.1"/>`,
  // Rediseñado en el manual v2.8: pasa de dos trazos diagonales sueltos a
  // un icono de cadena (dos eslabones), mas reconocible como "enlace" a
  // 15-16px (toolbar de Quill) que el trazo anterior.
  enlace: `<g transform="rotate(-30 12 12)"><path d="M9.5 7.5H7.5a4.5 4.5 0 0 0 0 9h4"/><path d="M14.5 16.5h2a4.5 4.5 0 0 0 0-9h-4"/><path d="M9.75 12h4.5"/></g>`,
  comentario: `<path d="M4 5.5h16A1.5 1.5 0 0 1 21.5 7v8A1.5 1.5 0 0 1 20 16.5H9l-4.2 3.3a.5.5 0 0 1-.8-.4V16.5H4A1.5 1.5 0 0 1 2.5 15V7A1.5 1.5 0 0 1 4 5.5z"/>`,
  documento: `<path d="M6 3h7l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13 3v4h4"/><path d="M8 12h8M8 15.5h8M8 9h3"/>`,
  alerta: `<path d="M12 3.5 21.3 20H2.7z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7"/>`,
  circulo: `<circle cx="12" cy="12" r="8"/>`,
  cerrar: `<path d="M6 6l12 12M18 6L6 18"/>`,
  masOpciones: `<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,
  predecesor: `<path d="M6 6v6a2 2 0 0 0 2 2h9"/><path d="M13.5 11l3.5 3-3.5 3"/>`,
  espera: `<path d="M7 3h10M7 21h10"/><path d="M8 3c0 3.3 2.6 4.7 4 6-1.4 1.3-4 2.7-4 6M16 3c0 3.3-2.6 4.7-4 6 1.4 1.3 4 2.7 4 6"/>`,
  usuario: `<circle cx="12" cy="8.2" r="3.7"/><path d="M4.5 20.5c0-4.14 3.36-7 7.5-7s7.5 2.86 7.5 7"/>`,
  carpeta: `<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4l2 2.2h8a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-11z"/>`,
  conectado: `<path d="M10 10V5.5M14 10V5.5"/><rect x="7" y="10" width="10" height="7.5" rx="2.5"/><path d="M12 17.5v3"/>`,
  adjunto: `<path d="M16.5 6.5l-7.8 7.8a3 3 0 1 0 4.24 4.24l7.4-7.4a5 5 0 1 0-7.07-7.07L5.5 11.83a7 7 0 1 0 9.9 9.9"/>`,
  reordenar: `<circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none"/>`,
  chevronAbajo: `<path d="M6 9l6 6 6-6"/>`,
  chevronArriba: `<path d="M6 15l6-6 6 6"/>`,
  abrir: `<path d="M13.5 4.5h6v6"/><path d="M19.5 4.5L11 13"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>`,
  chevronIzquierda: `<path d="M15 6l-6 6 6 6"/>`,
  flechaAvance: `<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>`,
  ajustes: `<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M21 12h-2.5M5.5 12H3M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8M18.4 18.4l-1.8-1.8M7.4 7.4L5.6 5.6"/>`,
  lista: `<circle cx="5" cy="7" r="1" fill="currentColor" stroke="none"/><path d="M8.5 7h11.5"/><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none"/><path d="M8.5 12h11.5"/><circle cx="5" cy="17" r="1" fill="currentColor" stroke="none"/><path d="M8.5 17h11.5"/>`,
  correo: `<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 6.5l8 6.5 8-6.5"/>`,
  maletin: `<rect x="3.5" y="8" width="17" height="11" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3.5 13h17"/>`,
  llave: `<circle cx="7.5" cy="15.5" r="3.5"/><path d="M10 13l8.5-8.5"/><path d="M15 8l2.5 2.5"/><path d="M17.5 5.5L20 8"/>`,
  campana: `<path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 1.8 5.8 1.8 5.8H4.2S6 14 6 9.5z"/><path d="M10 18.5a2 2 0 0 0 4 0"/>`,
  buscar: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M19.5 19.5l-4.3-4.3"/>`,
  // Colaboracion y roles (manual): pizarra personal reutiliza "usuario".
  pizarraColaborativa: `<circle cx="8.5" cy="8.5" r="3"/><circle cx="16" cy="9.5" r="2.4"/><path d="M3.5 20c0-3.6 2.6-5.8 5-5.8s5 2.2 5 5.8"/><path d="M14.3 14.7c2 .3 3.7 2.1 3.7 5.3"/>`,
  invitar: `<circle cx="10" cy="8.2" r="3.7"/><path d="M3.5 20.5c0-4.14 2.9-7 6.5-7"/><path d="M17 8.5v6M14 11.5h6"/>`,
  // Navegacion nucleo (manual, 04 — Iconografia): Hitos y Alertas reutilizan
  // Prioridad y Notificacion (campana, ya definida arriba); Expedientes
  // reutiliza "documento" (identico al icono "Expediente" del manual).
  dashboardGrid: `<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2"/><rect x="13" y="13" width="7.5" height="7.5" rx="2"/>`,
  temasBarras: `<rect x="3.5" y="4.5" width="4.5" height="15" rx="2"/><rect x="9.75" y="4.5" width="4.5" height="10" rx="2"/><rect x="16" y="4.5" width="4.5" height="13" rx="2"/>`,
  prioridad: `<path d="M6 21V4"/><path d="M6 4.5h10.5a1 1 0 0 1 .8 1.6l-2.6 3.4 2.6 3.4a1 1 0 0 1-.8 1.6H6"/>`,
  calendario: `<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>`,
  // Rediseno de la ventana de detalle (mockup notby-tarea v2.5): iconos nuevos
  // copiados verbatim del mockup aprobado, el resto de esa pantalla reusa
  // iconos ya existentes arriba (lista, prioridad, comentario, candado,
  // predecesor, espera, enlace).
  candadoAbierto: `<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 7-2.4"/>`,
  rayo: `<path d="M13 3L5.5 13H11l-1 8 8-10h-5.5l.5-8z"/>`,
  listaNumerada: `<path d="M8.5 6h11.5M8.5 12h11.5M8.5 18h11.5"/><path d="M4 5v3M4 5h-.7M4 8h1"/><path d="M3.3 12.3h1.3v1.2h-1.3M3.3 12.3a.9.9 0 0 1 1.6-.6c.3.4.2.7-.2 1.1l-1.4 1.4h1.7"/><path d="M3.3 17.3h1.3M4.6 17.3v3M3.3 20.3h2"/>`,
  ganttBarras: `<rect x="3.5" y="5" width="10" height="3" rx="1.5"/><rect x="7.5" y="10.5" width="13" height="3" rx="1.5"/><rect x="4.5" y="16" width="8" height="3" rx="1.5"/>`,
  historial: `<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.5 5.5v4h4"/><path d="M12 8.5v3.8l2.6 1.6"/>`,
  imagen: `<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 16.3l4.5-4.8 3.2 3.6 3-3.3L20.5 17"/>`,
  descargar: `<path d="M12 3.5v11.5"/><path d="M7.5 11l4.5 4.5 4.5-4.5"/><path d="M4.5 17.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2"/>`,
  reloj: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2.5"/>`,
  ojo: `<circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/>`,
  ojoTachado: `<circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><line x1="3" y1="3" x2="21" y2="21"/>`,
  // Icono de cursiva para el toolbar de Quill (ver Object.assign(Quill.import("ui/icons"))
  // mas abajo): reemplaza la "I" en texto italico, que a ese tamano se ve
  // como una simple linea inclinada y no se reconoce como boton de cursiva.
  cursiva: `<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>`
};
function icon(name, size = 16) {
  return `<svg class="icon-inline" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

// Ojo de mostrar/ocultar contraseña (Configuracion -> Cambiar contraseña).
// Botones estaticos en index.html (data-pass-toggle="<id del input>"), se
// cablean una sola vez en bindEvents() -- no hace falta delegar porque no
// se regeneran dinamicamente como el resto de los formularios de la app.
function wirePasswordToggles() {
  document.querySelectorAll("[data-pass-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = $(btn.dataset.passToggle);
      if (!input) return;
      const mostrando = input.type === "text";
      input.type = mostrando ? "password" : "text";
      btn.innerHTML = icon(mostrando ? "ojo" : "ojoTachado");
      btn.setAttribute("aria-label", mostrando ? "Mostrar contraseña" : "Ocultar contraseña");
    });
  });
}
// El toolbar de Quill (composer de comentarios) trae sus propios SVG por
// defecto. Theme.buildButtons pisa el innerHTML de cada <button class="ql-*">
// con esta tabla apenas se instancia el Quill (sea el toolbar auto-generado
// o, como ahora, un contenedor propio pasado en modules.toolbar.container)
// — cualquier contenido que le pongamos a mano en el HTML del boton se
// pierde igual, asi que el reemplazo tiene que vivir aca. Mapea 1:1 al
// trazo del manual de marca / mockup v2.5, compartido por los dos Quill de
// comentarios (composer nuevo y edicion in-place).
const qlIconSvg = (name, size = 15) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
Object.assign(Quill.import("ui/icons"), {
  image: qlIconSvg("imagen"),
  link: qlIconSvg("enlace"),
  bold: "B",
  italic: qlIconSvg("cursiva"),
  list: { ordered: qlIconSvg("listaNumerada", 14), bullet: qlIconSvg("lista", 14) },
});

// Handler propio del boton "Enlace" de los dos Quill de comentarios (composer
// y edicion in-place): el handler default de Quill/SnowTheme no hace nada si
// no hay texto seleccionado (corta en seco con "if (range.length === 0)
// return"), lo que en este toolbar compacto se sentia como un boton roto.
// Con seleccion, formatea ese texto como enlace; sin seleccion, inserta la
// URL como texto propio ya formateado en la posicion del cursor.
function quillLinkHandler(value) {
  if (!value) { this.quill.format("link", false, Quill.sources.USER); return; }
  const range = this.quill.getSelection(true);
  if (!range) return;
  const url = window.prompt("Ingresá la URL del enlace:");
  if (!url) return;
  const href = /^\S+@\S+\.\S+$/.test(url) ? `mailto:${url}` : (/^\w+:\/\//.test(url) ? url : `https://${url}`);
  if (range.length === 0) {
    this.quill.insertText(range.index, url, "link", href, Quill.sources.USER);
    this.quill.setSelection(range.index + url.length, 0, Quill.sources.USER);
  } else {
    this.quill.formatText(range.index, range.length, "link", href, Quill.sources.USER);
  }
}

// --------- Menu de acciones de la tarjeta Kanban (boton "⋯") ---------
let activeKcardMenu = null;

const KMENU_ICONS = {
  editar: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`,
  persona: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  reloj: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  etiqueta: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
  copiar: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  reporte: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>`,
  columnas: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/></svg>`,
  archivar: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5" rx="1"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`,
};

function closeKcardMenu() {
  if (!activeKcardMenu) return;
  const { overlay, menu, btn, onKeydown } = activeKcardMenu;
  overlay.remove();
  menu.remove();
  btn.classList.remove("open");
  document.removeEventListener("keydown", onKeydown);
  activeKcardMenu = null;
}

function openKcardMenu(btn, temaId) {
  closeKcardMenu();
  const tema = state.temas.find((t) => t.id === temaId);
  if (!tema) return;

  const items = [{ action: "abrir", ico: "editar", label: "Editar tema" }];
  if (puedeEditar()) {
    items.push(
      { action: "responsable", ico: "persona", label: "Asignar responsable" },
      { action: "fechas", ico: "reloj", label: "Editar fechas" },
      { action: "etiquetas", ico: "etiqueta", label: "Etiquetas" },
      { action: "copiar", ico: "copiar", label: "Copiar tarjeta" }
    );
    // Solo si la pizarra tiene la columna Archivados y el tema no esta ya ahi.
    const archivadosCol = state.columnas.find((c) => c.esArchivado);
    if (archivadosCol && tema.columnaId !== archivadosCol.id) {
      items.push({ action: "archivar", ico: "archivar", label: "Archivar" });
    }
  }

  const overlay = document.createElement("div");
  overlay.className = "kcard-menu-overlay";
  const menu = document.createElement("div");
  menu.className = "kcard-menu";
  menu.innerHTML = items.map((it) => `
    <button type="button" class="kcard-menu-item" data-kmenu-action="${it.action}">
      <span class="kcard-menu-ico">${KMENU_ICONS[it.ico]}</span>${it.label}
    </button>`).join("");

  document.body.appendChild(overlay);
  document.body.appendChild(menu);
  btn.classList.add("open");

  const btnRect = btn.getBoundingClientRect();
  menu.style.top = `${btnRect.bottom + 4}px`;
  menu.style.right = `${window.innerWidth - btnRect.right}px`;

  const onKeydown = (e) => { if (e.key === "Escape") closeKcardMenu(); };
  document.addEventListener("keydown", onKeydown);
  overlay.addEventListener("click", closeKcardMenu);
  menu.querySelectorAll("[data-kmenu-action]").forEach((item) => {
    item.addEventListener("click", () => {
      const action = item.dataset.kmenuAction;
      closeKcardMenu();
      handleKcardMenuAction(action, tema);
    });
  });

  activeKcardMenu = { overlay, menu, btn, onKeydown };
}

function handleKcardMenuAction(action, tema) {
  switch (action) {
    case "abrir":
      openTemaForm(tema, undefined, { mode: "edit" });
      break;
    case "responsable":
      openTemaForm(tema, undefined, { mode: "edit" });
      requestAnimationFrame(() => {
        const trigger = els.taskForm.querySelector(".resp-dropdown-trigger");
        trigger?.scrollIntoView({ block: "center" });
        trigger?.click();
      });
      break;
    case "fechas":
      openTemaForm(tema, undefined, { mode: "edit" });
      requestAnimationFrame(() => {
        const input = document.getElementById("taskFechaLimiteInput");
        input?.scrollIntoView({ block: "center" });
        input?.focus();
      });
      break;
    case "etiquetas":
      openTemaForm(tema, undefined, { mode: "edit" });
      requestAnimationFrame(() => {
        const addBtn = document.getElementById("taskEtiquetaAddBtn");
        addBtn?.scrollIntoView({ block: "center" });
        addBtn?.click();
      });
      break;
    case "copiar":
      duplicarTema(tema);
      break;
    case "archivar":
      archivarTema(tema);
      break;
  }
}

// Mismo criterio de fecha_cierre/cerrado_por que el drop del kanban (ver
// ese handler mas arriba): si el tema no estaba ya en un estado finalizado,
// archivar cuenta como cerrarlo. Si ya estaba cerrado, se preserva la
// fecha de cierre original -- archivar no es "volver a cerrar".
async function archivarTema(tema) {
  if (!puedeEditar()) return;
  const archivadosCol = state.columnas.find((c) => c.esArchivado);
  if (!archivadosCol) { showToast("Esta pizarra no tiene una columna Archivados"); return; }
  if (tema.columnaId === archivadosCol.id) return;
  const extra = esTemaFinalizado(tema) ? {} : { fecha_cierre: fmtDate(new Date()), cerrado_por: activeUserName() };
  const ok = await withBusy(async () => {
    await dataApi.updateTemaColumna(tema.id, archivadosCol.id, extra);
    await dataApi.logActivity(tema.id, "Tema archivado");
    await reloadState();
  });
  if (ok) showToast("Tema archivado");
}

async function duplicarTema(tema) {
  if (!puedeEditar()) return;
  const nuevoId = await nextTemaId();
  const draft = {
    id: nuevoId,
    nombre: `${tema.nombre} (copia)`,
    solicitante: tema.solicitante || "",
    etiquetas: (tema.etiquetas || []).map((et) => ({ ...et })),
    prioridad: tema.prioridad || "Media",
    responsable: tema.responsable,
    columnaId: tema.columnaId,
    estado: tema.estado,
    esInicial: tema.esInicial,
    esFinal: tema.esFinal,
    esArchivado: tema.esArchivado,
    expediente: tema.expediente || "",
    gde: tema.gde || "",
    fechaInicio: fmtDate(new Date()),
    fechaLimite: tema.fechaLimite,
    fechaCierre: esTemaFinalizado(tema) ? fmtDate(new Date()) : "",
    descripcion: tema.descripcion || "",
    privado: tema.privado || false,
    usaHitos: tema.usaHitos !== false,
    hitos: [], comentarios: [], documentos: [],
    historial: [{ event: `Tema creado (copia de ${tema.id})`, at: fmtDate(new Date()), by: activeUserName() }],
    ultimaActualizacion: fmtDate(new Date()),
    creadoPor: activeUserId(),
    __persisted: false
  };
  const ok = await withBusy(async () => {
    await dataApi.createTema(draft);
    await dataApi.logActivity(draft.id, `Tema creado como copia de ${tema.id}`);
    await reloadState();
  });
  if (ok) showToast(`Tarjeta copiada como ${nuevoId}`);
}

// (reorderColumn / setTemaEstado reemplazados por dataApi.reorderTemas /
//  dataApi.updateTemaColumna en el handler de drop del Kanban.)

// =========================================================
// Menu del tablero (boton "⋯" del tabbar): Etiquetas / Actividad
// =========================================================
let boardMenuView = "root"; // "root" | "etiquetas" | "editEtiqueta" | "actividad" | "columnas" | "editColumna"
let boardMenuEditing = null; // { id, nombre, color, nombreOriginal } mientras se edita/crea
let boardMenuEtiquetaFiltro = "";
let actividadWindowCount = 1; // cuantos bloques de 72hs se muestran

function openBoardMenu() {
  boardMenuView = "root";
  els.boardMenu.classList.remove("hidden");
  els.boardMenuOverlay.classList.remove("hidden");
  renderBoardMenu();
}

function closeBoardMenu() {
  els.boardMenu.classList.add("hidden");
  els.boardMenuOverlay.classList.add("hidden");
  boardMenuView = "root";
  boardMenuEditing = null;
  boardMenuEditingColumna = null;
  boardMenuEtiquetaFiltro = "";
  actividadWindowCount = 1;
}

function boardMenuGoBack() {
  boardMenuView = boardMenuView === "editEtiqueta" ? "etiquetas"
    : boardMenuView === "editColumna" ? "columnas"
    : "root";
  renderBoardMenu();
}

function renderBoardMenu() {
  els.boardMenuBack.classList.toggle("hidden", boardMenuView === "root");
  if (boardMenuView === "etiquetas") renderBoardMenuEtiquetas();
  else if (boardMenuView === "editEtiqueta") renderBoardMenuEditEtiqueta();
  else if (boardMenuView === "actividad") renderBoardMenuActividad();
  else if (boardMenuView === "columnas") renderBoardMenuColumnas();
  else if (boardMenuView === "editColumna") renderBoardMenuEditColumna();
  else renderBoardMenuRoot();
}

function renderBoardMenuRoot() {
  els.boardMenuTitle.textContent = "Menú";
  els.boardMenuBody.innerHTML = `
    <button type="button" class="board-menu-item" data-board-nav="etiquetas">
      <span class="board-menu-item-ico">${KMENU_ICONS.etiqueta}</span>Etiquetas
    </button>
    <button type="button" class="board-menu-item" data-board-nav="actividad">
      <span class="board-menu-item-ico">${KMENU_ICONS.reloj}</span>Actividad
    </button>
    ${puedeEditar() ? `<button type="button" class="board-menu-item" data-board-nav="columnas">
      <span class="board-menu-item-ico">${KMENU_ICONS.columnas}</span>Columnas
    </button>` : ""}
    <div class="board-menu-sep"></div>
    <button type="button" class="board-menu-item" data-board-goto="reportes">
      <span class="board-menu-item-ico">${KMENU_ICONS.reporte}</span>Reportes
    </button>
    <button type="button" class="board-menu-item" data-board-goto="responsables">
      <span class="board-menu-item-ico">${KMENU_ICONS.persona}</span>Responsables
    </button>
  `;
  els.boardMenuBody.querySelectorAll("[data-board-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      boardMenuView = btn.dataset.boardNav;
      if (boardMenuView === "actividad") actividadWindowCount = 1;
      if (boardMenuView === "etiquetas") boardMenuEtiquetaFiltro = "";
      renderBoardMenu();
    });
  });
  els.boardMenuBody.querySelectorAll("[data-board-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeBoardMenu();
      navigateTo(btn.dataset.boardGoto);
    });
  });
}

// ---------------- Columnas: gestion (fase 2) ----------------
let boardMenuEditingColumna = null; // { id, nombre, color, isFixed, isNew }

function renderBoardMenuColumnas() {
  els.boardMenuTitle.textContent = "Columnas";
  const cols = state.columnas.slice().sort((a, b) => a.orden - b.orden);
  const editable = puedeEditar();

  els.boardMenuBody.innerHTML = `
    <div class="board-menu-section-title">Columnas de la pizarra</div>
    <div class="board-label-list">
      ${cols.map((c, idx) => {
        const count = state.temas.filter((t) => t.columnaId === c.id).length;
        const isFixed = c.esInicial || c.esFinal || c.esArchivado;
        // No asume una sola columna fija a cada punta (ahora Cerrado Y
        // Archivados son fijas al final) -- una fila movible solo puede
        // subir/bajar si el vecino en esa direccion tambien es movible.
        const canUp = !isFixed && idx > 0 && !esColumnaFija(cols[idx - 1]);
        const canDown = !isFixed && idx < cols.length - 1 && !esColumnaFija(cols[idx + 1]);
        const etiquetaFija = c.esInicial ? "Inicial" : (c.esArchivado ? "Archivada" : "Final");
        return `
        <div class="board-label-row" data-columna-row="${c.id}">
          <span class="board-label-badge" style="background:${columnaColorHex(c.color)};color:#fff">
            ${escHtml(c.nombre)}${isFixed ? ` · ${etiquetaFija}` : ""}
          </span>
          <span style="display:flex;gap:2px;align-items:center">
            ${editable && !isFixed ? `
              <button type="button" class="board-label-edit" data-col-up="${c.id}" ${canUp ? "" : "disabled"} title="Subir">↑</button>
              <button type="button" class="board-label-edit" data-col-down="${c.id}" ${canDown ? "" : "disabled"} title="Bajar">↓</button>
            ` : ""}
            ${editable ? `<button type="button" class="board-label-edit" data-col-edit="${c.id}" aria-label="Editar columna" title="Editar nombre y color">${KMENU_ICONS.editar}</button>` : ""}
            ${editable && !isFixed ? `<button type="button" class="board-label-edit" data-col-delete="${c.id}" ${count ? "disabled" : ""} aria-label="Eliminar columna" title="${count ? `Vacia la columna primero (${count} temas)` : "Eliminar columna"}">${icon("papelera", 14)}</button>` : ""}
          </span>
        </div>`;
      }).join("")}
    </div>
    ${editable ? `<button type="button" class="board-menu-item board-menu-create" id="boardColumnaCrear">+ Agregar columna</button>` : ""}
  `;

  els.boardMenuBody.querySelectorAll("[data-col-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const col = cols.find((c) => c.id === btn.dataset.colEdit);
      openEditColumna(col);
    });
  });

  els.boardMenuBody.querySelectorAll("[data-col-delete]:not([disabled])").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const col = cols.find((c) => c.id === btn.dataset.colDelete);
      if (!confirm(`Eliminar la columna "${col.nombre}"?`)) return;
      const ok = await withBusy(async () => {
        await pizarraApi.deleteColumna(col.id);
        await reloadState(state.currentPizarraId);
      });
      if (ok) { boardMenuView = "columnas"; renderBoardMenu(); showToast("Columna eliminada"); }
    });
  });

  els.boardMenuBody.querySelectorAll("[data-col-up]:not([disabled])").forEach((btn) => {
    btn.addEventListener("click", () => moverColumna(btn.dataset.colUp, -1, cols));
  });
  els.boardMenuBody.querySelectorAll("[data-col-down]:not([disabled])").forEach((btn) => {
    btn.addEventListener("click", () => moverColumna(btn.dataset.colDown, 1, cols));
  });

  document.getElementById("boardColumnaCrear")?.addEventListener("click", () => openEditColumna(null));
}

function openEditColumna(col) {
  boardMenuEditingColumna = col
    ? { id: col.id, nombre: col.nombre, color: col.color || "warm-gray", isFixed: esColumnaFija(col), esArchivado: Boolean(col.esArchivado), isNew: false }
    : { id: null, nombre: "", color: "warm-gray", isFixed: false, esArchivado: false, isNew: true };
  boardMenuView = "editColumna";
  renderBoardMenu();
}

function renderBoardMenuEditColumna() {
  const draft = boardMenuEditingColumna;
  els.boardMenuTitle.textContent = draft.isNew ? "Nueva columna" : "Editar columna";

  els.boardMenuBody.innerHTML = `
    <div class="board-label-preview" id="boardColumnaPreview" style="background:${columnaColorHex(draft.color)}">${escHtml(draft.nombre) || "Columna"}</div>
    <label class="board-menu-field-label" for="boardColumnaNombre">Nombre</label>
    <input type="text" class="board-menu-input" id="boardColumnaNombre" value="${escHtml(draft.nombre)}" placeholder="Nombre de la columna" ${draft.esArchivado ? "disabled" : ""} />
    ${draft.esArchivado ? `<p style="font-size:11.5px;color:var(--muted);margin:-4px 0 0">El nombre de esta columna no se puede cambiar.</p>` : ""}
    <div class="board-menu-field-label">Color</div>
    <div id="boardColumnaColorGrid">${columnaColorGridHtml(draft.color)}</div>
    <button type="button" class="primary board-menu-save" id="boardColumnaGuardar">Guardar</button>
  `;

  const nombreInput = document.getElementById("boardColumnaNombre");
  const preview = document.getElementById("boardColumnaPreview");
  nombreInput.addEventListener("input", () => {
    draft.nombre = nombreInput.value;
    preview.textContent = draft.nombre || "Columna";
  });
  nombreInput.focus();

  document.getElementById("boardColumnaColorGrid").querySelectorAll("[data-columna-color]").forEach((tile) => {
    tile.addEventListener("click", () => {
      draft.color = tile.dataset.columnaColor;
      renderBoardMenuEditColumna();
    });
  });

  document.getElementById("boardColumnaGuardar").addEventListener("click", async () => {
    const nombre = nombreInput.value.trim();
    if (!nombre) { showToast("El nombre de la columna es requerido"); return; }
    const ok = await withBusy(async () => {
      if (draft.isNew) {
        await pizarraApi.addColumnaIntermedia(state.currentPizarraId, nombre, draft.color);
      } else {
        await pizarraApi.updateColumna(draft.id, { nombre, color: draft.color });
      }
      await reloadState(state.currentPizarraId);
    });
    if (ok) {
      boardMenuView = "columnas";
      boardMenuEditingColumna = null;
      renderBoardMenu();
      showToast(draft.isNew ? "Columna creada" : "Columna actualizada");
    }
  });
}

// Reordena dos columnas intermedias adyacentes (nunca cruza la inicial/final).
async function moverColumna(id, delta, cols) {
  const idx = cols.findIndex((c) => c.id === id);
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= cols.length) return;
  if (esColumnaFija(cols[targetIdx])) return;
  const reordered = cols.slice();
  [reordered[idx], reordered[targetIdx]] = [reordered[targetIdx], reordered[idx]];
  const ok = await withBusy(async () => {
    await pizarraApi.reorderColumnas(state.currentPizarraId, reordered.map((c) => c.id));
    await reloadState(state.currentPizarraId);
  });
  if (ok) { boardMenuView = "columnas"; renderBoardMenu(); }
}

// ---------------- Etiquetas: lista ----------------
function renderBoardMenuEtiquetas() {
  els.boardMenuTitle.textContent = "Etiquetas";
  const q = boardMenuEtiquetaFiltro.trim().toLowerCase();
  const lista = (state.etiquetas || []).filter((e) => !q || e.nombre.toLowerCase().includes(q));

  els.boardMenuBody.innerHTML = `
    <input type="text" class="board-menu-search" id="boardEtiquetaSearch" placeholder="Buscar etiquetas..." value="${escHtml(boardMenuEtiquetaFiltro)}" />
    <div class="board-menu-section-title">Etiquetas</div>
    <div class="board-label-list">
      ${lista.length ? lista.map((e) => {
        const { bg, text } = resolveTagColor(e.color);
        return `
        <div class="board-label-row" data-label-id="${e.id}">
          <span class="board-label-badge" style="background:${bg};color:${text}">${escHtml(e.nombre)}</span>
          ${puedeEditar() ? `<button type="button" class="board-label-edit" data-label-edit="${e.id}" aria-label="Editar etiqueta" title="Editar etiqueta">${KMENU_ICONS.editar}</button>` : ""}
        </div>`;
      }).join("") : `<p class="board-menu-empty">Sin etiquetas.</p>`}
    </div>
    ${puedeEditar() ? `<button type="button" class="board-menu-item board-menu-create" id="boardEtiquetaCrear">+ Crear una etiqueta nueva</button>` : ""}
  `;

  const searchInput = document.getElementById("boardEtiquetaSearch");
  searchInput.addEventListener("input", () => {
    boardMenuEtiquetaFiltro = searchInput.value;
    renderBoardMenuEtiquetas();
    const el = document.getElementById("boardEtiquetaSearch");
    el.focus();
    el.selectionStart = el.selectionEnd = el.value.length;
  });

  els.boardMenuBody.querySelectorAll("[data-label-edit]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openEditEtiqueta(state.etiquetas.find((x) => x.id === btn.dataset.labelEdit) || null);
    });
  });
  if (puedeEditar()) {
    els.boardMenuBody.querySelectorAll("[data-label-id]").forEach((row) => {
      row.addEventListener("click", () => {
        openEditEtiqueta(state.etiquetas.find((x) => x.id === row.dataset.labelId) || null);
      });
    });
  }
  document.getElementById("boardEtiquetaCrear")?.addEventListener("click", () => openEditEtiqueta(null));
}

// ---------------- Etiquetas: crear / editar ----------------
function openEditEtiqueta(et) {
  boardMenuEditing = et
    ? { id: et.id, nombre: et.nombre, color: et.color, nombreOriginal: et.nombre }
    : { id: null, nombre: "", color: TAG_COLORS[0].name, nombreOriginal: null };
  boardMenuView = "editEtiqueta";
  renderBoardMenu();
}

function renderBoardMenuEditEtiqueta() {
  const draft = boardMenuEditing;
  const isEdit = Boolean(draft.id);
  els.boardMenuTitle.textContent = isEdit ? "Editar etiqueta" : "Nueva etiqueta";
  const preview0 = resolveTagColor(draft.color);

  els.boardMenuBody.innerHTML = `
    <div class="board-label-preview" id="boardLabelPreview" style="background:${preview0.bg};color:${preview0.text}">${escHtml(draft.nombre) || "Etiqueta"}</div>
    <label class="board-menu-field-label" for="boardEtiquetaNombre">Título</label>
    <input type="text" class="board-menu-input" id="boardEtiquetaNombre" value="${escHtml(draft.nombre)}" placeholder="Nombre de la etiqueta" />
    <div class="board-menu-field-label">Seleccionar un color</div>
    <div id="boardColorGrid">${tagColorGridHtml(resolveTagColor(draft.color).name)}</div>
    <button type="button" class="primary board-menu-save" id="boardEtiquetaGuardar">Guardar</button>
    ${isEdit && canDelete() ? `<button type="button" class="board-menu-delete" id="boardEtiquetaEliminar">Eliminar</button>` : ""}
  `;

  const nombreInput = document.getElementById("boardEtiquetaNombre");
  const preview = document.getElementById("boardLabelPreview");
  nombreInput.addEventListener("input", () => {
    draft.nombre = nombreInput.value;
    preview.textContent = draft.nombre || "Etiqueta";
  });
  nombreInput.focus();

  document.getElementById("boardColorGrid").querySelectorAll("[data-tag-color]").forEach((tile) => {
    tile.addEventListener("click", () => {
      draft.color = tile.dataset.tagColor;
      renderBoardMenuEditEtiqueta();
    });
  });

  document.getElementById("boardEtiquetaGuardar").addEventListener("click", async () => {
    const nombre = nombreInput.value.trim();
    if (!nombre) { showToast("El nombre de la etiqueta es requerido"); return; }
    const ok = await withBusy(async () => {
      if (isEdit) await guardarEdicionEtiqueta(draft.id, draft.nombreOriginal, nombre, draft.color);
      else {
        const creada = await dataApi.createEtiqueta({ nombre, color: draft.color, orden: state.etiquetas.length });
        state.etiquetas.push(creada);
      }
      await reloadState();
    });
    if (ok) {
      boardMenuView = "etiquetas";
      boardMenuEditing = null;
      renderBoardMenu();
      showToast(isEdit ? "Etiqueta actualizada" : "Etiqueta creada");
    }
  });

  document.getElementById("boardEtiquetaEliminar")?.addEventListener("click", async () => {
    if (!confirm(`Eliminar la etiqueta "${draft.nombre}"? Se quitará de todos los temas que la usan.`)) return;
    const ok = await withBusy(async () => {
      await eliminarEtiquetaCascada(draft.id, draft.nombreOriginal);
      await reloadState();
    });
    if (ok) {
      boardMenuView = "etiquetas";
      boardMenuEditing = null;
      renderBoardMenu();
      showToast("Etiqueta eliminada");
    }
  });
}

// Renombrar/recolorear una etiqueta del catalogo se propaga a los temas que la usan
// (temas.etiquetas es una copia embebida, ver 006/007 en supabase/migrations).
async function guardarEdicionEtiqueta(id, nombreOriginal, nuevoNombre, nuevoColor) {
  await dataApi.updateEtiqueta(id, { nombre: nuevoNombre, color: nuevoColor });
  const afectados = state.temas.filter((t) => (t.etiquetas || []).some((et) => et.nombre === nombreOriginal));
  await Promise.all(afectados.map((t) => dataApi.updateTema(t.id, {
    ...t,
    etiquetas: t.etiquetas.map((et) => et.nombre === nombreOriginal ? { nombre: nuevoNombre, color: nuevoColor } : et)
  })));
}

async function eliminarEtiquetaCascada(id, nombre) {
  const afectados = state.temas.filter((t) => (t.etiquetas || []).some((et) => et.nombre === nombre));
  await Promise.all(afectados.map((t) => dataApi.updateTema(t.id, {
    ...t,
    etiquetas: t.etiquetas.filter((et) => et.nombre !== nombre)
  })));
  await dataApi.deleteEtiqueta(id);
}

// ---------------- Actividad: ultimas 72hs, con "cargar mas" ----------------
function getAllActivityEvents() {
  return state.temas.flatMap((t) =>
    (t.historial || []).map((h) => ({ ...h, temaId: t.id, temaNombre: t.nombre }))
  ).sort((a, b) => (b.createdAt || b.at || "").localeCompare(a.createdAt || a.at || ""));
}

function initialsOf(name) {
  return String(name || "?").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

function renderBoardMenuActividad() {
  els.boardMenuTitle.textContent = "Actividad";
  const all = getAllActivityEvents();
  const visibleCountAt = (n) => {
    const cutoff = Date.now() - n * 72 * 3600 * 1000;
    return all.filter((ev) => !ev.createdAt || new Date(ev.createdAt).getTime() >= cutoff).length;
  };
  const visible = all.slice(0, visibleCountAt(actividadWindowCount));
  const hayMas = visible.length < all.length;

  els.boardMenuBody.innerHTML = `
    <div class="board-activity-list">
      ${visible.length ? visible.map((ev) => `
        <div class="board-activity-row" data-tema="${ev.temaId}">
          <div class="board-activity-avatar">${escHtml(initialsOf(ev.by))}</div>
          <div class="board-activity-content">
            <div class="board-activity-text"><strong>${escHtml(ev.by || "sistema")}</strong> ${escHtml(ev.event)} <span class="board-activity-tema">→ ${escHtml(ev.temaNombre)}</span></div>
            <div class="board-activity-date">${ev.createdAt ? fmtDateTimeNice(ev.createdAt) : fmtDateNice(ev.at)}</div>
          </div>
        </div>`).join("") : `<p class="board-menu-empty">Sin actividad en las últimas 72 horas.</p>`}
    </div>
    ${hayMas ? `<button type="button" class="board-menu-item board-menu-create" id="boardActividadMas">Cargar más actividad</button>` : ""}
  `;

  els.boardMenuBody.querySelectorAll("[data-tema]").forEach((row) => {
    row.addEventListener("click", () => { closeBoardMenu(); openTemaFormById(row.dataset.tema); });
  });
  document.getElementById("boardActividadMas")?.addEventListener("click", () => {
    // Avanza de a bloques de 72hs, pero si un bloque no trae nada nuevo
    // (hueco en el historial) sigue avanzando hasta encontrar el siguiente
    // con actividad, para que el click siempre muestre un cambio.
    const before = visible.length;
    let n = actividadWindowCount;
    do { n += 1; } while (visibleCountAt(n) === before && visibleCountAt(n) < all.length);
    actividadWindowCount = n;
    renderBoardMenuActividad();
  });
}

// =========================================================
// TABLA (los mismos temas del tablero, como planilla editable)
// =========================================================
// Una fila por tema. Lee y escribe los mismos datos que la pestaña Temas:
// cada celda guarda solo su campo (dataApi.updateTemaCampos), asi dos
// personas editando columnas distintas del mismo tema no se pisan.
// - Editar: clic en la celda (o Enter/F2 con el foco puesto). Texto y fecha
//   se editan en la celda; lo demas abre un panel anclado a ella. Guarda al
//   salir o con Enter; Esc descarta.
// - Mientras hay una celda en edicion no se redibuja la tabla (ttEditor):
//   un cambio remoto queda pendiente hasta cerrarla.
// - Las constantes y el estado (TT_*, tt*) estan arriba, antes de init().

// Preferencias visuales por usuario: orden y visibilidad de columnas, y
// agrupacion. Una columna agregada mas adelante aparece al final.
function ttConfig() {
  const userId = activeUserId() || "anon";
  if (ttCfg && ttCfg.userId === userId) return ttCfg;
  let g = {};
  try { g = JSON.parse(localStorage.getItem(`sgtemas_tabla_${userId}`)) || {}; } catch (e) { g = {}; }
  const claves = TT_COLUMNAS.map((c) => c.key);
  const orden = (Array.isArray(g.orden) ? g.orden : []).filter((k, i, a) => claves.includes(k) && a.indexOf(k) === i);
  ttCfg = {
    userId,
    orden: [...orden, ...claves.filter((k) => !orden.includes(k))],
    ocultas: (Array.isArray(g.ocultas) ? g.ocultas : []).filter((k) => claves.includes(k)),
    grupo: ["estado", "responsable"].includes(g.grupo) ? g.grupo : ""
  };
  return ttCfg;
}

function ttGuardarConfig(cambios) {
  const cfg = Object.assign(ttConfig(), cambios);
  try {
    localStorage.setItem(`sgtemas_tabla_${cfg.userId}`, JSON.stringify({ orden: cfg.orden, ocultas: cfg.ocultas, grupo: cfg.grupo }));
  } catch (e) { /* sin lugar o bloqueado: la preferencia dura lo que dure la sesion */ }
  renderTabla();
}

function ttColumna(key) { return key === "nombre" ? TT_COL_NOMBRE : TT_COLUMNAS.find((c) => c.key === key); }
function ttColumnasVisibles() {
  const cfg = ttConfig();
  return cfg.orden.filter((k) => !cfg.ocultas.includes(k)).map(ttColumna);
}

function ttNombresResp(t) { return (t.responsable || "").split(",").map((s) => s.trim()).filter(Boolean); }

function ttUltimoComentario(t) {
  const cs = t.comentarios || [];
  if (!cs.length) return null;
  const c = cs.reduce((a, b) => ((b.createdAt || b.at || "") > (a.createdAt || a.at || "") ? b : a));
  // El texto es HTML de Quill: DOMParser arma un documento inerte (no corre
  // scripts ni pide imagenes) del que solo se toma el texto.
  const doc = new DOMParser().parseFromString(String(c.text || "").replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, " $&"), "text/html");
  const texto = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  return { texto: texto || "(imagen adjunta)", autor: c.by || "", fecha: c.at };
}

function ttAvance(t) {
  const hs = hitosDe(t);
  return { hechos: hs.filter((h) => h.estado === "Cerrado").length, total: hs.length };
}

function ttDias(t) {
  return t.fechaLimite ? diasRestantesInfo(t.fechaLimite, esTemaFinalizado(t) ? t.fechaCierre : null).dias : null;
}

// Valor para ordenar; null = vacio (siempre va al final, en los dos sentidos).
function ttClave(t, key) {
  switch (key) {
    case "estado": return state.columnas.find((c) => c.id === t.columnaId)?.orden ?? null;
    case "prioridad": return ["Alta", "Media", "Baja"].indexOf(t.prioridad || "Media");
    case "etiquetas": return (t.etiquetas || []).map((e) => e.nombre).join(", ") || null;
    case "dias": return ttDias(t);
    case "avance": { const a = ttAvance(t); return a.total ? a.hechos / a.total : null; }
    case "documentos": return (t.documentos || []).length;
    case "comentario": {
      const cs = (t.comentarios || []).map((c) => c.createdAt || c.at || "").sort();
      return cs.length ? cs[cs.length - 1] : null;
    }
    default: return t[key] || null;
  }
}

// Filtros propios de la pestaña + buscador general. Sin orden elegido, el
// mismo del tablero: por columna y, dentro de cada una, el orden manual.
function ttTemas() {
  const q = (els.globalSearch.value || "").trim().toLowerCase();
  const temas = state.temas.filter((t) => {
    if (!isTemaVisible(t)) return false;
    if (showMisTemasTabla && !(t.responsable || "").includes(activeUserName())) return false;
    if (!matchSelAny(els.fTResponsable, ttNombresResp(t))) return false;
    if (!matchSel(els.fTEstado, t.estado)) return false;
    if (!matchSel(els.fTPrioridad, t.prioridad)) return false;
    if (!matchSelAny(els.fTEtiqueta, (t.etiquetas || []).map((e) => e.nombre))) return false;
    return temaCoincideBusqueda(t, q);
  });
  const { key, dir } = ttOrden;
  const pos = new Map(temas.map((t, i) => [t, i]));
  const base = (a, b) => (ttClave(a, "estado") ?? 1e9) - (ttClave(b, "estado") ?? 1e9) || pos.get(a) - pos.get(b);
  if (!key) return temas.sort(base);
  return temas.sort((a, b) => {
    const x = ttClave(a, key), y = ttClave(b, key);
    if (x === null || y === null) return (x === null) - (y === null) || base(a, b);
    const d = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "es", { numeric: true, sensitivity: "base" });
    return d * dir || base(a, b);
  });
}

// [{ titulo, color, temas }]. Por responsable, un tema compartido aparece en
// el grupo de cada persona.
function ttGrupos(temas) {
  const grupo = ttConfig().grupo;
  if (grupo === "estado") {
    return state.columnas.slice().sort((a, b) => a.orden - b.orden)
      .map((c) => ({ titulo: c.nombre, color: msDotColor(c.nombre), temas: temas.filter((t) => t.columnaId === c.id) }))
      .filter((g) => g.temas.length);
  }
  if (grupo === "responsable") {
    const nombres = unique(temas.flatMap(ttNombresResp)).sort((a, b) => a.localeCompare(b, "es"));
    return [
      ...nombres.map((n) => ({ titulo: n, temas: temas.filter((t) => ttNombresResp(t).includes(n)) })),
      { titulo: "Sin responsable", temas: temas.filter((t) => !ttNombresResp(t).length) }
    ].filter((g) => g.temas.length);
  }
  return [{ temas }];
}

// ---------------- Dibujo ----------------
function ttEditable(t, key) {
  return puedeEditar() && Boolean(ttColumna(key)?.tipo) && key !== "comentario";
}

function ttValorHtml(t, key) {
  const vacio = `<span class="tt-vacio">—</span>`;
  switch (key) {
    case "nombre":
      return `${t.privado ? icon("candado", 12) + " " : ""}${escHtml(t.nombre)}`;
    case "estado":
      return `<span class="tt-estado"><i style="background:${msDotColor(t.estado)}"></i>${escHtml(t.estado)}</span>`;
    case "etiquetas":
      return (t.etiquetas || []).length ? `<span class="tt-chips">${t.etiquetas.map((e) => etiquetaChipHtml(e)).join("")}</span>` : vacio;
    case "responsable":
      return t.responsable ? respDisplay(t.responsable) : vacio;
    case "prioridad": {
      const p = t.prioridad || "Media";
      return `<span class="prio prio-${p.toLowerCase()}">${p}</span>`;
    }
    case "fechaInicio":
      return t.fechaInicio ? fmtDateNice(t.fechaInicio) : vacio;
    case "fechaLimite":
      return (t.fechaLimite ? fmtDateNice(t.fechaLimite) : vacio)
        + (fechaLimiteDesdeHitos(t) ? `<span class="tt-auto" title="Se toma de la fecha del último hito">${icon("prioridad", 12)}</span>` : "");
    case "dias": {
      const d = ttDias(t);
      if (d === null) return vacio;
      const cerrado = esTemaFinalizado(t);
      const tono = cerrado ? "cerrado" : d < 0 ? "vencido" : d <= 7 ? "pronto" : "";
      return `<span class="tt-dias ${tono}">${tono === "vencido" ? icon("alerta", 13) : ""}${d}d</span>`;
    }
    case "avance": {
      const a = ttAvance(t);
      if (!a.total) return vacio;
      return `<span class="tt-avance"><span class="hito-progress-bar"><span class="hito-progress-fill" style="width:${Math.round(a.hechos / a.total * 100)}%"></span></span><span class="hito-progress-label">${a.hechos}/${a.total}</span></span>`;
    }
    case "documentos": {
      const n = (t.documentos || []).length;
      return n ? `${icon("adjunto", 13)} ${n}` : vacio;
    }
    case "comentario": {
      const c = ttUltimoComentario(t);
      if (!c) return `<span class="tt-vacio">${puedeEditar() ? "Comentar" : "—"}</span>`;
      return `<span class="tt-com"><span>${escHtml(c.texto)}</span><small>${fmtDateNice(c.fecha)} · ${escHtml(c.autor || "sistema")}</small></span>`;
    }
    default:
      return t[key] ? escHtml(t[key]) : vacio;
  }
}

// Texto de ayuda al pasar el mouse: el valor completo, por si quedo cortado.
function ttTitulo(t, key) {
  if (key === "comentario") return ttUltimoComentario(t)?.texto || "Ver y agregar comentarios";
  if (key === "etiquetas") return (t.etiquetas || []).map((e) => e.nombre).join(", ");
  if (key === "fechaLimite" && fechaLimiteDesdeHitos(t)) return "Se toma de la fecha del último hito";
  return ["nombre", "descripcion", "responsable", "solicitante", "municipio", "expediente"].includes(key) ? (t[key] || "") : "";
}

function ttCeldaHtml(t, col) {
  const edita = ttEditable(t, col.key) && !(col.key === "fechaLimite" && fechaLimiteDesdeHitos(t));
  const cls = ["tt-c", `tt-c-${col.key}`, edita ? "tt-edita" : "", col.key === "comentario" ? "tt-abre" : ""].filter(Boolean).join(" ");
  return `<td class="${cls}" data-col="${col.key}" tabindex="-1" title="${escHtml(ttTitulo(t, col.key))}"><div class="tt-valor">${ttValorHtml(t, col.key)}</div></td>`;
}

function ttFilaHtml(t, cols) {
  return `<tr data-id="${escHtml(t.id)}">
    <td class="tt-c tt-fija ${puedeEditar() ? "tt-edita" : "tt-abre"}" data-col="nombre" tabindex="-1" title="${escHtml(t.nombre)}">
      <div class="tt-tema">
        <span class="tt-id">${escHtml(t.id)}</span>
        <div class="tt-valor">${ttValorHtml(t, "nombre")}</div>
        <span class="tt-botones">
          ${puedeEditar() ? `<button type="button" class="tt-ico" data-tt-editar title="Editar tema" aria-label="Editar ${escHtml(t.id)}">${icon("lapiz", 15)}</button>` : ""}
          <button type="button" class="tt-ico" data-tt-abrir title="Abrir tema" aria-label="Abrir ${escHtml(t.id)}">${icon("abrir", 15)}</button>
        </span>
      </div>
    </td>
    ${cols.map((c) => ttCeldaHtml(t, c)).join("")}
  </tr>`;
}

function ttEncabezadoHtml(col, fija) {
  const activo = ttOrden.key === col.key;
  return `<th scope="col" class="${fija ? "tt-fija" : ""}" data-col="${col.key}" aria-sort="${activo ? (ttOrden.dir === 1 ? "ascending" : "descending") : "none"}" ${fija ? "" : 'draggable="true"'}>
    <button type="button" class="tt-orden" title="Clic para ordenar${fija ? "" : " · arrastrar para mover"}">${escHtml(col.label)}</button>
  </th>`;
}

function renderTabla() {
  if (!document.getElementById("view-tabla")?.classList.contains("active")) return;
  if (ttEditor) { ttRenderPendiente = true; return; }
  ttRenderPendiente = false;

  const foco = document.activeElement?.closest?.("#ttBody td[data-col]");
  const focoEn = foco ? { id: foco.parentElement.dataset.id, key: foco.dataset.col } : null;

  const cfg = ttConfig();
  const cols = ttColumnasVisibles();
  const temas = ttTemas();
  const grupos = ttGrupos(temas);

  els.ttCols.innerHTML = `<col class="tt-col-tema">${cols.map((c) => `<col style="width:${c.ancho}px">`).join("")}`;
  els.ttTabla.style.setProperty("--tt-resto", `${cols.reduce((s, c) => s + c.ancho, 0)}px`);
  els.ttHead.innerHTML = `<tr>${ttEncabezadoHtml(TT_COL_NOMBRE, true)}${cols.map((c) => ttEncabezadoHtml(c)).join("")}</tr>`;

  const resto = cols.length ? `<td colspan="${cols.length}"></td>` : "";
  els.ttBody.innerHTML = temas.length
    ? grupos.map((g) => (g.titulo
        ? `<tr class="tt-grupo"><td class="tt-fija"><div>${g.color ? `<i style="background:${g.color}"></i>` : ""}<span>${escHtml(g.titulo)}</span><b>${g.temas.length}</b></div></td>${resto}</tr>`
        : "") + g.temas.map((t) => ttFilaHtml(t, cols)).join("")).join("")
    : `<tr class="tt-nada"><td class="tt-fija">No hay temas con estos filtros.</td>${resto}</tr>`;

  els.ttPieFila.hidden = !puedeEditar();
  els.ttPieResto.hidden = !cols.length;
  if (cols.length) els.ttPieResto.colSpan = cols.length;

  const total = state.temas.filter(isTemaVisible).length;
  els.ttCuenta.textContent = temas.length === total ? `${total} tema${total === 1 ? "" : "s"}` : `${temas.length} de ${total} temas`;
  els.ttAgruparBtn.querySelector("span").textContent = cfg.grupo === "estado" ? "Por estado" : cfg.grupo === "responsable" ? "Por responsable" : "Agrupar";
  els.ttAgruparBtn.classList.toggle("tt-activo", Boolean(cfg.grupo));
  els.ttColumnasBtn.querySelector("span").textContent = cfg.ocultas.length ? `Columnas (${cols.length} de ${TT_COLUMNAS.length})` : "Columnas";
  els.ttColumnasBtn.classList.toggle("tt-activo", cfg.ocultas.length > 0);

  const celda = (focoEn && ttCelda(focoEn.id, focoEn.key)) || els.ttBody.querySelector("td[data-col]");
  if (celda) celda.tabIndex = 0;
  if (focoEn && celda) celda.focus({ preventScroll: true });
}

function ttCelda(id, key) {
  return [...els.ttBody.querySelectorAll(`td[data-col="${key}"]`)].find((td) => td.parentElement.dataset.id === id) || null;
}

// Redibuja solo el contenido de una celda. No se toca el <td>: un clic en
// curso sobre otra parte de la tabla no se pierde.
function ttRefrescarCelda(id, key) {
  const t = state.temas.find((x) => x.id === id);
  if (!t) return;
  els.ttBody.querySelectorAll(`td[data-col="${key}"]`).forEach((td) => {
    if (td.parentElement.dataset.id !== id) return;
    td.querySelector(".tt-valor").innerHTML = ttValorHtml(t, key);
    td.title = ttTitulo(t, key);
  });
}

function ttEstadoGuardado(texto) {
  els.ttGuardado.textContent = texto;
  clearTimeout(ttGuardadoTimer);
  if (texto === "Guardado") ttGuardadoTimer = setTimeout(() => { els.ttGuardado.textContent = ""; }, 2500);
}

// ---------------- Guardado ----------------
// Pinta el cambio al toque y lo guarda. Los cambios en vuelo quedan en
// ttEnVuelo para que un refresco que llegue en el medio no muestre por un
// instante el valor viejo (ver reloadState). Si falla, vuelve el anterior.
async function ttGuardar(id, key, valor) {
  const t = state.temas.find((x) => x.id === id);
  if (!t) { showToast("Ese tema ya no está en la pizarra."); return; }
  let cambios, guardar, evento;
  if (key === "estado") {
    const col = state.columnas.find((c) => c.id === valor);
    if (!col) return;
    const extra = extraPorCambioDeColumna(t, col);
    cambios = { columnaId: col.id, estado: col.nombre, esInicial: col.esInicial, esFinal: col.esFinal, esArchivado: col.esArchivado };
    if ("fecha_cierre" in extra) Object.assign(cambios, { fechaCierre: extra.fecha_cierre || "", cerradoPor: extra.cerrado_por || "" });
    guardar = () => dataApi.updateTemaColumna(id, col.id, extra);
    evento = `Cambio a ${col.nombre}`;
  } else {
    cambios = { [key]: valor };
    guardar = () => dataApi.updateTemaCampos(id, cambios);
    evento = `Tema editado: ${ttColumna(key).label.toLowerCase()}`;
  }
  const antes = Object.fromEntries(Object.keys(cambios).map((k) => [k, t[k]]));
  const enVuelo = { pizarraId: state.currentPizarraId, id, cambios };
  Object.assign(t, cambios);
  ttEnVuelo.push(enVuelo);
  [key, "dias"].forEach((k) => ttRefrescarCelda(id, k));
  ttEstadoGuardado("Guardando…");

  const ok = await withBusy(async () => {
    await guardar();
    await dataApi.logActivity(id, evento);
  });
  ttEnVuelo.splice(ttEnVuelo.indexOf(enVuelo), 1);
  if (!ok) {
    const actual = state.temas.find((x) => x.id === id);
    if (actual) Object.assign(actual, antes);
    [key, "dias"].forEach((k) => ttRefrescarCelda(id, k));
  }
  if (ttEnVuelo.length) return; // el ultimo en terminar refresca todo
  ttEstadoGuardado(ok ? "Guardado" : "No se pudo guardar");
  if (hayModalAbierto()) { pendingRemoteRefresh = true; return; }
  await withBusy(() => reloadState());
}

// ---------------- Edicion en la celda ----------------
function ttTerminarEdicion() {
  ttEditor = null;
  // Con demora: esto corre al soltar el foco, en el mousedown de un clic que
  // todavia no termino; redibujar ahi mismo se comeria ese clic.
  if (ttRenderPendiente) setTimeout(() => { if (ttRenderPendiente) renderTabla(); }, 250);
}

function ttEditar(td) {
  const id = td.parentElement.dataset.id;
  const key = td.dataset.col;
  if (ttEditor) ttEditor.cerrar(true);
  const t = state.temas.find((x) => x.id === id);
  const col = ttColumna(key);
  if (!t || !ttEditable(t, key)) return;
  if (key === "fechaLimite" && fechaLimiteDesdeHitos(t)) {
    showToast("El vencimiento se toma del último hito. Cambialo desde los hitos del tema.");
    return;
  }
  if (col.tipo === "texto" || col.tipo === "fecha") ttEditarEnCelda(td, t, col);
  else if (col.tipo === "area") ttEditarTextoLargo(td, t, col);
  else ttEditarOpciones(td, t, col);
}

function ttEditarEnCelda(td, t, col) {
  const { id } = t;
  const valorEl = td.querySelector(".tt-valor");
  const inicial = t[col.key] || "";
  const input = document.createElement("input");
  input.className = "tt-input";
  input.type = col.tipo === "fecha" ? "date" : "text";
  input.value = inicial;
  input.setAttribute("aria-label", `${col.label} de ${id}`);
  valorEl.replaceChildren(input);
  td.classList.add("tt-editando");

  let cerrado = false;
  const cerrar = (guardar) => {
    if (cerrado) return;
    cerrado = true;
    const valor = input.value.trim();
    const fechaMala = input.validity.badInput || (col.tipo === "fecha" && valor && !/^[12]\d{3}-/.test(valor));
    td.classList.remove("tt-editando");
    ttRefrescarCelda(id, col.key);
    ttTerminarEdicion();
    if (!guardar || valor === inicial) return;
    if (fechaMala) { showToast("Esa fecha no es válida."); return; }
    if (col.key === "nombre" && !valor) { showToast("El nombre del tema es requerido"); return; }
    ttGuardar(id, col.key, valor);
  };
  ttEditor = { cerrar };
  input.addEventListener("blur", () => cerrar(true));
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key !== "Enter" && e.key !== "Escape" && e.key !== "Tab") return;
    e.preventDefault();
    cerrar(e.key !== "Escape");
    ttMoverFoco(td, e.key === "Tab" ? (e.shiftKey ? "ArrowLeft" : "ArrowRight") : null);
  });
  input.focus();
  if (col.tipo === "texto") input.select();
  else { try { input.showPicker(); } catch (e) { /* sin soporte: queda el campo para escribir */ } }
}

// Panel flotante anclado a una celda o boton. alCerrar(guardar) corre una
// sola vez: guardar=false solo con Escape.
function ttPanel(ancla, { ancho = 260, html, etiqueta, alCerrar }) {
  ttPanelCerrar?.(true);
  const el = document.createElement("div");
  el.className = "tt-panel";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", etiqueta);
  el.style.width = `${Math.min(ancho, window.innerWidth - 16)}px`;
  el.innerHTML = html;
  document.body.appendChild(el);

  const ubicar = () => {
    const r = ancla.getBoundingClientRect();
    const alto = el.offsetHeight, w = el.offsetWidth;
    const abajo = window.innerHeight - r.bottom;
    const arriba = abajo < alto + 12 && r.top > abajo;
    el.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
    el.style.top = `${Math.max(8, arriba ? r.top - alto - 4 : Math.min(r.bottom + 4, window.innerHeight - alto - 8))}px`;
  };
  const afuera = (e) => { if (!el.contains(e.target) && !ancla.contains(e.target)) cerrar(true); };
  const tecla = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(false, true); return; }
    if (e.key === "Tab") { setTimeout(() => { if (!el.contains(document.activeElement)) cerrar(true); }, 0); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const ops = [...el.querySelectorAll(".tt-op:not([hidden])")];
    if (!ops.length || !el.contains(document.activeElement) || document.activeElement.matches("textarea")) return;
    e.preventDefault();
    const i = ops.indexOf(document.activeElement);
    ops[e.key === "ArrowDown" ? Math.min(i + 1, ops.length - 1) : Math.max(i - 1, 0)].focus();
  };
  let cerrado = false;
  const cerrar = (guardar = true, volverFoco = false) => {
    if (cerrado) return;
    cerrado = true;
    document.removeEventListener("pointerdown", afuera, true);
    document.removeEventListener("keydown", tecla, true);
    window.removeEventListener("resize", ubicar);
    els.ttWrap.removeEventListener("scroll", ubicar);
    el.remove();
    ttPanelCerrar = null;
    alCerrar?.(guardar);
    if (volverFoco) ancla.focus?.({ preventScroll: true });
  };
  document.addEventListener("pointerdown", afuera, true);
  document.addEventListener("keydown", tecla, true);
  window.addEventListener("resize", ubicar);
  els.ttWrap.addEventListener("scroll", ubicar);
  ttPanelCerrar = cerrar;
  ubicar();
  return { el, cerrar, ubicar };
}

function ttEditarTextoLargo(td, t, col) {
  const { id } = t;
  const inicial = t[col.key] || "";
  let area;
  const panel = ttPanel(td, {
    ancho: 360,
    etiqueta: `${col.label} de ${id}`,
    html: `<textarea class="tt-area" rows="5" aria-label="${col.label}"></textarea><p class="tt-nota">Enter guarda · Mayús + Enter baja de línea · Esc cancela</p>`,
    alCerrar: (guardar) => {
      td.classList.remove("tt-editando");
      ttTerminarEdicion();
      const valor = area.value.trim();
      if (guardar && valor !== inicial.trim()) ttGuardar(id, col.key, valor);
    }
  });
  area = panel.el.querySelector("textarea");
  area.value = inicial;
  td.classList.add("tt-editando");
  ttEditor = { cerrar: panel.cerrar };
  area.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); panel.cerrar(true, true); }
    if (e.key === "Tab") { e.preventDefault(); panel.cerrar(true); ttMoverFoco(td, e.shiftKey ? "ArrowLeft" : "ArrowRight"); }
  });
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
}

// Opciones de cada columna de lista: { valor, texto, punto?, marcada }.
// Se suma siempre lo que el tema ya tiene, aunque no este en la lista (una
// provincia escrita a mano, alguien que no figura en Responsables).
function ttOpciones(t, key) {
  if (key === "estado") {
    return state.columnas.slice().sort((a, b) => a.orden - b.orden)
      .map((c) => ({ valor: c.id, texto: c.nombre, punto: msDotColor(c.nombre), marcada: c.id === t.columnaId }));
  }
  if (key === "prioridad") {
    return ["Alta", "Media", "Baja"].map((p) => ({ valor: p, texto: p, punto: PRIORIDAD_COLORS[p], marcada: (t.prioridad || "Media") === p }));
  }
  if (key === "provincia") {
    const usadas = state.temas.map((x) => x.provincia).filter((p) => p && !TT_PROVINCIAS.includes(p));
    const todas = unique([...TT_PROVINCIAS, ...usadas]).sort((a, b) => a.localeCompare(b, "es"));
    return [{ valor: "", texto: "Sin provincia", marcada: !t.provincia }, ...todas.map((p) => ({ valor: p, texto: p, marcada: t.provincia === p }))];
  }
  if (key === "responsable") {
    const actuales = ttNombresResp(t);
    const base = state.responsables.map((r) => [r.nombre, r.apellido].filter(Boolean).join(" "));
    return unique([...base, ...actuales]).sort((a, b) => a.localeCompare(b, "es")).map((n) => ({ valor: n, texto: n, marcada: actuales.includes(n) }));
  }
  const actuales = t.etiquetas || [];
  const reg = getEtiquetasRegistro();
  return [...reg, ...actuales.filter((e) => !reg.some((r) => r.nombre === e.nombre))]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .map((e) => ({ valor: e.nombre, texto: e.nombre, punto: resolveTagColor(e.color).bg, marcada: actuales.some((x) => x.nombre === e.nombre) }));
}

function ttEditarOpciones(td, t, col) {
  const { id } = t;
  const multi = col.tipo === "multi";
  const ops = ttOpciones(t, col.key);
  const iniciales = ops.filter((o) => o.marcada).map((o) => o.valor);
  let elegidas = [...iniciales];
  const buscador = ops.length > 8;
  const panel = ttPanel(td, {
    ancho: 260,
    etiqueta: `${col.label} de ${id}`,
    html: `
      ${buscador ? `<label class="tt-buscar">${icon("buscar", 14)}<input type="text" placeholder="Buscar" aria-label="Buscar en ${col.label.toLowerCase()}"></label>` : ""}
      <div class="tt-lista">
        ${ops.map((o, i) => `<button type="button" class="tt-op" data-i="${i}" aria-pressed="${o.marcada}">
          ${multi ? `<span class="ms-box ${o.marcada ? "on" : ""}">${icon("check", 12)}</span>` : ""}
          ${o.punto ? `<i style="background:${o.punto}"></i>` : ""}
          <span class="tt-op-texto">${escHtml(o.texto)}</span>
          ${!multi && o.marcada ? icon("check", 14) : ""}
        </button>`).join("") || `<p class="tt-nota">${col.key === "etiquetas" ? "Todavía no hay etiquetas. Creálas abriendo el tema." : "Todavía no hay opciones cargadas."}</p>`}
      </div>
      ${multi ? `<div class="tt-panel-pie"><button type="button" class="primary" data-listo>Listo</button></div>` : ""}`,
    alCerrar: (guardar) => {
      td.classList.remove("tt-editando");
      ttTerminarEdicion();
      if (!multi || !guardar) return;
      if (elegidas.length === iniciales.length && elegidas.every((v) => iniciales.includes(v))) return;
      const actual = state.temas.find((x) => x.id === id) || t;
      if (col.key === "responsable") {
        // Mismo criterio que el formulario: solo el estado Pendiente admite
        // quedar sin responsable.
        if (!elegidas.length && actual.estado !== "Pendiente") { showToast("Selecciona al menos un responsable"); return; }
        ttGuardar(id, "responsable", elegidas.join(", "));
        return;
      }
      const reg = [...(actual.etiquetas || []), ...getEtiquetasRegistro()];
      ttGuardar(id, "etiquetas", elegidas.map((n) => reg.find((e) => e.nombre === n)).filter(Boolean).map(({ nombre, color }) => ({ nombre, color })));
    }
  });
  td.classList.add("tt-editando");
  ttEditor = { cerrar: panel.cerrar };
  // Responsables: se respeta el orden en que ya estaban cargados. Sin
  // repetidos: si no, abrir y cerrar la lista contaria como un cambio.
  if (col.key === "responsable") elegidas = unique(ttNombresResp(t));

  panel.el.querySelectorAll(".tt-op").forEach((b) => b.addEventListener("click", () => {
    const { valor } = ops[Number(b.dataset.i)];
    if (!multi) {
      const actual = iniciales[0];
      panel.cerrar(true, true);
      if (valor !== actual) ttGuardar(id, col.key, valor);
      return;
    }
    const on = !elegidas.includes(valor);
    elegidas = on ? [...elegidas, valor] : elegidas.filter((v) => v !== valor);
    b.setAttribute("aria-pressed", String(on));
    b.querySelector(".ms-box").classList.toggle("on", on);
  }));
  panel.el.querySelector("[data-listo]")?.addEventListener("click", () => panel.cerrar(true, true));
  const buscar = panel.el.querySelector(".tt-buscar input");
  buscar?.addEventListener("input", () => {
    const q = msNorm(buscar.value.trim());
    panel.el.querySelectorAll(".tt-op").forEach((b) => { b.hidden = !msNorm(ops[Number(b.dataset.i)].texto).includes(q); });
  });
  buscar?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    panel.el.querySelector(".tt-op:not([hidden])")?.click();
  });
  (buscar || panel.el.querySelector('.tt-op[aria-pressed="true"]') || panel.el.querySelector(".tt-op"))?.focus();
}

// ---------------- Teclado, clics y encabezado ----------------
// Flechas como en una planilla: la celda con foco es la unica parada de Tab.
function ttMoverFoco(td, tecla) {
  let destino = td;
  if (tecla === "ArrowLeft" || tecla === "ArrowRight") {
    const celdas = [...td.parentElement.querySelectorAll("td[data-col]")];
    destino = celdas[celdas.indexOf(td) + (tecla === "ArrowRight" ? 1 : -1)] || td;
  } else if (tecla) {
    const filas = [...els.ttBody.querySelectorAll("tr[data-id]")];
    const fila = filas[filas.indexOf(td.parentElement) + (tecla === "ArrowDown" ? 1 : -1)];
    destino = fila?.querySelector(`td[data-col="${td.dataset.col}"]`) || td;
  }
  destino.focus();
  destino.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function ttAccionCelda(td) {
  const t = state.temas.find((x) => x.id === td.parentElement.dataset.id);
  if (!t) return;
  const key = td.dataset.col;
  if (key === "comentario") ttAbrirComentarios(t);
  else if (key === "nombre" && !puedeEditar()) openTemaFormById(t.id);
  else if (ttEditable(t, key)) ttEditar(td);
}

// El panel de actividad del tema ya permite leer y comentar (el cuadro para
// escribir solo aparece en modo edicion).
function ttAbrirComentarios(t) {
  feedPanelVisible = true;
  openTemaForm(t, undefined, { mode: puedeEditar() ? "edit" : "view" });
  requestAnimationFrame(() => {
    document.getElementById("taskFeedPanel")?.scrollIntoView({ block: "nearest" });
    if (puedeEditar()) feedQuillInstance?.focus();
  });
}

function ttOrdenarPor(key) {
  if (ttOrden.key !== key) ttOrden = { key, dir: 1 };
  else if (ttOrden.dir === 1) ttOrden = { key, dir: -1 };
  else ttOrden = { key: null, dir: 1 };
  renderTabla();
}

// Mueve una columna delante o detras de otra.
function ttMoverColumna(key, destino, despues) {
  if (key === destino) return;
  const orden = ttConfig().orden.filter((k) => k !== key);
  orden.splice(orden.indexOf(destino) + (despues ? 1 : 0), 0, key);
  ttGuardarConfig({ orden });
}

function ttPanelColumnas() {
  const cuerpo = () => {
    const cfg = ttConfig();
    return `<div class="tt-lista tt-cols">${cfg.orden.map((k, i) => {
      const on = !cfg.ocultas.includes(k);
      const { label } = ttColumna(k);
      return `<div class="tt-col-fila">
        <button type="button" class="tt-op" data-ver="${k}" aria-pressed="${on}"><span class="ms-box ${on ? "on" : ""}">${icon("check", 12)}</span><span class="tt-op-texto">${escHtml(label)}</span></button>
        <button type="button" class="tt-ico" data-mover="-1" data-key="${k}" ${i === 0 ? "disabled" : ""} aria-label="Subir ${escHtml(label)}">${icon("chevronArriba", 14)}</button>
        <button type="button" class="tt-ico" data-mover="1" data-key="${k}" ${i === cfg.orden.length - 1 ? "disabled" : ""} aria-label="Bajar ${escHtml(label)}">${icon("chevronAbajo", 14)}</button>
      </div>`;
    }).join("")}</div>
    <div class="tt-panel-pie"><button type="button" class="ghost" data-restablecer>Restablecer</button></div>`;
  };
  const panel = ttPanel(els.ttColumnasBtn, { ancho: 290, etiqueta: "Columnas de la tabla", html: cuerpo() });
  panel.el.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const cfg = ttConfig();
    const sel = b.dataset.ver ? `[data-ver="${b.dataset.ver}"]` : b.dataset.key ? `[data-key="${b.dataset.key}"][data-mover="${b.dataset.mover}"]` : "[data-restablecer]";
    if (b.dataset.ver) {
      const k = b.dataset.ver;
      ttGuardarConfig({ ocultas: cfg.ocultas.includes(k) ? cfg.ocultas.filter((x) => x !== k) : [...cfg.ocultas, k] });
    } else if (b.dataset.mover) {
      const orden = [...cfg.orden];
      const i = orden.indexOf(b.dataset.key), j = i + Number(b.dataset.mover);
      [orden[i], orden[j]] = [orden[j], orden[i]];
      ttGuardarConfig({ orden });
    } else {
      ttGuardarConfig({ orden: TT_COLUMNAS.map((c) => c.key), ocultas: [] });
    }
    const scroll = panel.el.querySelector(".tt-lista").scrollTop;
    panel.el.innerHTML = cuerpo();
    panel.el.querySelector(".tt-lista").scrollTop = scroll;
    panel.el.querySelector(sel)?.focus({ preventScroll: true });
  });
  panel.el.querySelector(".tt-op").focus();
}

function ttPanelAgrupar() {
  const actual = ttConfig().grupo;
  const panel = ttPanel(els.ttAgruparBtn, {
    ancho: 200,
    etiqueta: "Agrupar filas",
    html: `<div class="tt-lista">${[["", "Sin agrupar"], ["estado", "Por estado"], ["responsable", "Por responsable"]].map(([g, texto]) =>
      `<button type="button" class="tt-op" data-grupo="${g}" aria-pressed="${actual === g}"><span class="tt-op-texto">${texto}</span>${actual === g ? icon("check", 14) : ""}</button>`).join("")}</div>`
  });
  panel.el.querySelectorAll("[data-grupo]").forEach((b) => b.addEventListener("click", () => {
    panel.cerrar(true, true);
    ttGuardarConfig({ grupo: b.dataset.grupo });
  }));
  panel.el.querySelector('[aria-pressed="true"]').focus();
}

// ---------------- Alta desde la ultima fila ----------------
async function ttCrearTema() {
  const nombre = els.ttNuevo.value.trim();
  if (!nombre || ttCreando || !puedeEditar()) return;
  ttCreando = true;
  els.ttNuevo.readOnly = true;
  let draft = null;
  const ok = await withBusy(async () => {
    // Sin vencimiento: se carga despues en la celda o con los hitos.
    draft = { ...nuevoTemaDraft(await nextTemaId()), nombre, fechaLimite: "", creadoPor: activeUserId() };
    await dataApi.createTema(draft);
    await dataApi.logActivity(draft.id, "Tema creado");
    els.ttNuevo.value = "";
    await reloadState();
  });
  els.ttNuevo.readOnly = false;
  ttCreando = false;
  if (!ok) return;
  const td = ttCelda(draft.id, "nombre");
  if (td) {
    td.scrollIntoView({ block: "nearest" });
    td.parentElement.classList.add("tt-nueva");
    showToast(`${draft.id} creado`);
  } else {
    showToast(`${draft.id} creado. No aparece en la tabla por los filtros que tenés puestos.`);
  }
  els.ttNuevo.focus({ preventScroll: true });
}

// ---------------- Exportar ----------------
// Lo que se ve: filtros, orden y columnas visibles.
async function ttExportar() {
  const temas = ttTemas();
  if (!temas.length) { showToast("No hay temas para exportar con estos filtros."); return; }
  const cols = [{ key: "id", label: "Código", ancho: 80 }, { key: "nombre", label: "Nombre del tema", ancho: 340 }, ...ttColumnasVisibles()];
  const valor = (t, key) => {
    switch (key) {
      case "etiquetas": return (t.etiquetas || []).map((e) => e.nombre).join(", ");
      case "prioridad": return t.prioridad || "Media";
      case "fechaInicio": case "fechaLimite": return t[key] ? new Date(`${t[key]}T00:00:00Z`) : "";
      case "dias": return ttDias(t) ?? "";
      case "avance": { const a = ttAvance(t); return a.total ? `${a.hechos} de ${a.total}` : ""; }
      case "documentos": return (t.documentos || []).length;
      case "comentario": { const c = ttUltimoComentario(t); return c ? `${fmtDateNice(c.fecha)} · ${c.autor || "sistema"}: ${c.texto}` : ""; }
      default: return t[key] || "";
    }
  };
  const ok = await withBusy(async () => {
    const wb = new ExcelJS.Workbook();
    wb.creator = "Seguimiento-Hitos";
    wb.created = new Date();
    const ws = wb.addWorksheet("Temas", { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
    ws.columns = cols.map((c) => ({ width: Math.round(c.ancho / 7) }));
    cols.forEach((c, i) => {
      const cell = ws.getRow(1).getCell(i + 1);
      cell.value = c.label;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: REPORTE_HEADER_FILL } };
      cell.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" }, name: "Arial" };
      cell.alignment = { vertical: "middle", wrapText: true };
    });
    temas.forEach((t, f) => cols.forEach((c, i) => {
      const cell = ws.getRow(f + 2).getCell(i + 1);
      cell.value = valor(t, c.key);
      cell.font = { size: 10, name: "Arial" };
      cell.alignment = { vertical: "top", wrapText: true };
      if (cell.value instanceof Date) cell.numFmt = "dd/mm/yyyy";
      if (c.key === "dias" && cell.value < 0 && !esTemaFinalizado(t)) cell.font = { size: 10, name: "Arial", bold: true, color: { argb: "FFDC2626" } };
    }));
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: temas.length + 1, column: cols.length } };
    download(`tabla_temas_${fmtDate(new Date())}.xlsx`, await wb.xlsx.writeBuffer(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });
  if (ok) showToast(`Se exportaron ${temas.length} tema${temas.length === 1 ? "" : "s"}.`);
}

// Se llama una vez desde bindEvents. Todo delegado: el contenido de la tabla
// se redibuja entero en cada render.
function bindTabla() {
  els.ttHead.addEventListener("click", (e) => {
    const th = e.target.closest(".tt-orden")?.closest("th");
    if (th) ttOrdenarPor(th.dataset.col);
  });

  let arrastrada = null;
  const lado = (th, e) => { const r = th.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
  const limpiar = () => els.ttHead.querySelectorAll("th").forEach((x) => x.classList.remove("tt-antes", "tt-despues", "tt-arrastra"));
  els.ttHead.addEventListener("dragstart", (e) => {
    const th = e.target.closest("th[draggable]");
    if (!th) return;
    arrastrada = th.dataset.col;
    th.classList.add("tt-arrastra");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", arrastrada);
  });
  els.ttHead.addEventListener("dragover", (e) => {
    const th = e.target.closest("th[draggable]");
    if (!arrastrada || !th) return;
    e.preventDefault();
    const despues = lado(th, e);
    els.ttHead.querySelectorAll("th").forEach((x) => {
      x.classList.toggle("tt-antes", x === th && !despues && th.dataset.col !== arrastrada);
      x.classList.toggle("tt-despues", x === th && despues && th.dataset.col !== arrastrada);
    });
  });
  els.ttHead.addEventListener("drop", (e) => {
    const th = e.target.closest("th[draggable]");
    if (!arrastrada || !th) return;
    e.preventDefault();
    ttMoverColumna(arrastrada, th.dataset.col, lado(th, e));
  });
  els.ttHead.addEventListener("dragend", () => { arrastrada = null; limpiar(); });

  els.ttBody.addEventListener("click", (e) => {
    const td = e.target.closest("td[data-col]");
    if (!td || e.target.closest(".tt-input")) return;
    if (td.classList.contains("tt-editando")) { ttEditor?.cerrar(true); return; }
    const { id } = td.parentElement.dataset;
    if (e.target.closest("[data-tt-abrir]")) { openTemaFormById(id); return; }
    if (e.target.closest("[data-tt-editar]")) { openTemaFormById(id, { mode: "edit" }); return; }
    ttAccionCelda(td);
  });
  els.ttBody.addEventListener("keydown", (e) => {
    if (!e.target.matches("td[data-col]")) return;
    if (e.key === "Enter" || e.key === "F2" || e.key === " ") { e.preventDefault(); ttAccionCelda(e.target); }
    else if (e.key.startsWith("Arrow") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); ttMoverFoco(e.target, e.key); }
  });
  els.ttBody.addEventListener("focusin", (e) => {
    if (!e.target.matches("td[data-col]")) return;
    els.ttBody.querySelectorAll('td[tabindex="0"]').forEach((td) => { td.tabIndex = -1; });
    e.target.tabIndex = 0;
  });

  els.ttNuevo.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); ttCrearTema(); }
    if (e.key === "Escape") els.ttNuevo.value = "";
  });
  els.ttAgruparBtn.addEventListener("click", () => (ttPanelCerrar ? ttPanelCerrar(true) : ttPanelAgrupar()));
  els.ttColumnasBtn.addEventListener("click", () => (ttPanelCerrar ? ttPanelCerrar(true) : ttPanelColumnas()));
  els.ttExportarBtn.addEventListener("click", ttExportar);
  $("btnNewTemaTabla").addEventListener("click", () => openTemaForm());
}

// =========================================================
// CALENDARIO
// =========================================================
let calViewMode = "mes"; // "mes" | "3dias" | "semana-laboral" | "semana-completa"

function calendarDaysWindow() {
  const base = new Date(calCursor);
  base.setHours(0, 0, 0, 0);
  if (calViewMode === "3dias") {
    const d = new Date(base);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    const days = [];
    while (days.length < 3) {
      if (d.getDay() !== 0 && d.getDay() !== 6) days.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    return days;
  }
  const dow = (base.getDay() + 6) % 7; // 0=lunes .. 6=domingo
  const monday = new Date(base);
  monday.setDate(base.getDate() - dow);
  const count = calViewMode === "semana-laboral" ? 5 : 7;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function calendarTitle(days) {
  if (calViewMode === "mes") return calCursor.toLocaleDateString("es", { month: "long", year: "numeric" });
  const first = days[0], last = days[days.length - 1];
  const shortMonth = (d) => d.toLocaleDateString("es", { month: "short" });
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  return sameMonth
    ? `${first.getDate()} - ${last.getDate()} ${shortMonth(last)} ${last.getFullYear()}`
    : `${first.getDate()} ${shortMonth(first)} - ${last.getDate()} ${shortMonth(last)} ${last.getFullYear()}`;
}

function calGoToday() {
  calCursor = new Date();
  if (calViewMode === "mes") calCursor.setDate(1);
  renderCalendar();
}

function calStep(dir) {
  if (calViewMode === "mes") { calCursor.setMonth(calCursor.getMonth() + dir); calCursor.setDate(1); }
  else if (calViewMode === "3dias") calCursor.setDate(calCursor.getDate() + dir * 3);
  else calCursor.setDate(calCursor.getDate() + dir * 7);
  renderCalendar();
}

function renderCalendar() {
  const today = fmtDate(new Date());
  const events = collectCalendarEvents();

  if (calViewMode === "mes") {
    const year = calCursor.getFullYear();
    const month = calCursor.getMonth();
    els.calTitle.textContent = calendarTitle();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekdays = ["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"];
    let html = weekdays.map((w) => `<div class="cal-weekday">${w}</div>`).join("");
    for (let i = 0; i < startWeekday; i++) html += dayCell(new Date(year, month, 1 - (startWeekday - i)), true, events, today, CAL_DAY_MAX_VISIBLE);
    for (let d = 1; d <= daysInMonth; d++) html += dayCell(new Date(year, month, d), false, events, today, CAL_DAY_MAX_VISIBLE);
    const fill = (7 - ((startWeekday + daysInMonth) % 7)) % 7;
    for (let i = 1; i <= fill; i++) html += dayCell(new Date(year, month + 1, i), true, events, today, CAL_DAY_MAX_VISIBLE);
    const weeks = (startWeekday + daysInMonth + fill) / 7;
    els.calGrid.style.gridTemplateColumns = "repeat(7, 1fr)";
    els.calGrid.style.gridTemplateRows = `auto repeat(${weeks}, 1fr)`;
    els.calGrid.innerHTML = html;
  } else {
    const days = calendarDaysWindow();
    els.calTitle.textContent = calendarTitle(days);
    const weekdayNames = ["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"];
    let html = days.map((d) => `<div class="cal-weekday">${weekdayNames[(d.getDay() + 6) % 7]}</div>`).join("");
    html += days.map((d) => dayCell(d, false, events, today, Infinity)).join("");
    els.calGrid.style.gridTemplateColumns = `repeat(${days.length}, 1fr)`;
    els.calGrid.style.gridTemplateRows = "auto 1fr";
    els.calGrid.innerHTML = html;
  }

  fitCalendarDayCells(events);
  bindCalGrid(events);
}

// El alto real de cada fila (1fr) depende de cuanto viewport le queda
// disponible al grid, que varia con la resolucion/zoom del usuario -- el
// mismo CAL_DAY_MAX_VISIBLE que entra comodo en una pantalla puede
// desbordar en otra mas chica. Antes ese desborde lo absorbia
// overflow-y:auto en .cal-day (ver comentario en styles.css), pero eso
// mostraba la barra de scroll nativa (con flechitas en Windows) en vez del
// link "+X mas" -- dos comportamientos distintos segun la pantalla del
// usuario. Esta pasada mide el desborde real despues de insertar el HTML y
// saca eventos del final hasta que entra, ajustando (o creando) el boton
// "+X mas" para que siempre refleje exactamente lo que quedo oculto.
function fitCalendarDayCells(events) {
  els.calGrid.querySelectorAll(".cal-day").forEach((day) => {
    const date = day.dataset.date;
    while (day.scrollHeight > day.clientHeight + 1) {
      const evs = day.querySelectorAll(".cal-event");
      const last = evs[evs.length - 1];
      if (!last) break;
      last.remove();
    }
    const totalDelDia = events.filter((e) => e.fecha === date).length;
    const visiblesAhora = day.querySelectorAll(".cal-event").length;
    const extra = totalDelDia - visiblesAhora;
    let moreBtn = day.querySelector(".cal-more");
    if (extra > 0) {
      if (!moreBtn) {
        moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "cal-more";
        moreBtn.dataset.calMore = date;
        day.appendChild(moreBtn);
      }
      moreBtn.textContent = `+${extra} más`;
    } else if (moreBtn) {
      moreBtn.remove();
    }
  });
}

function bindCalGrid(events) {
  els.calGrid.querySelectorAll("[data-tema]").forEach((n) =>
    n.addEventListener("click", () => openTemaFormById(n.dataset.tema))
  );
  let dragId = "";
  els.calGrid.querySelectorAll(".cal-event").forEach((ev) => ev.addEventListener("dragstart", () => { dragId = ev.dataset.tema; }));
  els.calGrid.querySelectorAll(".cal-day").forEach((day) => {
    day.addEventListener("dragover", (e) => e.preventDefault());
    day.addEventListener("drop", async () => {
      if (!dragId) return;
      const id = dragId; dragId = "";
      const nuevaFecha = day.dataset.date;
      if (fechaLimiteDesdeHitos(state.temas.find((t) => t.id === id))) {
        showToast("El vencimiento de este tema lo define su último hito");
        return;
      }
      await withBusy(async () => {
        await dataApi.setTemaFechaLimite(id, nuevaFecha);
        await dataApi.logActivity(id, "Fecha modificada por calendario");
        await reloadState();
      });
    });
  });
  els.calGrid.querySelectorAll("[data-cal-more]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openCalDayPopover(btn, btn.dataset.calMore, events);
    });
  });
}

// Popover "+X mas" de un dia del calendario (mes) — mismo patron que
// openKcardMenu/openBoardMenu: overlay + panel fijo, se desmontan al cerrar.
let activeCalDayPopover = null;

function closeCalDayPopover() {
  if (!activeCalDayPopover) return;
  const { overlay, panel, onKeydown } = activeCalDayPopover;
  overlay.remove();
  panel.remove();
  document.removeEventListener("keydown", onKeydown);
  activeCalDayPopover = null;
}

function openCalDayPopover(btn, date, events) {
  closeCalDayPopover();
  const dayEvents = events.filter((e) => e.fecha === date);
  const label = new Date(date + "T00:00:00").toLocaleDateString("es", { day: "numeric", month: "long" });

  const overlay = document.createElement("div");
  overlay.className = "cal-day-popover-overlay";
  const panel = document.createElement("div");
  panel.className = "cal-day-popover";
  panel.innerHTML = `
    <div class="cal-day-popover-head">${escHtml(label)}</div>
    <div class="cal-day-popover-list">${dayEvents.map((e) => calEventHtml(e, false)).join("")}</div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(panel);

  const btnRect = btn.getBoundingClientRect();
  const panelWidth = 240;
  const left = Math.min(btnRect.left, window.innerWidth - panelWidth - 12);
  panel.style.left = `${Math.max(12, left)}px`;

  // Se mide despues de insertar (respeta el max-height:320px real segun
  // cuantos eventos tenga el dia) para decidir si abre hacia abajo o, si no
  // entra en el espacio restante de la ventana, hacia arriba del boton.
  const panelHeight = panel.offsetHeight;
  const spaceBelow = window.innerHeight - btnRect.bottom;
  const openUpward = spaceBelow < panelHeight + 12 && btnRect.top - panelHeight - 12 > 0;
  panel.style.top = openUpward
    ? `${Math.max(12, btnRect.top - panelHeight - 4)}px`
    : `${Math.min(btnRect.bottom + 4, window.innerHeight - panelHeight - 12)}px`;

  const onKeydown = (e) => { if (e.key === "Escape") closeCalDayPopover(); };
  document.addEventListener("keydown", onKeydown);
  overlay.addEventListener("click", closeCalDayPopover);
  panel.querySelectorAll("[data-tema]").forEach((n) =>
    n.addEventListener("click", () => { closeCalDayPopover(); openTemaFormById(n.dataset.tema); })
  );

  activeCalDayPopover = { overlay, panel, onKeydown };
}

const CAL_DAY_MAX_VISIBLE = 3;

function calEventHtml(e, draggable) {
  return `<div class="cal-event ev-${(e.estado || "pendiente").toLowerCase().replace(/\s+/g,"-")}" ${draggable ? `draggable="true"` : ""} data-tema="${e.id}" title="${escHtml(e.nombre)}">${escHtml(e.nombre)}</div>`;
}

function dayCell(d, outside, events, todayStr, maxVisible) {
  const date = fmtDate(d);
  const dayEvents = events.filter((e) => e.fecha === date);
  const visible = dayEvents.slice(0, maxVisible);
  const extra = dayEvents.length - visible.length;
  return `
    <div class="cal-day ${outside ? "outside" : ""} ${date === todayStr ? "today" : ""}" data-date="${date}">
      <div class="day-num">${d.getDate()}</div>
      ${visible.map((e) => calEventHtml(e, true)).join("")}
      ${extra > 0 ? `<button type="button" class="cal-more" data-cal-more="${date}">+${extra} más</button>` : ""}
    </div>`;
}

function collectCalendarEvents() {
  const out = [];
  state.temas.filter(isTemaVisible).forEach((t) => {
    if (t.fechaLimite) out.push({ id: t.id, nombre: t.nombre, fecha: t.fechaLimite, estado: t.estado });
    hitosDe(t).forEach((h) => out.push({ id: t.id, nombre: `${t.id}: ${h.nombre}`, fecha: h.fechaLimite, estado: h.estado }));
  });
  return out;
}

// =========================================================
// EXPEDIENTES
// =========================================================
// Temas e hitos (visibles) que referencian un expediente, con su estado propio.
// Los numeros de expediente se tipean a mano y varian en formato (guiones
// dobles, espacios sueltos). Se normalizan para poder emparejar el mismo
// expediente aunque este escrito distinto en el tema/hito y en el catalogo.
function normalizeExpNumero(s) {
  return String(s || "").trim().replace(/\s+/g, "").replace(/-+/g, "-").toUpperCase();
}

// Agrupa, por numero de expediente normalizado, los temas/hitos (visibles)
// que lo referencian directamente.
function collectExpedienteRefs() {
  const map = new Map();
  state.temas.filter(isTemaVisible).forEach((t) => {
    if (t.expediente) {
      const key = normalizeExpNumero(t.expediente);
      if (!map.has(key)) map.set(key, { display: t.expediente, refs: [] });
      map.get(key).refs.push({ type: "tema", tema: t, estado: t.estado });
    }
    hitosDe(t).forEach((h) => {
      if (h.expediente) {
        const key = normalizeExpNumero(h.expediente);
        if (!map.has(key)) map.set(key, { display: h.expediente, refs: [] });
        map.get(key).refs.push({ type: "hito", tema: t, hito: h, estado: h.estado });
      }
    });
  });
  return map;
}

// Formato que arma el formulario de expedientes (ver wireGdeWidget):
// TIPO-AÑO-NÚMERO--ECOSISTEMA-REPARTICIÓN#MINISTERIO. GDE lo muestra con
// "- -" (guion, espacio, guion) entre el numero y el ecosistema: vale igual.
const EXP_FORMATO = /^[A-Z]{2,4}-\d{4}-\d{4,10}(?:--|- -)[A-Z]{2,5}-[A-Z0-9]+(?:-[A-Z0-9]+)*#[A-Z0-9]+$/;
const EXP_PARTES = /^([A-Z]{2,4})[ -]*(\d{4})[ -]*(\d{4,10})(?:[ -]+([A-Z]{2,5}))?(?:[ -]+([A-Z0-9]+(?:-[A-Z0-9]+)*))?(?: *# *([A-Z0-9]+))?$/;

// null si el numero esta bien escrito; si no, que le falta y como quedaria.
function revisarNumeroExp(numero) {
  const n = String(numero || "").trim();
  if (EXP_FORMATO.test(n)) return null;
  const m = n.toUpperCase().replace(/\s+/g, " ").match(EXP_PARTES);
  if (!m) return { problema: "no se reconoce", sugerido: "" };
  const [, tipo, anio, num, a, b, min] = m;
  const base = `${tipo}-${anio}-${num}--`;
  if (!a) return { problema: "incompleto", sugerido: `${base}APN-…#…` };
  const esEco = GDE_ECOSISTEMAS.includes(a);
  const eco = esEco ? a : "APN";
  const rep = esEco ? b : [a, b].filter(Boolean).join("-");
  if (!rep) return { problema: "falta la repartición", sugerido: `${base}${eco}-…#${min || "…"}` };
  if (!min) return { problema: "falta el ministerio", sugerido: `${base}${eco}-${rep}#…` };
  const sugerido = `${base}${eco}-${rep}#${min}`;
  if (!esEco) return { problema: "falta el ecosistema", sugerido };
  return { problema: EXP_FORMATO.test(n.toUpperCase()) ? "en minúsculas" : "separadores distintos", sugerido };
}

// Un renglon por expediente citado en un tema o hito (visibles), con lo
// necesario para ordenarlos por antiguedad. Resuelto = Cerrado en el
// catalogo, o con todos los temas/hitos que lo citan ya cerrados. Un texto
// sin ningun digito ("N/A", "-") no es un numero de expediente.
function expedienteItems() {
  const hoy = fmtDate(new Date());
  const catalogByKey = new Map(state.expedientes.map((e) => [normalizeExpNumero(e.numero), e]));
  const cerrada = (r) => esTemaFinalizado(r.tema) || (r.type === "hito" && r.hito.estado === "Cerrado");
  return [...collectExpedienteRefs().entries()]
    .filter(([key]) => /\d/.test(key))
    .map(([key, { display, refs }]) => {
      const cat = catalogByKey.get(key) || null;
      const abiertas = refs.filter((r) => !cerrada(r));
      const ref = abiertas[0] || refs[0];
      const hito = ref.type === "hito" ? ref.hito : null;
      const inicios = refs.map((r) => (r.type === "hito" ? r.hito.fechaInicio : r.tema.fechaInicio)).filter(Boolean).sort();
      const fechaInicio = (cat && cat.fechaInicio) || inicios[0] || "";
      const movs = [cat && cat.ultimaActualizacion, ...refs.map((r) => r.tema.ultimaActualizacion)].filter(Boolean).sort();
      const numero = cat ? cat.numero : display;
      return {
        key, numero, cat, refs, tema: ref.tema, hito,
        cerradoEnTemas: !abiertas.length,
        resuelto: !abiertas.length || Boolean(cat && cat.estado === "Cerrado"),
        responsable: (cat && cat.responsable) || (hito ? hito.responsable : ref.tema.responsable) || "",
        fechaInicio,
        fechaLimite: (cat && cat.fechaLimite) || (hito ? hito.fechaLimite : ref.tema.fechaLimite) || "",
        dias: fechaInicio ? Math.max(0, daysBetween(fechaInicio, hoy)) : null,
        ultimo: movs.length ? movs[movs.length - 1] : "",
        revisar: revisarNumeroExp(numero)
      };
    });
}

// Busqueda y vista elegidas en la pestaña (no se guardan).
const expUi = { vista: "abiertos", q: "" };

function renderExpedientes() {
  const hoy = fmtDate(new Date());
  const todos = expedienteItems();
  const abiertos = todos.filter((e) => !e.resuelto);
  const conDias = abiertos.filter((e) => e.dias !== null);
  const viejo = conDias.slice().sort((a, b) => b.dias - a.dias)[0];
  const aRevisar = abiertos.filter((e) => e.revisar).length;
  const enDias = (n) => `${n}<small>${n === 1 ? "día" : "días"}</small>`;
  const kpi = (rotulo, valor, detalle, tono = "") =>
    `<article class="dg-card dg-kpi"><span class="dg-lbl">${rotulo}</span><span class="dg-kpi-v"${tono ? ` style="color:var(--dg-${tono}-t)"` : ""}>${valor}</span><span class="dg-kpi-s" title="${detalle}">${detalle}</span></article>`;
  $("expKpis").innerHTML = [
    kpi("Sin resolver", abiertos.length, abiertos.length === 1 ? "expediente abierto" : "expedientes abiertos"),
    kpi("El más antiguo", viejo ? enDias(viejo.dias) : "—", viejo ? escHtml(viejo.tema.nombre) : "Ninguno sin resolver", viejo ? "crit" : ""),
    kpi("Promedio sin resolver", conDias.length ? enDias(Math.round(sum(conDias.map((e) => e.dias)) / conDias.length)) : "—", "desde la fecha de inicio"),
    kpi("Números a revisar", aRevisar, "no siguen el formato de GDE", aRevisar ? "warn" : "")
  ].join("");

  const vistas = [["abiertos", "Sin resolver", abiertos.length], ["resueltos", "Resueltos", todos.length - abiertos.length], ["todos", "Todos", todos.length]];
  if (!vistas.some(([k]) => k === expUi.vista)) expUi.vista = "abiertos";
  $("expVistas").innerHTML = vistas.map(([k, l, n]) =>
    `<button type="button" class="ax-seg${k === expUi.vista ? " activo" : ""}" data-exp-vista="${k}" aria-pressed="${k === expUi.vista}">${l} (${n})</button>`).join("");
  $("expVistas").querySelectorAll("[data-exp-vista]").forEach((b) =>
    b.addEventListener("click", () => { expUi.vista = b.dataset.expVista; renderExpedientes(); }));

  const buscar = $("expBuscar");
  if (!buscar.dataset.listo) {
    buscar.dataset.listo = "1";
    buscar.addEventListener("input", () => { expUi.q = buscar.value; renderExpedientes(); });
  }

  // Por numero alcanza con una parte (3 digitos o mas) y no importan
  // guiones, espacios ni mayusculas; el texto busca tambien tema, hito y
  // responsable.
  const q = msNorm(expUi.q.trim());
  const qDig = expUi.q.replace(/\D/g, "");
  const coincide = (e) => !q
    || (qDig.length >= 3 && e.numero.replace(/\D/g, "").includes(qDig))
    || msNorm([e.numero, e.tema.nombre, e.hito ? e.hito.nombre : "", e.responsable].join(" ")).includes(q);
  const lista = todos
    .filter((e) => expUi.vista === "todos" || (expUi.vista === "resueltos") === e.resuelto)
    .filter(coincide)
    .sort((a, b) => (a.resuelto - b.resuelto) || ((b.dias ?? -1) - (a.dias ?? -1)) || a.numero.localeCompare(b.numero, "es"));

  const max = Math.max(1, ...conDias.map((e) => e.dias));
  const editar = puedeEditar();
  const vacio = expUi.q.trim() ? "Ningún expediente coincide con la búsqueda."
    : expUi.vista === "resueltos" ? "Todavía no hay expedientes resueltos."
    : expUi.vista === "abiertos" && todos.length ? "No hay expedientes sin resolver."
    : "Todavía no hay expedientes cargados en temas o hitos.";
  els.tableExpedientes.innerHTML = lista.map((e, i) => {
    const tono = e.resuelto || e.dias === null ? "none" : e.dias > 90 ? "crit" : e.dias > 30 ? "warn" : "info";
    const revisar = e.revisar ? `
        <div class="ax-revisar">
          <span class="dg-pill dg-warn">Revisar número · ${escHtml(e.revisar.problema)}</span>
          <span class="ax-sugerido">${e.revisar.sugerido ? `Sugerido: <code>${escHtml(e.revisar.sugerido)}</code>` : "Volvé a cargarlo con el formato de GDE."}</span>
        </div>` : "";
    const dias = e.resuelto
      ? `<span class="dg-pill dg-ok">Resuelto</span><span class="ax-sub">${e.cerradoEnTemas ? "Tema o hito cerrado" : "Marcado como resuelto"}</span>`
      : e.dias === null
        ? `<span class="ax-sub">Sin fecha de inicio</span>`
        : e.fechaInicio > hoy
        ? `<span class="ax-sub">Empieza el ${fmtDateNice(e.fechaInicio)}</span>`
        : `<div class="ax-dias"><b style="color:var(--dg-${tono}-t)">${e.dias}</b><span>${e.dias === 1 ? "día" : "días"} · desde ${fmtDateNice(e.fechaInicio)}</span></div>
           <span class="dg-pista"><i style="width:${((e.dias / max) * 100).toFixed(1)}%;background:var(--dg-${tono})"></i></span>`;
    const otros = e.refs.length - 1;
    const acciones = !editar ? "" : [
      e.resuelto ? "" : `<button type="button" class="dg-btn dg-btn-chico" data-exp-resolver="${escHtml(e.key)}">Marcar resuelto</button>`,
      e.resuelto && !e.cerradoEnTemas && e.cat ? `<button type="button" class="dg-btn dg-btn-chico" data-exp-reabrir="${escHtml(e.key)}">Reabrir</button>` : "",
      e.cat ? `<button type="button" class="dg-enlace dg-azul ax-editar" data-exp-edit="${escHtml(e.cat.numero)}">Editar</button>` : ""
    ].join("");
    return `
    <tr data-exp-key="${escHtml(e.key)}" class="ax-fila-click${e.resuelto ? " ax-resuelto" : ""}" title="Clic para abrir el ${e.hito ? "hito" : "tema"}">
      <td class="ax-pos">${i + 1}</td>
      <td class="ax-num">
        <span class="exp-numero-cell"><span class="dg-mono">${escHtml(e.numero)}</span>${e.cat && e.cat.gde ? `<a href="#" class="gde-badge" data-gde-open="${escHtml(e.numero)}">GDE</a>` : ""}</span>${revisar}
      </td>
      <td>
        <button type="button" class="dg-enlace ax-tema" data-open-tema="${escHtml(e.tema.id)}">${escHtml(e.tema.nombre)}</button>
        <span class="ax-sub">${e.hito ? `Hito: ${escHtml(e.hito.nombre)}` : "Sin hito"}${otros > 0 ? ` · y ${otros} ${otros === 1 ? "vínculo" : "vínculos"} más` : ""}</span>
      </td>
      <td>${respDisplay(e.responsable)}</td>
      <td class="ax-col-dias">${dias}</td>
      <td class="dg-mono ax-ult"><span class="ax-rot-movil">Último movimiento: </span>${fmtDateNice(e.ultimo)}</td>
      <td class="ax-acc">${acciones}</td>
    </tr>`;
  }).join("") || `<tr><td colspan="7" class="dg-vacio">${vacio}</td></tr>`;

  const porKey = new Map(todos.map((e) => [e.key, e]));
  const tb = els.tableExpedientes;
  tb.querySelectorAll("[data-gde-open]").forEach((a) => {
    a.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openGDE(a.dataset.gdeOpen); });
  });
  tb.querySelectorAll("[data-open-tema]").forEach((b) => {
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const tema = state.temas.find((t) => t.id === b.dataset.openTema);
      if (tema) openTemaForm(tema, undefined, { mode: "edit" });
    });
  });
  tb.querySelectorAll("[data-exp-key]").forEach((tr) => {
    tr.addEventListener("click", (ev) => {
      if (ev.target.closest("button, a")) return;
      const e = porKey.get(tr.dataset.expKey);
      if (!e) return;
      if (e.hito) openHitoForm(e.tema, e.hito);
      else openTemaForm(e.tema, undefined, { mode: "edit" });
    });
  });
  tb.querySelectorAll("[data-exp-edit]").forEach((b) => {
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const ex = state.expedientes.find((x) => x.numero === b.dataset.expEdit);
      if (ex) openExpedienteForm(ex);
    });
  });
  tb.querySelectorAll("[data-exp-resolver], [data-exp-reabrir]").forEach((b) => {
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const e = porKey.get(b.dataset.expResolver || b.dataset.expReabrir);
      if (e) expCambiarResuelto(e, Boolean(b.dataset.expResolver), b);
    });
  });
}

// "Marcar resuelto" pasa el expediente a Cerrado en el catalogo, sin borrar
// nada ("Reabrir" lo vuelve a Activo). Si el numero solo estaba escrito en
// el tema o el hito, lo suma al catalogo ya cerrado.
async function expCambiarResuelto(e, resolver, boton) {
  if (!puedeEditar()) return;
  if (boton) boton.disabled = true;
  const hoy = fmtDate(new Date());
  const ok = await withBusy(async () => {
    if (e.cat) {
      await dataApi.updateExpediente(e.cat.numero, { ...e.cat, estado: resolver ? "Cerrado" : "Activo", ultimaActualizacion: hoy });
    } else {
      try {
        await dataApi.createExpediente({
          numero: e.numero, temaAsociado: e.tema.nombre, responsable: e.responsable,
          fechaInicio: e.fechaInicio, fechaLimite: e.fechaLimite, ultimaActualizacion: hoy, estado: "Cerrado"
        });
      } catch (err) {
        if (err && err.code === "23505") throw new Error("ese número de expediente ya está cargado en otra pizarra");
        throw err;
      }
    }
    await reloadState();
  });
  if (ok) showToast(resolver ? "Expediente marcado como resuelto" : "Expediente reabierto");
  else if (boton) boton.disabled = false;
}

// =========================================================
// ALERTAS
// =========================================================
// Arriba, un mapa de calor por etiqueta (ultimas 8 semanas) para ver cual
// esta ganando peso; abajo, los temas que piden accion con los criterios de
// siempre: vencidos (tema u hito), por vencer en 15 dias y sin movimiento
// hace mas de 14.
const AL_METRICAS = {
  mov: { label: "Movimientos", uno: "movimiento", varios: "movimientos", desc: "Movimientos por semana: altas, cambios de estado, hitos y comentarios registrados en el historial de cada tema." },
  nue: { label: "Temas nuevos", uno: "tema nuevo", varios: "temas nuevos", desc: "Temas que empezaron cada semana, según su fecha de inicio." },
  ven: { label: "Vencidos", uno: "tema vencido", varios: "temas vencidos", desc: "Temas vencidos y sin cerrar al final de cada semana." }
};
const AL_SENALES = {
  alza: { label: "En alza", clase: "ax-alza" },
  venc: { label: "Más vencidos", clase: "dg-crit" },
  quieto: { label: "Sin movimiento", clase: "dg-none" }
};
const AL_MOTIVOS = [["todos", "Todos"], ["venc", "Vencidos"], ["prox", "Por vencer"], ["quieto", "Sin movimiento"]];
const alUi = { metrica: "mov", motivo: "todos", etiqueta: "" };

// Dia (local) de una entrada del historial.
function alFechaMov(h) {
  if (h.createdAt) {
    const d = new Date(h.createdAt);
    if (!isNaN(d)) return fmtDate(d);
  }
  return h.at || "";
}

// Vencido al cierre del dia `corte`: vencia antes, ya habia empezado y
// todavia no estaba cerrado.
function alVencidoAl(t, corte) {
  if (!t.fechaLimite || t.fechaLimite >= corte) return false;
  if (t.fechaInicio && t.fechaInicio > corte) return false;
  if (esTemaFinalizado(t)) return Boolean(t.fechaCierre) && t.fechaCierre > corte;
  return true;
}

// Color del punto de una etiqueta: el tono del modo claro de su color de la
// paleta (ver resolveTagColor), que se distingue tambien sobre fondo oscuro.
function alColorPunto(color) {
  if (!color) return "";
  const entry = TAG_COLORS.find((c) => c.name === (LEGACY_TAG_COLOR_MAP[color] || color));
  if (entry) return entry.light.bg;
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : "";
}

function alColoresEtiquetas() {
  return new Map(getEtiquetasRegistro().map((e) => [e.nombre.toLowerCase(), alColorPunto(e.color)]));
}

// Semanas de lunes a domingo para el mapa (la ultima es la actual, hasta
// hoy) y, por etiqueta, las tres series. La tendencia y las señales no usan
// las semanas sino ventanas fijas de 28 dias hasta hoy, para que la semana
// recien empezada no haga parecer que todo baja. Un tema con dos etiquetas
// cuenta en las dos.
function alDatosEtiquetas(temas, hoy) {
  const lunes = sumarDias(hoy, -((new Date(`${hoy}T00:00:00`).getDay() + 6) % 7));
  const semanas = Array.from({ length: 8 }, (_, i) => {
    const desde = sumarDias(lunes, 7 * (i - 7)), hasta = sumarDias(desde, 6);
    return { desde, hasta, corte: hasta < hoy ? hasta : hoy, nombre: fmtDateFeed(desde) };
  });
  const hace14 = sumarDias(hoy, -14), hace28 = sumarDias(hoy, -28), hace56 = sumarDias(hoy, -56);
  const desde = semanas[0].desde < hace56 ? semanas[0].desde : hace56;
  const colores = alColoresEtiquetas();
  const porEtiqueta = new Map();
  temas.forEach((t) => {
    const movs = (t.historial || []).map(alFechaMov).filter((f) => f && f >= desde && f <= hoy);
    const inicio = t.fechaInicio || "";
    const vistas = new Set();
    (t.etiquetas || []).forEach((et) => {
      const nombre = et && et.nombre;
      if (!nombre || vistas.has(nombre.toLowerCase())) return;
      const k = nombre.toLowerCase();
      vistas.add(k);
      if (!porEtiqueta.has(k)) {
        porEtiqueta.set(k, {
          nombre, color: colores.get(k) || alColorPunto(et.color),
          mov: Array(8).fill(0), nue: Array(8).fill(0), ven: Array(8).fill(0),
          abiertos: 0, mov14: 0, m28: 0, m28p: 0, n28: 0, n28p: 0, vHoy: 0, v28: 0
        });
      }
      const e = porEtiqueta.get(k);
      semanas.forEach((s, i) => {
        e.mov[i] += movs.filter((f) => f >= s.desde && f <= s.corte).length;
        if (inicio >= s.desde && inicio <= s.corte) e.nue[i]++;
        if (alVencidoAl(t, s.corte)) e.ven[i]++;
      });
      if (!esTemaFinalizado(t)) e.abiertos++;
      e.mov14 += movs.filter((f) => f > hace14).length;
      e.m28 += movs.filter((f) => f > hace28).length;
      e.m28p += movs.filter((f) => f > hace56 && f <= hace28).length;
      if (inicio > hace28 && inicio <= hoy) e.n28++;
      else if (inicio > hace56 && inicio <= hace28) e.n28p++;
      if (alVencidoAl(t, hoy)) e.vHoy++;
      if (alVencidoAl(t, hace28)) e.v28++;
    });
  });
  const filas = [...porEtiqueta.values()].map((e) => {
    const senales = [];
    if (e.m28 >= 8 && e.m28 >= e.m28p * 1.5 && e.m28 > e.m28p) senales.push("alza");
    if (e.vHoy >= e.v28 + 2) senales.push("venc");
    if (e.abiertos && !e.mov14) senales.push("quieto");
    return { ...e, senales };
  }).sort((a, b) => b.m28 - a.m28 || a.nombre.localeCompare(b.nombre, "es"));
  return { semanas, filas };
}

// Ultimas 4 semanas (28 dias hasta hoy) contra las 4 anteriores; los
// vencidos, hoy contra hace 4 semanas.
function alTendencia(f, met) {
  const [ahora, antes] = met === "mov" ? [f.m28, f.m28p] : met === "nue" ? [f.n28, f.n28p] : [f.vHoy, f.v28];
  const detalle = met === "ven" ? `Hoy: ${ahora}. Hace 4 semanas: ${antes}.` : `Últimas 4 semanas: ${ahora}. Las 4 anteriores: ${antes}.`;
  if (!antes && !ahora) return { texto: "—", sube: null, detalle };
  if (ahora === antes) return { texto: "= igual", sube: null, detalle };
  if (met === "ven") return { texto: ahora > antes ? `▲ ${ahora - antes} más` : `▼ ${antes - ahora} menos`, sube: ahora > antes, detalle };
  if (!antes) return { texto: "▲ nuevo", sube: true, detalle };
  const pct = Math.round(((ahora - antes) / antes) * 100);
  return { texto: `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)}\u00a0%`, sube: pct > 0, detalle };
}

function alTemasAccion(temas, hoy) {
  const out = [];
  const enDias = (n) => dashCant(n, "día", "días");
  temas.forEach((t) => {
    if (esTemaFinalizado(t)) return;
    if (t.fechaLimite) {
      const d = daysUntil(t.fechaLimite);
      if (d < 0) out.push({ tema: t, tipo: "venc", clase: "dg-crit", motivo: `Vencido hace ${enDias(-d)}`, fecha: t.fechaLimite });
      else if (d <= 15) out.push({ tema: t, tipo: "prox", clase: d === 0 ? "dg-crit" : d <= 7 ? "dg-warn" : "dg-info", motivo: d === 0 ? "Vence hoy" : `Vence en ${enDias(d)}`, fecha: t.fechaLimite });
    }
    // Una fila por tema con el hito vencido mas antiguo, como antes.
    const vencidos = hitosDe(t).filter((h) => h.estado !== "Cerrado" && daysUntil(h.fechaLimite) < 0)
      .sort((a, b) => (a.fechaLimite || "").localeCompare(b.fechaLimite || ""));
    if (vencidos.length) {
      const h = vencidos[0];
      out.push({
        tema: t, hito: h, tipo: "venc", clase: "dg-crit", fecha: h.fechaLimite,
        motivo: `Hito vencido hace ${enDias(-daysUntil(h.fechaLimite))}${vencidos.length > 1 ? ` (y ${vencidos.length - 1} más)` : ""}`
      });
    }
    const quieto = daysBetween(t.ultimaActualizacion, hoy);
    if (t.ultimaActualizacion && quieto > 14) {
      out.push({ tema: t, tipo: "quieto", clase: "dg-none", motivo: `Sin movimiento hace ${enDias(quieto)}`, fecha: t.ultimaActualizacion });
    }
  });
  const orden = { venc: 0, prox: 1, quieto: 2 };
  return out.sort((a, b) => orden[a.tipo] - orden[b.tipo] || (a.fecha || "").localeCompare(b.fecha || ""));
}

function alEtiquetasHtml(t, colores) {
  const etq = (t.etiquetas || []).filter((e) => e && e.nombre);
  if (!etq.length) return `<span class="ax-sub">—</span>`;
  return etq.slice(0, 2).map((e) =>
    `<span class="ax-etq-chip"><span class="dg-muestra" style="background:${escHtml(colores.get(e.nombre.toLowerCase()) || alColorPunto(e.color) || "var(--dg-none)")}"></span>${escHtml(e.nombre)}</span>`
  ).join("") + (etq.length > 2 ? `<span class="ax-etq-chip ax-mas">+${etq.length - 2}</span>` : "");
}

function renderAlertas() {
  const hoy = fmtDate(new Date());
  const temas = getFilteredTemas();
  const colores = alColoresEtiquetas();
  const { semanas, filas } = alDatosEtiquetas(temas, hoy);
  const met = AL_METRICAS[alUi.metrica] ? alUi.metrica : "mov";
  const def = AL_METRICAS[met];

  $("alMetricas").innerHTML = Object.entries(AL_METRICAS).map(([k, m]) =>
    `<button type="button" class="ax-seg${k === met ? " activo" : ""}" data-al-metrica="${k}" aria-pressed="${k === met}">${m.label}</button>`).join("");
  $("alDesc").textContent = def.desc;

  const max = Math.max(1, ...filas.flatMap((f) => f[met]));
  $("alCalorHead").innerHTML = `<tr><th scope="col" class="ax-etq">Etiqueta</th>${semanas.map((s, i) =>
    `<th scope="col" class="ax-sem" title="Semana del ${fmtDateNice(s.desde)} al ${fmtDateNice(s.hasta)}">${escHtml(s.nombre)}${i === 7 ? "<small>en curso</small>" : ""}</th>`).join("")
  }<th scope="col" class="dg-r">Tendencia</th><th scope="col">Señal</th></tr>`;
  $("alCalor").innerHTML = filas.map((f) => {
    const tend = alTendencia(f, met);
    const tendColor = tend.sube ? (met === "ven" ? "var(--dg-crit-t)" : "var(--dg-info-t)") : "var(--dg-fg2)";
    return `<tr>
      <th scope="row" class="ax-etq"><button type="button" class="dg-enlace" data-al-etiqueta="${escHtml(f.nombre)}" title="Ver los temas de ${escHtml(f.nombre)} que piden acción"><span class="dg-muestra" style="background:${escHtml(f.color || "var(--dg-none)")}"></span>${escHtml(f.nombre)}</button></th>
      ${f[met].map((v, i) => {
        const nivel = v ? Math.max(1, Math.ceil((v / max) * 4)) : 0;
        return `<td class="ax-celda"><span class="ax-n${nivel}" title="${escHtml(`${f.nombre}, semana del ${semanas[i].nombre}: ${dashCant(v, def.uno, def.varios)}`)}">${v || "·"}</span></td>`;
      }).join("")}
      <td class="dg-r ax-tend" style="color:${tendColor}" title="${tend.detalle}">${tend.texto}</td>
      <td class="ax-senal">${f.senales.map((s) => `<span class="dg-pill ${AL_SENALES[s].clase}">${AL_SENALES[s].label}</span>`).join(" ") || `<span class="ax-sub">—</span>`}</td>
    </tr>`;
  }).join("") || `<tr><td colspan="11" class="dg-vacio">Todavía no hay temas con etiquetas.</td></tr>`;

  // Tarjetas: primero las etiquetas en alza, despues las que suman vencidos
  // y al final las quietas.
  const orden = { alza: 0, venc: 1, quieto: 2 };
  const tarjetas = filas.flatMap((f) => f.senales.map((s) => ({ f, s })))
    .sort((a, b) => orden[a.s] - orden[b.s] || (a.s === "venc" ? b.f.vHoy - a.f.vHoy : b.f.m28 - a.f.m28));
  $("alSenales").innerHTML = tarjetas.slice(0, 8).map(({ f, s }) => {
    const texto = s === "alza"
      ? `${dashCant(f.m28, "movimiento", "movimientos")} en las últimas 4 semanas, contra ${f.m28p} en las 4 anteriores.${f.n28 ? ` Empezaron ${dashCant(f.n28, "tema nuevo", "temas nuevos")}.` : ""}`
      : s === "venc"
        ? `${dashCant(f.vHoy, "tema vencido", "temas vencidos")} hoy; hace 4 semanas había ${f.v28}.`
        : `Ningún movimiento en los últimos 14 días, con ${dashCant(f.abiertos, "tema abierto", "temas abiertos")}${f.vHoy ? ` y ${dashCant(f.vHoy, "vencido", "vencidos")}` : ""}.`;
    return `<article class="dg-card ax-senal-card">
      <span class="dg-pill ${AL_SENALES[s].clase}">${AL_SENALES[s].label}</span>
      <h3>${escHtml(f.nombre)}</h3>
      <p>${texto}</p>
      <button type="button" class="dg-enlace dg-azul ax-ver" data-al-etiqueta="${escHtml(f.nombre)}">Ver temas de ${escHtml(f.nombre)}</button>
    </article>`;
  }).join("") || `<article class="dg-card ax-senal-card ax-sin-senales"><p class="dg-vacio">Ninguna etiqueta cambió de ritmo en las últimas semanas: no hay señales.</p></article>`;

  const acciones = alTemasAccion(temas.filter((t) => !t.esArchivado), hoy);
  const etq = alUi.etiqueta;
  const deEtq = etq ? acciones.filter((a) => (a.tema.etiquetas || []).some((e) => e && e.nombre && e.nombre.toLowerCase() === etq.toLowerCase())) : acciones;
  const motivo = AL_MOTIVOS.some(([k]) => k === alUi.motivo) ? alUi.motivo : "todos";
  const contar = (k) => deEtq.filter((a) => k === "todos" || a.tipo === k).length;
  $("alMotivos").innerHTML = (etq ? `<button type="button" class="ax-chip ax-chip-etq" data-al-quitar-etq title="Quitar el filtro de etiqueta">Etiqueta: ${escHtml(etq)} <span aria-hidden="true">✕</span></button>` : "")
    + AL_MOTIVOS.map(([k, l]) => `<button type="button" class="ax-chip${k === motivo ? " activo" : ""}" data-al-motivo="${k}" aria-pressed="${k === motivo}">${l} (${contar(k)})</button>`).join("");
  const lista = deEtq.filter((a) => motivo === "todos" || a.tipo === motivo);
  els.tableAlertas.innerHTML = lista.map((a) => `
    <tr class="ax-fila-click" data-tema="${escHtml(a.tema.id)}" title="Clic para abrir y editar el tema">
      <td><span class="ax-tema-n">${escHtml(a.tema.nombre)}</span>${a.hito ? `<span class="ax-sub">Hito: ${escHtml(a.hito.nombre)}</span>` : ""}</td>
      <td>${alEtiquetasHtml(a.tema, colores)}</td>
      <td>${respDisplay(a.tema.responsable)}</td>
      <td><span class="dg-pill ${a.clase}">${escHtml(a.motivo)}</span></td>
      <td class="dg-r dg-mono">${fmtDateNice(a.fecha)}</td>
    </tr>`).join("") || `<tr><td colspan="5" class="dg-vacio">No hay temas que pidan acción${etq || motivo !== "todos" ? " con este filtro" : ""}.</td></tr>`;

  $("alMetricas").querySelectorAll("[data-al-metrica]").forEach((b) =>
    b.addEventListener("click", () => { alUi.metrica = b.dataset.alMetrica; renderAlertas(); }));
  document.querySelectorAll("#view-alertas [data-al-etiqueta]").forEach((b) =>
    b.addEventListener("click", () => {
      alUi.etiqueta = b.dataset.alEtiqueta;
      alUi.motivo = "todos";
      renderAlertas();
      const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      $("alAcciones").scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
    }));
  $("alMotivos").querySelectorAll("[data-al-motivo]").forEach((b) =>
    b.addEventListener("click", () => { alUi.motivo = b.dataset.alMotivo; renderAlertas(); }));
  const quitar = $("alMotivos").querySelector("[data-al-quitar-etq]");
  if (quitar) quitar.addEventListener("click", () => { alUi.etiqueta = ""; renderAlertas(); });
  els.tableAlertas.querySelectorAll("[data-tema]").forEach((row) =>
    row.addEventListener("click", () => openTemaFormById(row.dataset.tema)));
}

// =========================================================
// REPORTES
// =========================================================
function renderReportes() {
  renderReportFiltersToggle();
  const temas = getReportTemas(state.reportFilters);
  const allHitos = temas.flatMap(hitosDe);
  const hitosVencidos = allHitos.filter((h) => h.estado !== "Cerrado" && daysUntil(h.fechaLimite) < 0);

  const items = [
    ["Temas por estado",       objToText(countBy(temas, "estado"))],
    ["Temas por responsable",  objToText(countBy(temas, "responsable"))],
    ["Tiempo prom. resolucion", `${avgResolutionDays(temas)} dias`],
    ["Temas vencidos",         temas.filter((t) => !esTemaFinalizado(t) && daysUntil(t.fechaLimite) < 0).length],
    ["Hitos vencidos",         hitosVencidos.length],
    ["Expedientes activos",    state.expedientes.filter((x) => x.estado === "Activo").length]
  ];

  const hitosVencidosDetail = hitosVencidos.length
    ? `<ul style="font-size:12px;margin:4px 0 0;padding-left:14px">${hitosVencidos.slice(0, 5).map((h) => `<li>${escHtml(h.nombre)} — ${fmtDateNice(h.fechaLimite)}</li>`).join("")}${hitosVencidos.length > 5 ? `<li>... y ${hitosVencidos.length - 5} mas</li>` : ""}</ul>` : "";

  els.reportCards.innerHTML = items.map((r, i) => `
    <article class="card">
      <h3 style="font-size:14px;margin-bottom:6px">${r[0]}</h3>
      <p>${r[1]}</p>
      ${i === 5 ? hitosVencidosDetail : ""}
    </article>`).join("");
}

// =========================================================
// REPORTES — panel "Personalizar" (filtros propios, separados de los
// filtros globales de arriba)
// =========================================================
const REPORT_ESTADO_DISPLAY = { "En revision": "En revisión" };

function reportFiltersCount(f) {
  let n = 0;
  if (f.dateFrom || f.dateTo) n++;
  if (f.estados.length) n++;
  if (f.prioridades.length) n++;
  if (f.responsables.length) n++;
  if (f.dependencias.length) n++;
  if (f.etiquetas.length) n++;
  if (f.expediente) n++;
  if (f.soloVencidos) n++;
  if (f.incluirPrivados) n++;
  if (f.soloConExpediente) n++;
  return n;
}

function renderReportFiltersToggle() {
  const btn = els.toggleReportFilters;
  if (!btn) return;
  const n = reportFiltersCount(state.reportFilters);
  let countEl = btn.querySelector(".count");
  if (n > 0) {
    if (!countEl) {
      countEl = document.createElement("span");
      countEl.className = "count";
      btn.appendChild(countEl);
    }
    countEl.textContent = n;
  } else if (countEl) {
    countEl.remove();
  }
}

function reportChipHtml(value, label, on, dotClass) {
  return `<label class="chip ${on ? "on" : ""}" data-chip="${escHtml(value)}">
    <input type="checkbox" ${on ? "checked" : ""}>${dotClass ? `<span class="dot ${dotClass}"></span>` : ""}${escHtml(label)}
  </label>`;
}

function renderReportChipSet(container, key) {
  if (!container) return;
  const selected = reportFiltersDraft[key];
  let options;
  if (key === "estados") {
    options = state.columnas.slice().sort((a, b) => a.orden - b.orden).map((c) => ({ value: c.nombre, label: REPORT_ESTADO_DISPLAY[c.nombre] || c.nombre, dotClass: `dot-${c.nombre.toLowerCase().replace(/\s+/g, "-")}` }));
  } else if (key === "prioridades") {
    options = ["Alta", "Media", "Baja"].map((p) => ({ value: p, label: p }));
  } else if (key === "responsables") {
    options = state.responsables
      .map((r) => [r.nombre, r.apellido].filter(Boolean).join(" "))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
      .map((n) => ({ value: n, label: n }));
  } else if (key === "dependencias") {
    options = unique(state.responsables.map((r) => r.dependencia)).sort((a, b) => a.localeCompare(b)).map((d) => ({ value: d, label: d }));
  } else if (key === "etiquetas") {
    const activas = unique(
      state.temas.filter(isTemaVisible).filter((t) => !esTemaFinalizado(t)).flatMap((t) => (t.etiquetas || []).map((e) => e.nombre))
    );
    options = activas.sort((a, b) => a.localeCompare(b)).map((e) => ({ value: e, label: e }));
  } else {
    options = [];
  }
  container.innerHTML = options.length
    ? options.map((o) => reportChipHtml(o.value, o.label, selected.includes(o.value), o.dotClass)).join("")
    : `<span style="font-size:12px;color:var(--muted)">Sin opciones</span>`;
  container.querySelectorAll(".chip").forEach((chip) => {
    const input = chip.querySelector("input");
    // Escuchar "change" en el checkbox (no "click" en el label): un label que
    // envuelve un input reenvia el click al input, que burbujea de nuevo hacia
    // el label — un listener de click en el label se dispara dos veces por
    // cada click real y termina siendo un no-op neto.
    input.addEventListener("change", () => {
      const value = chip.dataset.chip;
      const arr = reportFiltersDraft[key];
      const idx = arr.indexOf(value);
      if (input.checked && idx === -1) arr.push(value);
      else if (!input.checked && idx !== -1) arr.splice(idx, 1);
      chip.classList.toggle("on", input.checked);
      updateReportFiltersFooter();
    });
  });
}

function updateReportFiltersFooter() {
  if (!els.reportFiltersHint) return;
  const n = reportFiltersCount(reportFiltersDraft);
  const total = state.temas.filter(isTemaVisible).length;
  const filtrado = getReportTemas(reportFiltersDraft).length;
  els.reportFiltersHint.innerHTML = `<b>${n}</b> filtro${n === 1 ? "" : "s"} activo${n === 1 ? "" : "s"} · el reporte tendría <b>${filtrado}</b> de ${total} temas`;
}

function renderReportFiltersPanel() {
  els.reportDateField.value = reportFiltersDraft.dateField;
  els.reportDateFrom.value = reportFiltersDraft.dateFrom;
  els.reportDateTo.value = reportFiltersDraft.dateTo;
  els.reportExpediente.value = reportFiltersDraft.expediente;
  els.reportSoloVencidos.checked = reportFiltersDraft.soloVencidos;
  els.reportIncluirPrivados.checked = reportFiltersDraft.incluirPrivados;
  els.reportSoloConExpediente.checked = reportFiltersDraft.soloConExpediente;
  els.reportSeccionResumen.checked = reportFiltersDraft.secciones.resumen;
  els.reportSeccionTemas.checked = reportFiltersDraft.secciones.temas;
  els.reportSeccionHitos.checked = reportFiltersDraft.secciones.hitos;
  els.reportSeccionExpedientes.checked = reportFiltersDraft.secciones.expedientes;
  els.reportSeccionActividad.checked = reportFiltersDraft.secciones.actividad;

  els.reportIncluirPrivadosRow?.classList.toggle("hidden", !esAdmin());

  renderReportChipSet(els.reportChipsEstado, "estados");
  renderReportChipSet(els.reportChipsPrioridad, "prioridades");
  renderReportChipSet(els.reportChipsResponsable, "responsables");
  renderReportChipSet(els.reportChipsDependencia, "dependencias");
  renderReportChipSet(els.reportChipsEtiqueta, "etiquetas");

  updateReportFiltersFooter();
}

function wireReportFiltersPanel() {
  els.toggleReportFilters.addEventListener("click", () => {
    const opening = !els.reportFiltersPanel.classList.contains("open");
    if (opening) {
      reportFiltersDraft = JSON.parse(JSON.stringify(state.reportFilters));
      renderReportFiltersPanel();
    }
    els.reportFiltersPanel.classList.toggle("open", opening);
    els.toggleReportFilters.classList.toggle("open", opening);
  });

  [els.reportDateField].forEach((el) => el.addEventListener("change", () => {
    reportFiltersDraft.dateField = els.reportDateField.value;
    updateReportFiltersFooter();
  }));
  [els.reportDateFrom, els.reportDateTo].forEach((el) => el.addEventListener("change", () => {
    reportFiltersDraft.dateFrom = els.reportDateFrom.value;
    reportFiltersDraft.dateTo = els.reportDateTo.value;
    updateReportFiltersFooter();
  }));
  els.reportExpediente.addEventListener("input", () => {
    reportFiltersDraft.expediente = els.reportExpediente.value;
    updateReportFiltersFooter();
  });
  els.reportSoloVencidos.addEventListener("change", () => {
    reportFiltersDraft.soloVencidos = els.reportSoloVencidos.checked;
    updateReportFiltersFooter();
  });
  els.reportIncluirPrivados.addEventListener("change", () => {
    reportFiltersDraft.incluirPrivados = els.reportIncluirPrivados.checked;
    updateReportFiltersFooter();
  });
  els.reportSoloConExpediente.addEventListener("change", () => {
    reportFiltersDraft.soloConExpediente = els.reportSoloConExpediente.checked;
    updateReportFiltersFooter();
  });
  const seccionMap = {
    reportSeccionResumen: "resumen", reportSeccionTemas: "temas", reportSeccionHitos: "hitos",
    reportSeccionExpedientes: "expedientes", reportSeccionActividad: "actividad"
  };
  Object.entries(seccionMap).forEach(([id, key]) => {
    els[id].addEventListener("change", () => { reportFiltersDraft.secciones[key] = els[id].checked; });
  });

  els.resetReportFilters.addEventListener("click", () => {
    reportFiltersDraft = defaultReportFilters();
    renderReportFiltersPanel();
  });
  els.cancelReportFilters.addEventListener("click", () => {
    els.reportFiltersPanel.classList.remove("open");
    els.toggleReportFilters.classList.remove("open");
  });
  els.applyReportFilters.addEventListener("click", () => {
    state.reportFilters = JSON.parse(JSON.stringify(reportFiltersDraft));
    els.reportFiltersPanel.classList.remove("open");
    els.toggleReportFilters.classList.remove("open");
    renderReportes();
  });

  // Split-buttons: la flecha abre/cierra su menu y cierra el otro; click afuera cierra ambos.
  els.planillaArrow.addEventListener("click", (e) => {
    e.stopPropagation();
    els.informeMenu.classList.remove("open");
    els.planillaMenu.classList.toggle("open");
  });
  els.informeArrow.addEventListener("click", (e) => {
    e.stopPropagation();
    els.planillaMenu.classList.remove("open");
    els.informeMenu.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (!els.planillaMenu.contains(e.target) && e.target !== els.planillaArrow) els.planillaMenu.classList.remove("open");
    if (!els.informeMenu.contains(e.target) && e.target !== els.informeArrow) els.informeMenu.classList.remove("open");
  });

  els.planillaExcelBtn.addEventListener("click", async () => {
    els.planillaMenu.classList.remove("open");
    await withBusy(async () => generarPlanillaExcel(getReportTemas(state.reportFilters), state.reportFilters.secciones));
  });
  els.planillaPdfBtn.addEventListener("click", async () => {
    els.planillaMenu.classList.remove("open");
    await withBusy(async () => generarPlanillaPdf(getReportTemas(state.reportFilters), state.reportFilters.secciones));
  });
  els.informeWordBtn.addEventListener("click", () => {
    els.informeMenu.classList.remove("open");
    showToast("Próximamente: el Informe se define en una siguiente pasada");
  });
  els.informePdfBtn.addEventListener("click", () => {
    els.informeMenu.classList.remove("open");
    showToast("Próximamente: el Informe se define en una siguiente pasada");
  });
}

// =========================================================
// DRAWER — 4 tabs: Detalle / Hitos / Actividad / Documentos
// =========================================================
// Punto de entrada para abrir un tema por id (tarjetas/filas en toda la app):
// resuelve el tema y lo abre en openTemaForm, en modo lectura por defecto.
function openTemaFormById(temaId, opts = {}) {
  const tema = state.temas.find((t) => t.id === temaId);
  if (!tema) return;
  if (!isTemaVisible(tema)) { showToast("Este tema es privado"); return; }
  openTemaForm(tema, undefined, opts);
}

function openExpedienteDrawer(numero) {
  const ex = state.expedientes.find((e) => e.numero === numero);
  if (!ex) return;
  const temasRel = state.temas.filter((t) => t.expediente === ex.numero);
  const hitos = temasRel.flatMap((t) => hitosDe(t).map((h) => ({ ...h, temaId: t.id })));
  const responsables = unique([ex.responsable, ...temasRel.map((t) => t.responsable), ...hitos.map((h) => h.responsable)]);

  els.drawerBody.innerHTML = `
    <div class="detail-head">
      <div class="title-row"><h2>Expediente ${escHtml(ex.numero)}</h2><span class="badge b-en-curso">${ex.estado}</span></div>
    </div>
    <div class="detail-grid">
      <div class="k">Tema asociado</div><div class="v">${escHtml(ex.temaAsociado)}</div>
      <div class="k">Responsable</div><div class="v">${respDisplay(ex.responsable)}</div>
      <div class="k">Inicio</div><div class="v">${fmtDateNice(ex.fechaInicio)}</div>
      <div class="k">Vencimiento</div><div class="v">${fmtDateNice(ex.fechaLimite)}</div>
      <div class="k">Ultima act.</div><div class="v">${fmtDateNice(ex.ultimaActualizacion)}</div>
      <div class="k">GDE</div><div class="v"><a href="#" class="gde-link" data-gde-open="${escHtml(ex.numero)}">${escHtml(ex.gde || ex.numero)}</a></div>
    </div>
    <article class="card" style="margin-top:12px"><h4 style="margin-bottom:8px">Temas asociados</h4>${temasRel.length ? temasRel.map((t) => `<p>· ${t.id} - ${escHtml(t.nombre)} ${badge(t.estado)}</p>`).join("") : "<p style='color:var(--muted)'>Sin temas.</p>"}</article>
    <article class="card" style="margin-top:8px"><h4 style="margin-bottom:8px">Hitos</h4>${hitos.length ? hitos.map((h) => `<p>· ${h.temaId}: ${escHtml(h.nombre)} ${badge(h.estado)}</p>`).join("") : "<p style='color:var(--muted)'>Sin hitos.</p>"}</article>
    <article class="card" style="margin-top:8px"><h4 style="margin-bottom:8px">Documentos</h4><div id="expDocList">${ex.documentos.length ? ex.documentos.map((d) => renderDocItem(d)).join("") : "<p style='color:var(--muted)'>Sin documentos.</p>"}</div></article>
    <article class="card" style="margin-top:8px"><h4 style="margin-bottom:8px">Historial</h4>${ex.historial.length ? ex.historial.map((h) => `<p>${fmtDateNice(h.at)} · ${escHtml(h.event)}</p>`).join("") : "<p style='color:var(--muted)'>Sin historial.</p>"}</article>
    <article class="card" style="margin-top:8px"><h4 style="margin-bottom:8px">Responsables</h4>${responsables.map((r) => `<p>${icon("usuario", 14)} ${escHtml(r)}</p>`).join("")}</article>
  `;
  els.drawer.classList.add("open");
  els.drawerOverlay.classList.add("open");
  els.drawerBody.querySelectorAll("[data-gde-open]").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); openGDE(a.dataset.gdeOpen); });
  });
  wireDocDownloads(els.drawerBody.querySelector("#expDocList"));
}

function attemptCloseDrawer() {
  if (drawerHasUnsavedChanges) alert("Hay cambios sin guardar. Si sale, los cambios no se aplicarán.");
  closeDrawer();
}

function closeDrawer() {
  els.drawer.classList.remove("open");
  els.drawerOverlay.classList.remove("open");
  drawerHasUnsavedChanges = false;
  currentDrawerTemaId = null;
}

// =========================================================
// Forms (CRUD)
// =========================================================
// Solo el widget (sin la etiqueta "Responsable *" envolvente) -- para
// contextos que ya muestran su propio titulo de seccion, ver
// buildHitoEditPanelHtml. buildRespSelector es el uso normal, con label.
// compact: true reemplaza el boton-trigger (que repite los nombres
// seleccionados como texto) por un cuadrado "+" -- para cuando esos nombres
// ya se muestran aparte como chips (ver hito-panel-resp-row) y mostrarlos
// dos veces es redundante.
function buildRespDropdown(currentValue, { compact = false } = {}) {
  const selected = (currentValue || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!state.responsables.length) {
    return `<input name="responsable" value="${escHtml(currentValue || "")}" />`;
  }
  const opts = state.responsables.map((r) => {
    const full = [r.nombre, r.apellido].filter(Boolean).join(" ");
    const chk = selected.includes(full) ? "checked" : "";
    return `<label class="resp-cb-label"><input type="checkbox" name="resp_cb" value="${escHtml(full)}" ${chk}>${escHtml(full)}</label>`;
  }).join("");
  const displayLabel = selected.length ? escHtml(selected.join(", ")) : "-- Seleccionar --";
  const placeholderClass = selected.length ? "" : "placeholder";
  const triggerHtml = compact
    ? `<button type="button" class="resp-dropdown-trigger resp-dropdown-trigger-compact" aria-label="Agregar responsable">+</button>`
    : `<button type="button" class="resp-dropdown-trigger">
        <span class="resp-dropdown-label ${placeholderClass}">${displayLabel}</span>
        <span class="resp-dropdown-arrow">${icon("chevronAbajo", 12)}</span>
      </button>`;
  return `
    <div class="resp-dropdown ${compact ? "resp-dropdown-compact" : ""}">
      ${triggerHtml}
      <div class="resp-dropdown-panel">
        <div class="resp-dropdown-options">${opts}</div>
        <div class="resp-dropdown-footer">
          <button type="button" class="resp-dropdown-addnew">+ Agregar nuevo responsable</button>
        </div>
      </div>
    </div>`;
}

function buildRespSelector(currentValue) {
  return `<label><span>Responsable <span style="color:#dc2626">*</span></span>${buildRespDropdown(currentValue)}</label>`;
}

function getSelectedResp(form) {
  const cbs = [...form.querySelectorAll('[name="resp_cb"]:checked')];
  if (cbs.length) return cbs.map((cb) => cb.value).join(", ");
  const inp = form.querySelector('[name="responsable"]');
  return inp ? inp.value.trim() : "";
}

function updateRespLabel(dd) {
  const label = dd.querySelector(".resp-dropdown-label");
  if (!label) return; // trigger compacto (buildRespDropdown compact:true): sin texto que sincronizar
  const checked = [...dd.querySelectorAll('[name="resp_cb"]:checked')].map((cb) => cb.value);
  if (checked.length) { label.textContent = checked.join(", "); label.classList.remove("placeholder"); }
  else { label.textContent = "-- Seleccionar --"; label.classList.add("placeholder"); }
}

// El panel es position:fixed (ver styles.css) para escapar del recorte de
// cualquier ancestro con overflow-y:auto (el body scrolleable del modal de
// tema, por ejemplo) -- eso significa que ya no tiene ninguna referencia
// automatica a donde esta el trigger que lo abrio, hay que calcularsela a
// mano. Mismo criterio de choque contra bordes que openCalDayPopover.
function positionRespDropdown(dd) {
  const trigger = dd.querySelector(".resp-dropdown-trigger");
  const panel = dd.querySelector(".resp-dropdown-panel");
  if (!trigger || !panel) return;
  const rect = trigger.getBoundingClientRect();
  const width = dd.classList.contains("resp-dropdown-compact") ? 220 : Math.max(rect.width, 200);
  panel.style.width = `${width}px`;
  let left = dd.classList.contains("resp-dropdown-compact") ? rect.right - width : rect.left;
  left = Math.min(left, window.innerWidth - width - 8);
  left = Math.max(8, left);
  panel.style.left = `${left}px`;
  // Se necesita el alto real para decidir si entra abajo -- ya esta
  // "display:block" en este punto (dd ya tiene la clase "open"), asi que
  // offsetHeight refleja el tamaño real, no 0.
  const panelHeight = panel.offsetHeight;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUpward = spaceBelow < panelHeight + 8 && rect.top - panelHeight - 8 > 0;
  panel.style.top = openUpward ? `${Math.max(8, rect.top - panelHeight - 4)}px` : `${rect.bottom + 4}px`;
}

function closeAllRespDropdowns() {
  document.querySelectorAll(".resp-dropdown.open").forEach((x) => x.classList.remove("open"));
}

function initRespDropdowns(container) {
  container.querySelectorAll(".resp-dropdown").forEach((dd) => {
    const trigger = dd.querySelector(".resp-dropdown-trigger");
    const addBtn = dd.querySelector(".resp-dropdown-addnew");
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = dd.classList.contains("open");
      closeAllRespDropdowns();
      if (!wasOpen) {
        dd.classList.add("open");
        positionRespDropdown(dd);
      }
    });
    dd.querySelectorAll('[name="resp_cb"]').forEach((cb) => cb.addEventListener("change", () => updateRespLabel(dd)));
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        dd.classList.remove("open");
        openQuickRespModal((fullName) => {
          const opts = dd.querySelector(".resp-dropdown-options");
          const lbl = document.createElement("label");
          lbl.className = "resp-cb-label";
          lbl.innerHTML = `<input type="checkbox" name="resp_cb" value="${escHtml(fullName)}" checked>${escHtml(fullName)}`;
          lbl.querySelector("input").addEventListener("change", () => updateRespLabel(dd));
          opts.appendChild(lbl);
          updateRespLabel(dd);
        });
      });
    }
  });
}

function openQuickRespModal(onSave) {
  const dlg = document.getElementById("modalNewResp");
  const form = document.getElementById("newRespForm");
  form.reset();
  async function handleSubmit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (!data.nombre?.trim()) { showToast("El nombre es requerido"); return; }
    const ui = { nombre: data.nombre.trim(), apellido: (data.apellido || "").trim(), email: data.email || "", cargo: data.cargo || "", dependencia: data.dependencia || "", usuarioGDE: "" };
    await withBusy(async () => {
      const created = await dataApi.createResponsable(ui);
      state.responsables.push(created);
      dlg.close();
      renderResponsables();
      if (onSave) onSave([created.nombre, created.apellido].filter(Boolean).join(" "));
    });
  }
  dlg.addEventListener("close", () => form.removeEventListener("submit", handleSubmit), { once: true });
  form.addEventListener("submit", handleSubmit);
  document.getElementById("cancelNewRespBtn").onclick = () => dlg.close();
  dlg.showModal();
}

// =========================================================
// Dias restantes badge (reuses badge/b-* palette: verde >7, amarillo 0-7, rojo <0)
// Si el tema/hito esta Cerrado, el conteo se congela a fechaCierre en vez de
// seguir corriendo contra hoy; al revertir el estado (fechaCierre vacia) vuelve
// a contar normalmente.
// =========================================================
function diasRestantesInfo(fechaLimite, fechaCierre) {
  const d = fechaCierre ? daysBetween(fechaCierre, fechaLimite) : daysUntil(fechaLimite);
  const cls = d > 7 ? "b-cerrado" : d >= 0 ? "b-bloqueado" : "b-pendiente";
  const text = `${d}d`;
  return { dias: d, cls, text };
}

function diasRestantesBadge(fechaLimite, fechaCierre, id) {
  const idAttr = id ? ` id="${id}"` : "";
  if (!fechaLimite) return `<span class="badge dias-rest-badge"${idAttr}></span>`;
  const { cls, text } = diasRestantesInfo(fechaLimite, fechaCierre);
  return `<span class="badge dias-rest-badge ${cls}"${idAttr}>${text}</span>`;
}

// getFechaCierre: callback opcional para congelar el badge en vivo mientras se
// edita (lee el estado/fechaCierre actuales del draft en edicion).
function wireDiasBadge(inputEl, badgeEl, getFechaCierre) {
  if (!inputEl || !badgeEl) return;
  const update = () => {
    if (!inputEl.value) { badgeEl.textContent = ""; badgeEl.className = "badge dias-rest-badge"; return; }
    const fc = getFechaCierre ? getFechaCierre() : null;
    const { cls, text } = diasRestantesInfo(inputEl.value, fc);
    badgeEl.className = `badge dias-rest-badge ${cls}`;
    badgeEl.textContent = text;
  };
  inputEl.addEventListener("input", update);
  return update;
}

function respAvatarHtml(fullName) {
  const nombres = (fullName || "").split(",").map((s) => s.trim()).filter(Boolean);
  const name = nombres[0] || "";
  if (!name) return `<span class="resp-avatar-sm" style="background:var(--muted)" title="Sin responsable">?</span>`;
  const idx = state.responsables.findIndex((r) => [r.nombre, r.apellido].filter(Boolean).join(" ") === name);
  const fallbackIdx = parseInt(simpleHash(name), 10) || 0;
  const color = RESP_PALETTE[(idx >= 0 ? idx : fallbackIdx) % RESP_PALETTE.length];
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const extra = nombres.length > 1
    ? `<span class="resp-avatar-extra" title="${escHtml(nombres.slice(1).join(", "))}">+${nombres.length - 1}</span>`
    : "";
  return `<span class="resp-avatar-stack"><span class="resp-avatar-sm" style="background:${color}" title="${escHtml(fullName || "")}">${initials}</span>${extra}</span>`;
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

// scrollHeight sale mal si se mide antes de que el layout final este listo.
// Dos causas independientes, asi que se cubren las dos:
// 1) el textarea todavia no esta realmente visible: dentro de un .task-pane
//    oculto (display:none, p.ej. se abrio "Editar" estando en otra pestaña
//    — por eso el resize se re-dispara tambien al activar la pestaña Tarea)
//    o, el caso mas comun, porque el <dialog> se arma con
//    renderTaskFormShell() ANTES de llamar a .showModal() — un dialog
//    cerrado no tiene layout. requestAnimationFrame lo difiere al frame
//    siguiente, para cuando el dialog ya esta mostrado y con layout real.
// 2) la tipografia "Inter" se carga via Google Fonts con display=swap: el
//    primer paint usa una fuente de respaldo (mas angosta/ancha) y recien
//    cuando termina de cargar Inter el texto puede re-wrappear a otra
//    cantidad de lineas — sin un nuevo resize, el alto queda pisado con el
//    valor viejo. document.fonts.ready cubre ese swap tardio.
function autoResizeTextarea(el) {
  if (!el) return;
  const resize = () => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; };
  requestAnimationFrame(resize);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resize).catch(() => {});
  }
}

// =========================================================
// Motor de dependencias entre hitos (predecesor -> sucesor, estilo MS
// Project). Un hito admite un unico predecesor: el grafo resultante es un
// bosque (cada nodo con <=1 padre, aunque puede tener varios hijos que lo
// tomen como predecesor). Los campos fechaInicio/fechaLimite dejan de ser
// editables a mano: los recalcula este motor y son los que se persisten y
// usan en el resto de la app (Gantt, badges, tablas, kanban).
//
// TODO (fuera de alcance): si se necesitan multiples predecesores por hito,
// este motor pasa de "un predecesorId" a un array de vinculos y el calculo
// de ancla tomaria el maximo entre todos los predecesores (constraint-driven
// scheduling); calcularCriticoHito dejaria de poder asumir cadena lineal.
// =========================================================
const TIPO_VINCULO_INFO = {
  FC: { label: "Fin-Comienzo", ayuda: "Arranca cuando termina el predecesor." },
  CC: { label: "Comienzo-Comienzo", ayuda: "Arranca el mismo dia que arranca el predecesor." },
  FF: { label: "Fin-Fin", ayuda: "Termina el mismo dia que termina el predecesor." },
  CF: { label: "Comienzo-Fin", ayuda: "Termina cuando arranca el predecesor." }
};

// Que extremo del predecesor ancla a este hito (FC/FF miran el fin del
// predecesor; CC/CF miran su comienzo), y si ese ancla determina el FIN de
// este hito (FF/CF) o su INICIO (FC/CC). Reemplaza los ternarios de a pares
// que habia antes de agregar CF -- con 4 tipos, un binario ya no alcanza.
const ANCLA_PREDECESOR_FIELD = { FC: "fechaLimite", CC: "fechaInicio", FF: "fechaLimite", CF: "fechaInicio" };
const ANCLA_RESULTADO_ES_FIN = { FC: false, CC: false, FF: true, CF: true };

function hitoPorId(hitos, id) { return hitos.find((h) => h.id === id) || null; }

function sumarDias(fechaStr, dias) {
  const d = new Date(`${fechaStr}T00:00:00`);
  d.setDate(d.getDate() + Math.round(dias || 0));
  return fmtDate(d);
}

// Recorre la cadena de predecesores desde `candidatoPredecesorId` hacia atras;
// true si en algun punto se llega a `hitoId` (o son el mismo hito) — asignar
// ese predecesor cerraria un ciclo.
function predecesorGeneraCiclo(hitos, hitoId, candidatoPredecesorId) {
  if (!candidatoPredecesorId) return false;
  if (candidatoPredecesorId === hitoId) return true;
  let cursor = hitoPorId(hitos, candidatoPredecesorId);
  const visitados = new Set();
  while (cursor) {
    if (cursor.id === hitoId) return true;
    if (visitados.has(cursor.id)) return true; // ciclo preexistente (defensivo)
    visitados.add(cursor.id);
    cursor = cursor.predecesorId ? hitoPorId(hitos, cursor.predecesorId) : null;
  }
  return false;
}

// Orden topologico (predecesores antes que sus sucesores). Con un unico
// predecesor por hito alcanza con ir "liberando" los hitos cuyo predecesor
// ya fue resuelto (o no tienen, o el predecesor es un dato huerfano).
function ordenTopologicoHitos(hitos) {
  const resuelto = new Set();
  const orden = [];
  let pendientes = hitos.slice();
  let guard = 0;
  while (pendientes.length && guard++ <= hitos.length) {
    const [listos, resto] = [[], []];
    pendientes.forEach((h) => {
      const libre = !h.predecesorId || resuelto.has(h.predecesorId) || !hitoPorId(hitos, h.predecesorId);
      (libre ? listos : resto).push(h);
    });
    if (!listos.length) break; // ciclo remanente (no deberia pasar, se bloquea al guardar)
    listos.forEach((h) => { orden.push(h); resuelto.add(h.id); });
    pendientes = resto;
  }
  orden.push(...pendientes); // resto de un ciclo defensivo: no se pierde el dato
  return orden;
}

// Fechas de UN hito ya con su predecesor resuelto (fechas del predecesor ya
// calculadas, porque se recorre en orden topologico).
function calcularFechasHito(hito, predecesor) {
  const duracion = Number(hito.duracionPropia) || 0;

  if (!hito.predecesorId || !predecesor) {
    const fechaLimite = hito.fechaManual || hito.fechaLimite || fmtDate(new Date());
    return { fechaInicio: sumarDias(fechaLimite, -duracion), fechaLimite, anclaPredecesor: null, anclaResultado: null };
  }

  const tipo = hito.tipoVinculo || "FC";
  const anclaPredecesor = predecesor[ANCLA_PREDECESOR_FIELD[tipo]];
  // "dias": desfasaje relativo, siempre en cascada con el predecesor. "fecha": el
  // hito guarda una fecha propia (fechaManual) — para FC/CC esa fecha se desplaza
  // explicitamente en cascada cuando el predecesor cambia (ver desplazarCascadaPorDelta,
  // conserva la distancia configurada); para FF/CF representa un compromiso externo
  // fijo que NO se mueve solo, y el hito se marca "critico" si deja de ser alcanzable.
  const anclaResultado = hito.modoFecha === "dias"
    ? sumarDias(anclaPredecesor, Number(hito.desfasajeDias) || 0)
    : (hito.fechaManual || anclaPredecesor);

  let fechaInicio, fechaLimite;
  if (ANCLA_RESULTADO_ES_FIN[tipo]) {
    fechaLimite = anclaResultado;
    fechaInicio = sumarDias(fechaLimite, -duracion);
  } else {
    fechaInicio = anclaResultado;
    fechaLimite = sumarDias(fechaInicio, duracion);
  }
  return { fechaInicio, fechaLimite, anclaPredecesor, anclaResultado };
}

// Aplica el piso opcional "no arrancar antes de" (fechaMinima) DESPUES de
// calcularFechasHito -- si se aplicara adentro, contaminaria anclaPredecesor/
// anclaResultado que calcularCascadaHitos usa para las alertas de desfasaje
// (esas deben reflejar el ancla SIN clampear). Solo aplica en modo "dias"
// con predecesor -- en modo "fecha" o sin predecesor, fechaMinima se ignora
// aunque tenga un valor viejo cargado.
function aplicarClampFechaMinima(hito, r) {
  if (hito.modoFecha === "dias" && hito.fechaMinima && r.fechaInicio < hito.fechaMinima) {
    const duracion = Number(hito.duracionPropia) || 0;
    r.fechaInicio = hito.fechaMinima;
    r.fechaLimite = sumarDias(hito.fechaMinima, duracion);
    hito.__pospuestoPorRestriccion = true;
  } else {
    hito.__pospuestoPorRestriccion = false;
  }
  return r;
}

// Aproximacion optimista de holgura (NO es un CPM completo con rutas
// paralelas): para `hito`, busca aguas abajo el/los sucesores mas cercanos
// con un compromiso fijo (vinculo FF con fecha especifica — el unico caso que
// no se mueve solo) y ve si, sumando solo la duracionPropia de los hitos
// intermedios (mejor escenario posible, sin mas desfasajes), se llega a
// tiempo. Si hay varias ramas se reporta la peor. Valido mientras las cadenas
// sean lineales — el caso de uso actual, ya que un hito admite un unico
// predecesor.
function calcularCriticoHito(hito, hitos) {
  const sucesoresDirectos = hitos.filter((h) => h.predecesorId === hito.id);
  if (!sucesoresDirectos.length) return null;

  let peor = null;
  function explorar(sucesor, duracionAcumulada, profundidad) {
    if (profundidad > hitos.length + 1) return; // guarda defensiva
    const duracionConEste = duracionAcumulada + (Number(sucesor.duracionPropia) || 0);
    if (ANCLA_RESULTADO_ES_FIN[sucesor.tipoVinculo] && sucesor.modoFecha === "fecha") {
      const fechaMinima = sumarDias(hito.fechaLimite, duracionConEste);
      const excesoDias = daysBetween(sucesor.fechaLimite, fechaMinima);
      if (excesoDias > 0 && (!peor || excesoDias > peor.excesoDias)) {
        peor = { excesoDias, hitoObjetivoId: sucesor.id, hitoObjetivoNombre: sucesor.nombre, fechaMinima, fechaComprometida: sucesor.fechaLimite };
      }
      return; // corta la rama en el primer compromiso fijo aguas abajo
    }
    hitos.filter((h) => h.predecesorId === sucesor.id).forEach((sig) => explorar(sig, duracionConEste, profundidad + 1));
  }
  sucesoresDirectos.forEach((suc) => explorar(suc, 0, 0));
  return peor;
}

// Cuando un hito cambia de fecha, sus sucesores encadenados por FC/CC en modo
// "fecha" (fecha propia elegida a mano) se desplazan la misma cantidad de dias
// que se movio el predecesor — asi conservan la distancia/duracion que el
// usuario configuro, en vez de quedar pegados a su fecha vieja. Los sucesores
// en modo "dias" ya siguen al predecesor solos (formula de calcularFechasHito,
// no necesitan ajuste). Los FF con fecha fija representan un compromiso
// externo: deliberadamente NO se mueven solos (calcularCascadaHitos los marca
// "fuera de secuencia"/"critico" si corresponde). `snapshotAntes` son las
// fechaInicio/fechaLimite de todos los hitos ANTES del cambio que dispara esta
// cascada; `excludeId` es el hito editado a mano (su fecha ya la puso el
// usuario, no hay que "ajustarla" con un delta).
function propagarCascadaPorDelta(hitos, snapshotAntes, excludeId) {
  const porId = new Map(hitos.map((h) => [h.id, h]));
  ordenTopologicoHitos(hitos).forEach((h) => {
    const predecesor = h.predecesorId ? porId.get(h.predecesorId) : null;
    if (h.id !== excludeId && predecesor && h.modoFecha === "fecha" && !ANCLA_RESULTADO_ES_FIN[h.tipoVinculo] && h.fechaManual) {
      const antesPred = snapshotAntes.get(predecesor.id);
      if (antesPred) {
        const anclaCampo = ANCLA_PREDECESOR_FIELD[h.tipoVinculo || "FC"];
        const delta = daysBetween(antesPred[anclaCampo], predecesor[anclaCampo]);
        if (delta) h.fechaManual = sumarDias(h.fechaManual, delta);
      }
    }
    if (h.id !== excludeId) Object.assign(h, aplicarClampFechaMinima(h, calcularFechasHito(h, predecesor)));
  });
}

// Punto de entrada: recalcula en cascada fechaInicio/fechaLimite y las
// alertas de TODOS los hitos de una tarea, mutando los objetos en el lugar
// (son los mismos que vive tema.hitos, se puede llamar tras cualquier
// cambio que afecte fechas y despues comparar que cambio para persistir).
function calcularCascadaHitos(hitos) {
  const porId = new Map(hitos.map((h) => [h.id, h]));
  ordenTopologicoHitos(hitos).forEach((h) => {
    const predecesor = h.predecesorId ? porId.get(h.predecesorId) : null;
    const { fechaInicio, fechaLimite, anclaPredecesor, anclaResultado } = aplicarClampFechaMinima(h, calcularFechasHito(h, predecesor));
    h.fechaInicio = fechaInicio;
    h.fechaLimite = fechaLimite;
    if (h.predecesorId && anclaPredecesor != null) {
      const desfasaje = daysBetween(anclaPredecesor, anclaResultado);
      h.__desfasajeDias = desfasaje;
      h.__alertaFueraDeSecuencia = desfasaje < 0;
      h.__alertaDesfasajeAlto = Math.abs(desfasaje) > 30;
    } else {
      h.__desfasajeDias = null;
      h.__alertaFueraDeSecuencia = false;
      h.__alertaDesfasajeAlto = false;
    }
  });
  hitos.forEach((h) => { h.__critico = calcularCriticoHito(h, hitos); });
  return hitos;
}

// =========================================================
// Mini gantt (Hitos tab) — barras + conectores de dependencia + zoom
// =========================================================
const GANTT_ZOOM_LEVELS = {
  semana:   { label: "Semana",   pxPerDay: 34, markEveryDays: 2 },
  quincena: { label: "Quincena", pxPerDay: 14, markEveryDays: 7 },
  mes:      { label: "Mes",      pxPerDay: 5,  markEveryDays: 14 }
};
let ganttZoom = "mes";

const GANTT_ROW_H = 26; // +20% (era 22) -- menos apretado entre filas
const GANTT_BAR_H = 13; // +20% (era 11) -- barras a tono con la fila mas alta

// Convierte una polilinea (lista de puntos {x,y}) en un path SVG con las
// esquinas redondeadas -- cada vertice interior se acorta "r" px hacia
// atras y hacia adelante, y se une con una curva cuadratica usando el
// vertice original como punto de control (asi la curva pasa cerca de la
// esquina real sin el angulo recto). El radio se recorta a la mitad del
// segmento mas corto para que dos esquinas seguidas no se superpongan en
// tramos cortos.
function roundedPolylinePath(points, r) {
  if (points.length < 2) return "";
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const towards = (from, to, d) => {
    const total = dist(from, to);
    if (total === 0) return { x: from.x, y: from.y };
    const t = Math.min(d, total) / total;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  };
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1], cur = points[i], next = points[i + 1];
    const rr = Math.min(r, dist(prev, cur) / 2, dist(cur, next) / 2);
    const p1 = towards(cur, prev, rr);
    const p2 = towards(cur, next, rr);
    d += ` L ${p1.x} ${p1.y} Q ${cur.x} ${cur.y} ${p2.x} ${p2.y}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}
const GANTT_AXIS_H = 18;
const GANTT_LABEL_MIN_W = 90;
const GANTT_LABEL_MAX_W = 340;
const GANTT_LABEL_FONT = `10.5px ${getComputedStyle(document.body).fontFamily}`;

// Ancho de columna de nombres ajustado al hito mas largo (hasta un tope) para
// que no se corten los nombres con "..." salvo casos extremos.
let _ganttLabelCtx = null;
function ganttLabelWidth(text) {
  if (!_ganttLabelCtx) {
    _ganttLabelCtx = document.createElement("canvas").getContext("2d");
    _ganttLabelCtx.font = GANTT_LABEL_FONT;
  }
  return _ganttLabelCtx.measureText(text).width;
}

function ganttZoomControlsHtml() {
  return `<div class="gantt-zoom" role="group" aria-label="Zoom del cronograma">
    ${Object.entries(GANTT_ZOOM_LEVELS).map(([key, z]) => `
      <button type="button" class="gantt-zoom-btn ${ganttZoom === key ? "active" : ""}" data-gantt-zoom="${key}">${z.label}</button>
    `).join("")}
  </div>`;
}

function renderMiniGantt(tema) {
  const hitos = tema.hitos || [];
  if (!hitos.length) return `<p style="color:var(--muted);font-size:12.5px">Sin hitos para mostrar en el cronograma.</p>`;

  const zoom = GANTT_ZOOM_LEVELS[ganttZoom] || GANTT_ZOOM_LEVELS.quincena;
  const toDate = (s) => new Date(`${s || fmtDate(new Date())}T00:00:00`);
  const starts = [tema.fechaInicio, ...hitos.map((h) => h.fechaInicio || h.fechaLimite)].filter(Boolean).sort();
  const ends   = [tema.fechaLimite, ...hitos.map((h) => h.fechaLimite)].filter(Boolean).sort();
  let rStart = toDate(starts[0]);
  let rEnd = toDate(ends[ends.length - 1]);
  if (rEnd <= rStart) rEnd = new Date(rStart.getTime() + 86400000 * 7);
  // un poco de aire a cada lado para que las barras de punta no queden pegadas al borde
  rStart = new Date(rStart.getTime() - 86400000 * 2);
  rEnd = new Date(rEnd.getTime() + 86400000 * 2);
  const totalDays = Math.max(1, Math.round((rEnd - rStart) / 86400000));
  const pxPerDay = zoom.pxPerDay;
  const svgW = Math.max(1, totalDays * pxPerDay);
  const svgH = GANTT_AXIS_H + hitos.length * GANTT_ROW_H;
  const xForDate = (d) => Math.round(((toDate(d) - rStart) / 86400000) * pxPerDay);
  const yForIndex = (i) => GANTT_AXIS_H + i * GANTT_ROW_H + (GANTT_ROW_H - GANTT_BAR_H) / 2;

  const idxById = new Map(hitos.map((h, i) => [h.id, i]));

  // -------- grilla + marcas de fecha --------
  let gridSvg = "";
  for (let d = 0; d <= totalDays; d += zoom.markEveryDays) {
    const t = new Date(rStart.getTime() + d * 86400000);
    const x = d * pxPerDay;
    gridSvg += `<line class="gantt-grid-line" x1="${x}" x2="${x}" y1="${GANTT_AXIS_H}" y2="${svgH}"></line>`;
    gridSvg += `<text class="gantt-axis-label" x="${x}" y="${GANTT_AXIS_H - 8}">${fmtDateNice(fmtDate(t)).replace(/\/\d{2}$/, "")}</text>`;
  }

  // -------- linea de "hoy" --------
  const todayX = xForDate(fmtDate(new Date()));
  const todayLine = (todayX >= 0 && todayX <= svgW)
    ? `<line class="gantt-today-line" x1="${todayX}" x2="${todayX}" y1="0" y2="${svgH}"></line>`
    : "";

  // -------- barras --------
  const barsSvg = hitos.map((h, i) => {
    const x0 = xForDate(h.fechaInicio || h.fechaLimite);
    const x1 = xForDate(h.fechaLimite || h.fechaInicio);
    const x = Math.min(x0, x1);
    const w = Math.max(6, Math.abs(x1 - x0));
    const y = yForIndex(i);
    const critico = Boolean(h.__critico);
    const fueraDeSecuencia = Boolean(h.__alertaFueraDeSecuencia);
    const cls = ["gantt-bar-rect", badgeClass(h.estado), fueraDeSecuencia ? "alerta-dura" : "", critico ? "alerta-critico" : ""].filter(Boolean).join(" ");
    const title = [h.nombre, h.estado, fueraDeSecuencia ? "Fuera de secuencia" : "", critico ? "Critico" : "", h.__pospuestoPorRestriccion ? "Pospuesto por restriccion" : ""].filter(Boolean).join(" · ");
    return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${GANTT_BAR_H}" rx="3.5"><title>${escHtml(title)}</title></rect>`;
  }).join("");

  // -------- conectores de dependencia (esquinas redondeadas + punto de llegada) --------
  // La linea toca siempre la barra del sucesor; el punto relleno (mismo color
  // que la linea) marca el contacto en lugar de una flecha.
  const connectorsSvg = hitos.map((h, i) => {
    if (!h.predecesorId) return "";
    const predIdx = idxById.get(h.predecesorId);
    if (predIdx === undefined) return "";
    const pred = hitos[predIdx];
    const tipo = h.tipoVinculo || "FC";
    const predY = yForIndex(predIdx) + GANTT_BAR_H / 2;
    const sucY = yForIndex(i) + GANTT_BAR_H / 2;
    const predX0 = xForDate(pred.fechaInicio || pred.fechaLimite);
    const predX1 = xForDate(pred.fechaLimite || pred.fechaInicio);
    const sucX0 = xForDate(h.fechaInicio || h.fechaLimite);
    const sucX1 = xForDate(h.fechaLimite || h.fechaInicio);
    const linkCls = h.__alertaFueraDeSecuencia ? "gantt-link alerta" : "gantt-link";
    const dotCls = h.__alertaFueraDeSecuencia ? "gantt-link-dot alerta" : "gantt-link-dot";

    if (tipo === "FF" || tipo === "CF") {
      // Ambos casos llegan al FIN del sucesor (mismo destino que FF) -- la
      // conexion entra por la derecha, con un loop hacia afuera para no
      // cruzar las barras. Difieren en el origen: FF sale del fin del
      // predecesor (como FC), CF sale de su comienzo (como CC).
      const startX = tipo === "CF" ? Math.min(predX0, predX1) : Math.max(predX0, predX1);
      const endX = Math.max(sucX0, sucX1);
      const loopX = Math.max(startX, endX) + 14;
      const d = roundedPolylinePath([
        { x: startX, y: predY }, { x: loopX, y: predY }, { x: loopX, y: sucY }, { x: endX, y: sucY }
      ], 5);
      return `<path class="${linkCls}" d="${d}"></path>
        <circle class="${dotCls}" cx="${endX}" cy="${sucY}" r="2.5"></circle>`;
    }
    // FC: sale del fin del predecesor. CC: sale del inicio del predecesor.
    const startX = tipo === "CC" ? Math.min(predX0, predX1) : Math.max(predX0, predX1);
    const endX = Math.min(sucX0, sucX1);
    const midX = Math.round((startX + endX) / 2);
    const d = roundedPolylinePath([
      { x: startX, y: predY }, { x: midX, y: predY }, { x: midX, y: sucY }, { x: endX, y: sucY }
    ], 5);
    return `<path class="${linkCls}" d="${d}"></path>
      <circle class="${dotCls}" cx="${endX}" cy="${sucY}" r="2.5"></circle>`;
  }).join("");

  const rowLabels = hitos.map((h) =>
    `<div class="gantt-row-label" style="height:${GANTT_ROW_H}px" title="${escHtml(h.nombre)}">${escHtml(h.nombre)}</div>`
  ).join("");
  const longestLabelPx = hitos.reduce((max, h) => Math.max(max, ganttLabelWidth(h.nombre)), 0);
  const labelW = Math.round(clamp(longestLabelPx + 22, GANTT_LABEL_MIN_W, GANTT_LABEL_MAX_W));

  return `
    <div class="mini-gantt">
      ${ganttZoomControlsHtml()}
      <div class="gantt-layout">
        <div class="gantt-labels" style="width:${labelW}px">
          <div class="gantt-label-spacer" style="height:${GANTT_AXIS_H}px"></div>
          ${rowLabels}
        </div>
        <div class="gantt-scroll">
          <svg class="gantt-svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
            <defs>
              <pattern id="gantt-hatch-alerta" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                <rect width="6" height="6" class="gantt-hatch-bg"></rect>
                <line x1="0" y1="0" x2="0" y2="6" class="gantt-hatch-line"></line>
              </pattern>
            </defs>
            ${gridSvg}
            ${todayLine}
            ${connectorsSvg}
            ${barsSvg}
          </svg>
        </div>
      </div>
    </div>`;
}

// Chip de predecesor visible en la lista compacta: si este hito espera a
// que otro cierre (predecesor todavia abierto) o depende de uno que ya
// cerro (cadena resuelta, fechas ya calculadas). El sucesor ("Sigue X") y
// el tipo de vinculo (FC/CC/FF) se sacaron por pedido explicito de la
// previsualizacion: no aportan nada para decidir que hacer con este hito
// puntual, solo suman ruido a la fila.
function hitoPredecesorChipHtml(hito, hitos) {
  if (!hito.predecesorId) return `<span class="hito-dep-chip muted">Sin dependencia</span>`;
  const pred = hitoPorId(hitos, hito.predecesorId);
  const nombre = pred ? pred.nombre : "(hito eliminado)";
  const predCerrado = pred && pred.estado === "Cerrado";
  if (hito.estado !== "Cerrado" && !predCerrado) {
    return `<span class="hito-dep-chip waiting" title="Este hito arranca cuando se cierre '${escHtml(nombre)}'">${icon("espera", 12)} Espera a "${escHtml(nombre)}"</span>`;
  }
  return `<span class="hito-dep-chip" title="Depende de: ${escHtml(nombre)}">${icon("predecesor", 12)} Depende de "${escHtml(nombre)}"</span>`;
}

function hitoAlertBadgesHtml(hito) {
  const out = [];
  if (hito.__alertaFueraDeSecuencia) {
    out.push(`<span class="hito-alert-badge alert-dura" title="El hito queda antes de que su propio disparador ocurra — contradice el vinculo elegido">${icon("alerta", 12)} Fuera de secuencia</span>`);
  }
  if (hito.__alertaDesfasajeAlto) {
    const signo = hito.__desfasajeDias > 0 ? "+" : "";
    out.push(`<span class="hito-alert-badge alert-desfasaje" title="Desfasaje de ${signo}${hito.__desfasajeDias}d contra el ancla del predecesor">${icon("alerta", 12)} Desfasaje ${signo}${hito.__desfasajeDias}d</span>`);
  }
  if (hito.__critico) {
    const c = hito.__critico;
    out.push(`<span class="hito-alert-badge alert-critico" title="Aun en el mejor escenario no se llega a '${escHtml(c.hitoObjetivoNombre)}' (${fmtDateNice(c.fechaComprometida)}): se excede por ${c.excesoDias}d">${icon("alerta", 12)} Crítico</span>`);
  }
  if (hito.__pospuestoPorRestriccion) {
    out.push(`<span class="hito-alert-badge alert-desfasaje" title="El inicio calculado quedaba antes de la fecha minima configurada ('No arrancar antes de') -- se pospuso para respetarla">${icon("alerta", 12)} Pospuesto por restricción</span>`);
  }
  return out.join("");
}

function renderHitosCompactList(tema, opts = {}) {
  if (!tema.hitos.length) return `<p style="color:var(--muted)">Sin hitos registrados.</p>`;
  const readonly = Boolean(opts.readonly);
  return tema.hitos.map((h) => `
    <div class="hito-item" data-hito-id="${h.id}" ${readonly ? "" : `draggable="true"`}>
      <div class="hito-compact-row ${h.estado === "Cerrado" ? "done" : ""}">
        <div class="hito-compact-top">
          ${readonly ? "" : `<span class="hito-drag-handle" title="Arrastrar para reordenar" aria-hidden="true">${icon("reordenar", 14)}</span>`}
          <div class="hito-compact-main">
            <span class="hito-compact-nombre" title="${escHtml(h.nombre)}">${escHtml(h.nombre)}</span>
            ${h.expediente ? `
            <span class="hito-gde-tag" title="Expediente GDE del hito">
              <span class="hito-gde-num">${escHtml(h.expediente)}</span>
              <a href="#" class="gde-link hito-gde-badge" data-gde-open="${escHtml(h.expediente)}">GDE</a>
            </span>` : ""}
          </div>
          <div class="hito-compact-side">
            ${respAvatarHtml(h.responsable || tema.responsable)}
            ${badge(h.estado)}
            ${puedeEditar() && !readonly ? `<button type="button" class="hito-comment-btn" data-hito-comment="${h.id}" title="Comentar en este hito">${icon("comentario", 15)}</button>` : ""}
            ${readonly ? "" : `
            <div class="hito-actions">
              ${puedeEditar() ? `<button type="button" data-task-edit-hito="${h.id}" title="Editar" aria-expanded="false">${icon("lapiz", 14)}</button>` : ""}
              ${puedeEliminar() ? `<button type="button" class="danger" data-task-delete-hito="${h.id}" title="Eliminar">${icon("papelera", 14)}</button>` : ""}
            </div>`}
          </div>
        </div>
        <div class="hito-compact-meta">
          ${hitoPredecesorChipHtml(h, tema.hitos)}
          ${hitoAlertBadgesHtml(h)}
          <span class="hito-fecha-rango">${fmtDateNice(h.fechaInicio)} → ${fmtDateNice(h.fechaLimite)}</span>
          ${diasRestantesBadge(h.fechaLimite, h.estado === "Cerrado" ? h.fechaCierre : null)}
        </div>
      </div>
      <div class="hito-edit-panel-wrap hidden" id="hitoPanelWrap-${h.id}"></div>
    </div>`).join("");
}

// =========================================================
// Panel de edicion expandible por fila de hito (predecesor, tipo de vinculo,
// modo de fecha, duracion, responsable propio/heredado, expediente).
// Reemplaza al viejo modal chico para la edicion desde el tab Hitos.
function buildHitoEditPanelHtml(tema, hito) {
  const otrosHitos = tema.hitos.filter((h) => h.id !== hito.id);
  const predOpts = `<option value="">Ninguno</option>` + otrosHitos.map((h) =>
    `<option value="${h.id}" ${hito.predecesorId === h.id ? "selected" : ""}>${escHtml(h.nombre)}</option>`
  ).join("");

  const tienePredecesor = Boolean(hito.predecesorId);
  const tipoActual = hito.tipoVinculo || "FC";
  // Solo el codigo en la opcion (no "FC — Fin-Comienzo") -- el label largo
  // hacia que el desplegable nativo del <select> se abriera mucho mas ancho
  // que el propio campo. El nombre completo se explica en el texto de ayuda
  // de abajo (TIPO_VINCULO_INFO[...].ayuda), no hace falta repetirlo aca.
  const tipoOpts = ["FC", "CC", "FF", "CF"].map((t) =>
    `<option value="${t}" ${tipoActual === t ? "selected" : ""}>${t}</option>`
  ).join("");

  const modoFecha = tienePredecesor ? (hito.modoFecha || "fecha") : "fecha";

  // Congelado: cerrar (o archivar) el TEMA bloquea todo (la reapertura vive
  // un nivel mas arriba, no en este panel); cerrar el HITO bloquea todo menos
  // su propio Estado (la unica salida es volver a un estado anterior desde
  // aca mismo).
  const temaCerrado = esTemaFinalizado(tema);
  const hitoCerrado = hito.estado === "Cerrado";
  const dAll = (temaCerrado || hitoCerrado) ? "disabled" : "";
  const dEstado = temaCerrado ? "disabled" : "";
  const frozenClass = temaCerrado ? "frozen-tema" : (hitoCerrado ? "frozen-hito" : "");

  const duracionActual = Number(hito.duracionPropia) || 0;
  const finActual = hito.fechaManual || hito.fechaLimite || fmtDate(new Date());
  const inicioActual = sumarDias(finActual, -duracionActual);
  const tieneRestriccion = Boolean(hito.fechaMinima);
  const statusToken = `var(--${badgeClass(hito.estado).slice(2)})`;

  const expedienteActual = hito.expediente || "";

  // Campo compartido por los dos modos (fecha/dias) -- una sola instancia real
  // en el DOM para no repetir data-field="duracionPropia" (el save leia solo
  // una copia segun el orden del DOM, bug ya resuelto antes). Se ubica en el
  // slot del modo actual al construir el HTML; wireHitoEditPanel la reubica
  // fisicamente (moveDuracionASlot) cuando el usuario cambia de modo.
  const duracionFieldHtml = `<label>Duración (d)<input type="number" data-field="duracionPropia" value="${hito.duracionPropia ?? 4}" min="1" step="1" ${dAll} /></label>`;

  return `
    <div class="hito-edit-panel ${frozenClass}">
      <div class="hito-panel-topbar">
        <div class="hito-panel-topbar-actions">
          <button type="button" class="ghost" id="hitoPanelCancelBtn-${hito.id}">Cancelar</button>
          <button type="button" class="primary" id="hitoPanelSaveBtn-${hito.id}" ${dEstado}>Guardar</button>
        </div>
      </div>

      ${temaCerrado ? `<div class="hito-panel-frozen-banner red">${icon("candado", 14)} Este tema está ${tema.esArchivado ? "archivado" : "cerrado"}. Ningún hito dentro se puede editar hasta reabrirlo — cambiá el estado del tema, no el del hito.</div>` : ""}
      ${!temaCerrado && hitoCerrado ? `<div class="hito-panel-frozen-banner amber">${icon("candado", 14)} Este hito está cerrado: ningún campo se puede editar. Cambiá el Estado a uno anterior para volver a editarlo.</div>` : ""}
      ${hito.__critico ? `<div class="hito-panel-critico-banner">${icon("alerta", 14)} <strong>Crítico:</strong> aun en el mejor escenario no se llega a "${escHtml(hito.__critico.hitoObjetivoNombre)}" (${fmtDateNice(hito.__critico.fechaComprometida)}) — se excede por ${hito.__critico.excesoDias}d.</div>` : ""}
      <div id="hitoPanelError-${hito.id}" class="hito-panel-error hidden"></div>

      <div class="hito-panel-row-tight">
        <label>Nombre<input data-field="nombre" value="${escHtml(hito.nombre)}" required ${dAll} /></label>
        <label>Estado
          <span class="hito-panel-status-select">
            <span class="hito-panel-status-dot" id="hitoPanelStatusDot-${hito.id}" style="background:${statusToken}"></span>
            <select data-field="estado" ${dEstado}>${STATES.map((s) => `<option ${hito.estado === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </span>
        </label>
      </div>

      <div class="hito-panel-row-tight">
        <label>Predecesor<select id="hitoPanelPredecesor-${hito.id}" ${dAll}>${predOpts}</select></label>
        <label>Tipo de vínculo<select id="hitoPanelTipo-${hito.id}" ${tienePredecesor ? dAll : "disabled"}>${tipoOpts}</select></label>
      </div>
      <p class="hito-panel-help" id="hitoPanelTipoAyuda-${hito.id}">${tienePredecesor ? TIPO_VINCULO_INFO[tipoActual].ayuda : "Elegí un predecesor para habilitar el tipo de vínculo."}</p>

      <div class="hito-panel-modo-toggle" role="group" aria-label="Modo de fecha">
        <button type="button" class="hito-modo-btn ${modoFecha === "fecha" ? "active" : ""}" data-hito-modo="fecha" ${tienePredecesor ? "disabled" : dAll}>Fecha específica</button>
        <button type="button" class="hito-modo-btn ${modoFecha === "dias" ? "active" : ""}" data-hito-modo="dias" ${tienePredecesor ? dAll : "disabled"}>Desfasaje (días)</button>
      </div>
      <input type="hidden" id="hitoPanelModoFecha-${hito.id}" value="${modoFecha}" />

      <div id="hitoPanelCampoFecha-${hito.id}" class="${modoFecha === "fecha" ? "" : "hidden"}">
        ${!tienePredecesor ? `
          <div class="hito-panel-modo-toggle hito-panel-submodo" role="group" aria-label="Como cargar la fecha" id="hitoPanelSubmodo-${hito.id}">
            <button type="button" class="hito-modo-btn active" data-hito-submodo="rango" ${dAll}>Por fechas de inicio y fin</button>
            <button type="button" class="hito-modo-btn" data-hito-submodo="duracion" ${dAll}>Por duración en días</button>
          </div>
          <div class="hito-panel-grid-3col">
            <label>Inicio<input type="date" id="hitoPanelInicioAux-${hito.id}" value="${inicioActual}" ${dAll} /></label>
            <label>Vencimiento<input type="date" data-field="fechaManual" value="${finActual}" ${dAll} /></label>
            <div id="hitoPanelDuracionSlotFecha-${hito.id}">${modoFecha === "fecha" ? duracionFieldHtml : ""}</div>
          </div>
        ` : `
          <p class="hito-panel-help">Este hito tiene predecesor y fecha fija — una combinación que ya no se carga desde acá. Pasalo a Desfasaje (días) o quitá el predecesor para poder editarlo.</p>
          <label>Fecha<input type="date" data-field="fechaManual" value="${hito.fechaManual || hito.fechaLimite || ""}" ${dAll} /></label>
        `}
      </div>
      <div id="hitoPanelCampoDesfasaje-${hito.id}" class="${modoFecha === "dias" ? "" : "hidden"}">
        <div class="hito-panel-grid-2col">
          <label>Desfasaje (d)<input type="number" data-field="desfasajeDias" value="${hito.desfasajeDias ?? 0}" step="1" ${dAll} /></label>
          <div id="hitoPanelDuracionSlotDesfasaje-${hito.id}">${modoFecha === "dias" ? duracionFieldHtml : ""}</div>
        </div>
        <div id="hitoPanelRestriccionBlock-${hito.id}">
          <button type="button" class="hito-panel-link-btn ${tieneRestriccion ? "hidden" : ""}" id="hitoPanelRestriccionToggle-${hito.id}" ${dAll}>+ Agregar restricción de fecha mínima</button>
          <div id="hitoPanelRestriccionField-${hito.id}" class="${tieneRestriccion ? "" : "hidden"}">
            <label>No arrancar antes de<input type="date" id="hitoPanelFechaMinima-${hito.id}" value="${hito.fechaMinima || ""}" ${dAll} /></label>
            <p class="hito-panel-help">Si el predecesor termina antes de esta fecha, el inicio se pospone hasta acá. No reemplaza el desfasaje, es un piso que se suma por encima.</p>
          </div>
        </div>
      </div>
      <div class="hito-panel-readout">${icon("reloj", 14)} Inicio ${fmtDateNice(hito.fechaInicio)} → Vencimiento ${fmtDateNice(hito.fechaLimite)} · ${duracionActual} día${duracionActual === 1 ? "" : "s"}</div>

      <div class="hito-panel-resp-row" id="hitoPanelRespWrap-${hito.id}">
        <div class="resp-chips" id="hitoPanelRespChips-${hito.id}"></div>
        ${buildRespDropdown(hito.responsable || tema.responsable || "", { compact: true })}
      </div>

      <input type="text" class="hito-panel-expediente-input" data-field="expediente" value="${escHtml(expedienteActual)}" placeholder="Número de expediente" ${dAll} />
    </div>`;
}

function closeAllHitoEditPanels(exceptHitoId) {
  document.querySelectorAll(".hito-edit-panel-wrap").forEach((wrap) => {
    if (wrap.id !== `hitoPanelWrap-${exceptHitoId}`) {
      wrap.innerHTML = "";
      wrap.classList.add("hidden");
      wrap.closest(".hito-item")?.classList.remove("editing");
    }
  });
  document.querySelectorAll("[data-task-edit-hito]").forEach((btn) => {
    if (btn.dataset.taskEditHito !== exceptHitoId) btn.setAttribute("aria-expanded", "false");
  });
}

function toggleHitoEditPanel(tema, hitoId, refreshCallback) {
  const wrap = document.getElementById(`hitoPanelWrap-${hitoId}`);
  if (!wrap) return;
  const btn = document.querySelector(`[data-task-edit-hito="${hitoId}"]`);
  const yaAbierto = !wrap.classList.contains("hidden") && wrap.innerHTML.trim() !== "";
  closeAllHitoEditPanels(hitoId);
  if (yaAbierto) {
    wrap.innerHTML = "";
    wrap.classList.add("hidden");
    wrap.closest(".hito-item")?.classList.remove("editing");
    btn?.setAttribute("aria-expanded", "false");
    return;
  }
  const hito = tema.hitos.find((h) => h.id === hitoId);
  if (!hito) return;
  wrap.innerHTML = buildHitoEditPanelHtml(tema, hito);
  wrap.classList.remove("hidden");
  wrap.closest(".hito-item")?.classList.add("editing");
  btn?.setAttribute("aria-expanded", "true");
  wireHitoEditPanel(tema, hito, wrap, refreshCallback);
}

function wireHitoEditPanel(tema, hito, panelWrap, refreshCallback) {
  initRespDropdowns(panelWrap);

  // Responsable: chips removibles sobre el mismo checkbox-dropdown
  // multi-select que ya usan temas/expedientes (buildRespDropdown) -- sin
  // cambio de esquema, solo una capa de render nueva sobre resp_cb. Sin
  // checkbox de "usar el de la tarea": el valor por defecto (tema.responsable)
  // ya viene precargado como seleccion inicial (ver buildHitoEditPanelHtml) --
  // quitar el chip deja el hito sin responsable, sin ningun estado intermedio
  // de "herencia" que sincronizar.
  const respWrap = document.getElementById(`hitoPanelRespWrap-${hito.id}`);
  const respChipsEl = document.getElementById(`hitoPanelRespChips-${hito.id}`);
  function renderRespChips() {
    const checked = [...respWrap.querySelectorAll('[name="resp_cb"]:checked')].map((cb) => cb.value);
    respChipsEl.innerHTML = checked.map((nombre) => {
      const idx = state.responsables.findIndex((r) => [r.nombre, r.apellido].filter(Boolean).join(" ") === nombre);
      const color = RESP_PALETTE[(idx >= 0 ? idx : parseInt(simpleHash(nombre), 10) || 0) % RESP_PALETTE.length];
      return `<span class="resp-chip"><span class="resp-chip-dot" style="background:${color}"></span>${escHtml(nombre)}<button type="button" class="resp-chip-remove" data-resp-chip-remove="${escHtml(nombre)}" aria-label="Quitar responsable">${icon("cerrar", 10)}</button></span>`;
    }).join("") || `<span class="resp-chip-empty">Todavía no asignaste a nadie.</span>`;
    respChipsEl.querySelectorAll("[data-resp-chip-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cb = [...respWrap.querySelectorAll('[name="resp_cb"]')].find((c) => c.value === btn.dataset.respChipRemove);
        if (cb) { cb.checked = false; }
        renderRespChips();
      });
    });
  }
  respWrap.addEventListener("change", (e) => { if (e.target.name === "resp_cb") renderRespChips(); });
  renderRespChips();

  const predecesorSelect = document.getElementById(`hitoPanelPredecesor-${hito.id}`);
  const tipoSelect = document.getElementById(`hitoPanelTipo-${hito.id}`);
  const tipoAyuda = document.getElementById(`hitoPanelTipoAyuda-${hito.id}`);
  const modoHidden = document.getElementById(`hitoPanelModoFecha-${hito.id}`);
  const campoFecha = document.getElementById(`hitoPanelCampoFecha-${hito.id}`);
  const campoDesfasaje = document.getElementById(`hitoPanelCampoDesfasaje-${hito.id}`);
  const restriccionBlock = document.getElementById(`hitoPanelRestriccionBlock-${hito.id}`);
  const modoBtns = panelWrap.querySelectorAll("[data-hito-modo]");
  const errorBox = document.getElementById(`hitoPanelError-${hito.id}`);
  const duracionSlotFecha = document.getElementById(`hitoPanelDuracionSlotFecha-${hito.id}`);
  const duracionSlotDesfasaje = document.getElementById(`hitoPanelDuracionSlotDesfasaje-${hito.id}`);

  // "Duracion propia" es un unico input compartido por los dos modos (ver
  // buildHitoEditPanelHtml) -- al cambiar de modo se reubica fisicamente en
  // el slot del modo activo en vez de duplicarlo.
  function moverDuracionASlot(modo) {
    const input = panelWrap.querySelector('[data-field="duracionPropia"]');
    const label = input?.closest("label");
    const target = modo === "fecha" ? duracionSlotFecha : duracionSlotDesfasaje;
    if (label && target && label.parentElement !== target) target.appendChild(label);
    // En modo Desfasaje la duracion siempre es editable -- si el hito
    // arranco sin predecesor (sub-modo "por fechas", donde el campo queda
    // de solo lectura porque se autocalcula) y recien ahi se le agrega un
    // predecesor, ese readOnly no debe sobrevivir al pasar a Desfasaje.
    if (modo === "dias" && input) input.readOnly = false;
  }

  function limpiarError() { errorBox.classList.add("hidden"); errorBox.textContent = ""; }

  function actualizarDisponibilidadPredecesor() {
    const tienePred = Boolean(predecesorSelect.value);
    tipoSelect.disabled = !tienePred;
    // Con predecesor, "Fecha especifica" ya no es una opcion valida (solo
    // Desfasaje) -- sin predecesor es al reves, es el unico modo posible.
    modoBtns.forEach((b) => {
      if (b.dataset.hitoModo === "dias") b.disabled = !tienePred;
      if (b.dataset.hitoModo === "fecha") b.disabled = tienePred;
    });
    if (!tienePred) {
      modoHidden.value = "fecha";
      modoBtns.forEach((b) => b.classList.toggle("active", b.dataset.hitoModo === "fecha"));
      campoFecha.classList.remove("hidden");
      campoDesfasaje.classList.add("hidden");
      restriccionBlock.classList.add("hidden");
      moverDuracionASlot("fecha");
    } else if (modoHidden.value === "fecha") {
      // Predecesor recien agregado sobre un hito que estaba en "fecha" (sin
      // predecesor siempre es fecha) -- pasa a Desfasaje automatico.
      modoHidden.value = "dias";
      modoBtns.forEach((b) => b.classList.toggle("active", b.dataset.hitoModo === "dias"));
      campoFecha.classList.add("hidden");
      campoDesfasaje.classList.remove("hidden");
      moverDuracionASlot("dias");
    }
    tipoAyuda.textContent = tienePred
      ? TIPO_VINCULO_INFO[tipoSelect.value || "FC"].ayuda
      : "Elegí un predecesor para habilitar el tipo de vínculo.";
    limpiarError();
  }
  predecesorSelect.addEventListener("change", actualizarDisponibilidadPredecesor);
  tipoSelect.addEventListener("change", () => {
    tipoAyuda.textContent = TIPO_VINCULO_INFO[tipoSelect.value]?.ayuda || "";
  });

  modoBtns.forEach((b) => b.addEventListener("click", () => {
    if (b.disabled) return;
    modoHidden.value = b.dataset.hitoModo;
    modoBtns.forEach((x) => x.classList.toggle("active", x === b));
    campoFecha.classList.toggle("hidden", b.dataset.hitoModo !== "fecha");
    campoDesfasaje.classList.toggle("hidden", b.dataset.hitoModo !== "dias");
    restriccionBlock.classList.toggle("hidden", b.dataset.hitoModo !== "dias");
    moverDuracionASlot(b.dataset.hitoModo);
  }));

  // Estado + punto de color: reusa el mismo mapeo que badgeClass(), sin
  // inventar una paleta nueva para el panel.
  const estadoSelect = panelWrap.querySelector('[data-field="estado"]');
  const estadoDot = document.getElementById(`hitoPanelStatusDot-${hito.id}`);
  estadoSelect?.addEventListener("change", () => {
    estadoDot.style.background = `var(--${badgeClass(estadoSelect.value).slice(2)})`;
  });

  // Sub-modo "por fechas de inicio y fin" / "por duracion": capa de UI
  // pura sobre fechaManual/duracionPropia (sin campos nuevos ni cambio de
  // esquema) -- Inicio es un input auxiliar, nunca se lee al guardar.
  const inicioAux = document.getElementById(`hitoPanelInicioAux-${hito.id}`);
  const submodoWrap = document.getElementById(`hitoPanelSubmodo-${hito.id}`);
  if (inicioAux && submodoWrap) {
    const fechaManualInput = panelWrap.querySelector('[data-field="fechaManual"]');
    const duracionInput = panelWrap.querySelector('[data-field="duracionPropia"]');
    let submodo = "rango";
    function syncSubmodo() {
      duracionInput.readOnly = submodo === "rango";
      fechaManualInput.readOnly = submodo === "duracion";
    }
    function recomputar() {
      if (!inicioAux.value) return;
      if (submodo === "rango") {
        if (fechaManualInput.value) duracionInput.value = Math.max(1, daysBetween(inicioAux.value, fechaManualInput.value) || 1);
      } else {
        fechaManualInput.value = sumarDias(inicioAux.value, parseInt(duracionInput.value, 10) || 1);
      }
    }
    submodoWrap.querySelectorAll("[data-hito-submodo]").forEach((b) => b.addEventListener("click", () => {
      if (b.disabled) return;
      submodo = b.dataset.hitoSubmodo;
      submodoWrap.querySelectorAll("[data-hito-submodo]").forEach((x) => x.classList.toggle("active", x === b));
      syncSubmodo();
      recomputar();
    }));
    inicioAux.addEventListener("input", recomputar);
    fechaManualInput.addEventListener("input", () => { if (submodo === "rango") recomputar(); });
    duracionInput.addEventListener("input", () => { if (submodo === "duracion") recomputar(); });
    syncSubmodo();
  }

  // Restriccion "no arrancar antes de": detras de un link, colapsada salvo
  // que ya tenga valor cargado.
  const restriccionToggleBtn = document.getElementById(`hitoPanelRestriccionToggle-${hito.id}`);
  const restriccionField = document.getElementById(`hitoPanelRestriccionField-${hito.id}`);
  restriccionToggleBtn?.addEventListener("click", () => {
    restriccionToggleBtn.classList.add("hidden");
    restriccionField.classList.remove("hidden");
  });

  document.getElementById(`hitoPanelCancelBtn-${hito.id}`).addEventListener("click", () => {
    toggleHitoEditPanel(tema, hito.id, refreshCallback);
  });

  // El panel vive anidado dentro de <form id="taskForm"> (el modal del
  // tema). Enter en un input de texto dispara el submit implicito de ESE
  // form, no de este panel -- sin este guard, guardaria el tema entero
  // (y con el bug de nombres duplicados de abajo, pisaba su titulo).
  panelWrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") e.preventDefault();
  });

  document.getElementById(`hitoPanelSaveBtn-${hito.id}`).addEventListener("click", async () => {
    const nombre = panelWrap.querySelector('[data-field="nombre"]').value.trim();
    if (!nombre) { showToast("El nombre del hito es requerido"); return; }

    const resp = getSelectedResp(panelWrap);

    const predecesorId = predecesorSelect.value || null;
    if (predecesorId && predecesorGeneraCiclo(tema.hitos, hito.id, predecesorId)) {
      errorBox.textContent = "Esa dependencia genera un ciclo: el hito elegido depende (directa o indirectamente) de este mismo hito. Elegí otro predecesor.";
      errorBox.classList.remove("hidden");
      return;
    }

    const estado = panelWrap.querySelector('[data-field="estado"]').value;
    const modoFecha = predecesorId ? modoHidden.value : "fecha";
    // Con predecesor, "fecha especifica" ya no es una combinacion valida
    // (ver actualizarDisponibilidadPredecesor) -- esto solo puede pasar si
    // el hito ya tenia esa combinacion guardada de antes (legacy) y el
    // usuario no la toco: bloquear el guardado en vez de convertirla en
    // silencio a un desfasaje que nunca configuro.
    if (predecesorId && modoFecha === "fecha") {
      errorBox.textContent = "Con predecesor, el modo debe ser Desfasaje (días) — pasalo a Desfasaje o quitá el predecesor para poder guardar.";
      errorBox.classList.remove("hidden");
      return;
    }
    const fechaManual = panelWrap.querySelector('[data-field="fechaManual"]')?.value || "";
    if (modoFecha === "fecha" && !fechaManual) { showToast("Completá la fecha"); return; }
    const desfasajeDiasRaw = panelWrap.querySelector('[data-field="desfasajeDias"]')?.value;
    const duracionPropiaRaw = panelWrap.querySelector('[data-field="duracionPropia"]')?.value;
    const fechaMinimaInput = document.getElementById(`hitoPanelFechaMinima-${hito.id}`);
    const expediente = panelWrap.querySelector('[data-field="expediente"]').value.trim();

    const fechasAntes = new Map(tema.hitos.map((h) => [h.id, `${h.fechaInicio}|${h.fechaLimite}`]));
    const snapshotAntes = new Map(tema.hitos.map((h) => [h.id, { fechaInicio: h.fechaInicio, fechaLimite: h.fechaLimite }]));

    Object.assign(hito, {
      nombre, estado, expediente,
      responsable: resp,
      predecesorId,
      tipoVinculo: predecesorId ? (tipoSelect.value || "FC") : null,
      modoFecha,
      desfasajeDias: predecesorId && modoFecha === "dias" ? (parseInt(desfasajeDiasRaw, 10) || 0) : null,
      fechaManual: modoFecha === "fecha" ? fechaManual : "",
      duracionPropia: Math.max(1, parseInt(duracionPropiaRaw, 10) || 4),
      fechaMinima: predecesorId && modoFecha === "dias" ? (fechaMinimaInput?.value || null) : null
    });

    if (hito.estado === "Cerrado") {
      if (!hito.fechaCierre) hito.fechaCierre = fmtDate(new Date());
    } else if (hito.fechaCierre) {
      hito.fechaCierre = "";
    }

    calcularCascadaHitos(tema.hitos);
    propagarCascadaPorDelta(tema.hitos, snapshotAntes, hito.id);
    calcularCascadaHitos(tema.hitos);
    const cambiados = tema.hitos.filter((h) => h.id === hito.id || fechasAntes.get(h.id) !== `${h.fechaInicio}|${h.fechaLimite}`);

    const saveBtn = document.getElementById(`hitoPanelSaveBtn-${hito.id}`);
    if (saveBtn) saveBtn.disabled = true;
    if (isPersistedTema(tema)) {
      const ok = await withBusy(async () => {
        for (const h of cambiados) await dataApi.updateHito(h.id, h);
        await dataApi.logActivity(tema.id, `Hito ${hito.id} editado`, { hitoId: hito.id });
      });
      if (saveBtn) saveBtn.disabled = false;
      if (!ok) return;
    }
    tema.historial.push({ event: `Hito ${hito.id} editado`, at: fmtDate(new Date()), by: activeUserName() });
    tema.ultimaActualizacion = fmtDate(new Date());
    await sincronizarFechaTema(tema);
    renderAll();
    refreshCallback();
  });
}

// =========================================================
// Task modal — Tab "Tarea"
// =========================================================
// snapshot/restore: solo los campos que vive el tab "Tarea" (no hitos/documentos/
// comentarios, que ya se persisten al toque y no participan de Cancelar).
const TAREA_FIELDS = ["nombre", "solicitante", "prioridad", "responsable", "expediente", "gde", "fechaInicio", "fechaLimite", "descripcion", "privado", "estado", "usaHitos"];

function snapshotTareaFields(draft) {
  const snap = {};
  TAREA_FIELDS.forEach((f) => { snap[f] = draft[f]; });
  snap.etiquetas = (draft.etiquetas || []).map((et) => ({ ...et }));
  return snap;
}

function restoreTareaFields(draft, snap) {
  Object.assign(draft, snap);
  draft.etiquetas = (snap.etiquetas || []).map((et) => ({ ...et }));
}

// Fase 3: General/Hitos/Gantt viven juntos en una unica seccion (no tabs
// separadas entre si). El expediente GDE se muda a su propia solapa de
// accesorio condicional (buildExpedienteTabHtml).
// Etiquetas: bloque siempre visible (no va dentro de ningun acordeon, ver
// mockup v2.5), separado del titulo que ahora vive en el header del modal.
function buildEtiquetasBlockHtml(draft, mode) {
  const editable = mode === "edit";
  const etiquetasChips = (draft.etiquetas || []).map((et, i) => etiquetaChipHtml(et, editable ? { removable: true, index: i } : {})).join("");
  return `
    <div class="task-section">
      <div class="etiquetas-field">
        <span class="etiquetas-field-label">Etiquetas</span>
        <div class="etiquetas-row" id="taskEtiquetasRow">
          <div class="etiquetas-chips" id="taskEtiquetasChips">${etiquetasChips || (editable ? "" : `<span style="color:var(--muted);font-size:12.5px">-</span>`)}</div>
          ${editable ? `<button type="button" class="etiqueta-add-btn" id="taskEtiquetaAddBtn" title="Agregar etiqueta">+</button>
          <div class="etiqueta-popover hidden" id="taskEtiquetaPopover"></div>` : ""}
        </div>
      </div>
    </div>`;
}

// Persistencia de acordeones abiertos/cerrados (Datos/Gantt — Hitos no usa
// esta funcion, ver wireAccordionToggle), mismo patron que feedPanelVisible:
// prefijo "sgtemas_", string "1"/"0" en localStorage, default segun
// defaultOpen. Se lee directo de localStorage (no en una variable de modulo)
// porque el bloque Hitos+Gantt se re-renderiza aparte (ver
// refreshTaskGeneralPane) y necesita el mismo estado sin sincronizar dos
// fuentes de verdad.
function isAccordionOpen(key, defaultOpen = true) {
  const stored = localStorage.getItem(`sgtemas_acc_${key}`);
  if (stored === null) return defaultOpen;
  return stored !== "0";
}
function setAccordionOpen(key, open) {
  localStorage.setItem(`sgtemas_acc_${key}`, open ? "1" : "0");
}
function accordionHeadHtml(key, iconName, label, metaText) {
  return `
    <button type="button" class="task-accordion-head" data-accordion-head="${key}">
      <span class="task-accordion-icon">${icon(iconName, 18)}</span>
      <span class="task-accordion-label mono">${escHtml(label)}</span>
      ${metaText ? `<span class="task-accordion-meta mono">${escHtml(metaText)}</span>` : ""}
      <span class="task-accordion-chev">${icon("chevronAbajo", 16)}</span>
    </button>`;
}
// Anima el alto del cuerpo del acordeon (excepcion documentada a la regla de
// "nunca animar width/height"): se mide scrollHeight y se anima ese valor en
// px, porque CSS no puede transicionar hacia/desde height:auto. Con
// prefers-reduced-motion se salta la animacion y se aplica el estado final
// de una vez.
function animateAccordionToggle(accEl, bodyEl, opening) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  bodyEl.removeEventListener("transitionend", bodyEl.__accTransEnd || (() => {}));
  if (reduce) {
    accEl.classList.toggle("open", opening);
    bodyEl.style.height = "";
    return;
  }
  if (opening) {
    accEl.classList.add("open");
    const target = bodyEl.scrollHeight;
    bodyEl.style.height = "0px";
    requestAnimationFrame(() => { bodyEl.style.height = target + "px"; });
    const onEnd = (e) => {
      if (e.target !== bodyEl || e.propertyName !== "height") return;
      bodyEl.style.height = "auto";
      bodyEl.removeEventListener("transitionend", onEnd);
    };
    bodyEl.__accTransEnd = onEnd;
    bodyEl.addEventListener("transitionend", onEnd);
  } else {
    const current = bodyEl.scrollHeight;
    bodyEl.style.height = current + "px";
    requestAnimationFrame(() => { bodyEl.style.height = "0px"; });
    const onEnd = (e) => {
      if (e.target !== bodyEl || e.propertyName !== "height") return;
      accEl.classList.remove("open");
      bodyEl.style.height = "";
      bodyEl.removeEventListener("transitionend", onEnd);
    };
    bodyEl.__accTransEnd = onEnd;
    bodyEl.addEventListener("transitionend", onEnd);
  }
}
// Se re-cablea cada vez que se pinta el acordeon (render completo o refresh
// puntual de #taskHitosGanttWrap) — busca dentro de todo el form, no solo un
// wrapper, porque Datos vive afuera del bloque que se refresca con los hitos.
function wireAccordionToggle(key) {
  const accEl = els.taskForm.querySelector(`.task-accordion[data-accordion="${key}"]`);
  if (!accEl) return;
  const head = accEl.querySelector(".task-accordion-head");
  const body = accEl.querySelector(".task-accordion-body");
  if (!head || !body) return;
  head.addEventListener("click", () => {
    const opening = !accEl.classList.contains("open");
    // Hitos es el contenido principal del tema: se puede colapsar para esta
    // vista, pero no se persiste — al reabrir el modal (mismo u otro tema)
    // vuelve a abrir por defecto, a diferencia de Datos/Gantt.
    if (key !== "hitos") setAccordionOpen(key, opening);
    animateAccordionToggle(accEl, body, opening);
  });
}

function buildDatosFieldsHtml(draft, mode) {
  const editable = mode === "edit";

  const respField = editable
    ? buildRespSelector(draft.responsable || state.config.currentUser)
    : `<label>Responsable<div class="task-view-value">${respDisplay(draft.responsable)}</div></label>`;

  const prioridadField = editable
    ? `<label>Prioridad<select name="prioridad">${["Alta","Media","Baja"].map((x) => `<option ${(draft.prioridad || "Media") === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>`
    : `<label>Prioridad<div class="task-view-value"><span class="prio prio-${(draft.prioridad || "media").toLowerCase()}">${draft.prioridad || "Media"}</span></div></label>`;

  const solicitanteField = editable
    ? `<label>Solicitante<input name="solicitante" value="${escHtml(draft.solicitante || "")}" /></label>`
    : `<label>Solicitante<div class="task-view-value">${escHtml(draft.solicitante || "-")}</div></label>`;

  const provinciaField = editable
    ? `<label>Provincia<input name="provincia" value="${escHtml(draft.provincia || "")}" /></label>`
    : `<label>Provincia<div class="task-view-value">${escHtml(draft.provincia || "-")}</div></label>`;

  const municipioField = editable
    ? `<label>Municipio<input name="municipio" value="${escHtml(draft.municipio || "")}" /></label>`
    : `<label>Municipio<div class="task-view-value">${escHtml(draft.municipio || "-")}</div></label>`;

  const inicioField = editable
    ? `<label>Inicio<input type="date" name="fechaInicio" value="${draft.fechaInicio || ""}" /></label>`
    : `<label>Inicio<div class="task-view-value">${fmtDateNice(draft.fechaInicio)}</div></label>`;

  const vencimientoField = editable
    ? `<label>Vencimiento<input type="date" name="fechaLimite" id="taskFechaLimiteInput" value="${draft.fechaLimite || ""}" ${fechaLimiteDesdeHitos(draft) ? 'readonly class="fecha-desde-hitos" title="Se toma de la fecha del ultimo hito"' : ""} /></label>`
    : `<label>Vencimiento<div class="task-view-value">${fmtDateNice(draft.fechaLimite)}${fechaLimiteDesdeHitos(draft) ? ` <span class="fecha-desde-hitos-hint">(último hito)</span>` : ""}</div></label>`;

  const diasField = `<label>Días restantes<div class="task-view-value">${diasRestantesBadge(draft.fechaLimite || "", esTemaFinalizado(draft) ? draft.fechaCierre : null, editable ? "taskDiasBadge" : undefined)}</div></label>`;

  const descripcionField = editable
    ? `<label class="task-datos-ancho">Descripción<textarea name="descripcion">${escHtml(draft.descripcion || "")}</textarea></label>`
    : `<label class="task-datos-ancho">Descripción<div class="task-view-value" style="white-space:pre-wrap">${draft.descripcion ? escHtml(draft.descripcion) : "-"}</div></label>`;

  // "descripcion" vuelve a mostrarse: es una columna editable de la pestaña
  // Tabla. La privacidad vive en el boton candado del header (ver
  // lockButtonHtml), reemplazando el viejo checkbox de aca.
  return `
    <div class="task-datos-grid">
      ${respField}
      ${prioridadField}
      ${solicitanteField}
      ${provinciaField}
      ${municipioField}
      <div></div>
      ${inicioField}
      ${vencimientoField}
      ${diasField}
      ${descripcionField}
    </div>
  `;
}

function wireGeneralTabEvents(draft, mode) {
  if (mode !== "edit") return;

  initRespDropdowns(els.taskForm);

  const nombreInput = document.getElementById("taskNombreInput");
  if (nombreInput) {
    autoResizeTextarea(nombreInput);
    nombreInput.addEventListener("input", () => autoResizeTextarea(nombreInput));
  }
  document.getElementById("taskTitleFocusBtn")?.addEventListener("click", () => {
    nombreInput?.focus();
    nombreInput?.select();
  });

  const privadoBtn = document.getElementById("taskPrivadoBtn");
  const privadoInput = document.getElementById("taskPrivadoInput");
  if (privadoBtn && privadoInput) {
    privadoBtn.addEventListener("click", () => {
      const nowLocked = privadoInput.value !== "1";
      privadoInput.value = nowLocked ? "1" : "";
      privadoBtn.classList.toggle("locked", nowLocked);
      privadoBtn.innerHTML = icon(nowLocked ? "candado" : "candadoAbierto", 16);
      privadoBtn.title = nowLocked ? "Privado — clic para hacer publico" : "Publico — clic para hacer privado";
    });
  }

  const estadoSelect = els.taskForm.querySelector('[name="estado"]');
  const getFechaCierre = () => {
    const currentEstado = estadoSelect ? estadoSelect.value : draft.estado;
    return currentEstado === "Cerrado" ? (draft.fechaCierre || fmtDate(new Date())) : null;
  };
  const updateDiasBadge = wireDiasBadge(document.getElementById("taskFechaLimiteInput"), document.getElementById("taskDiasBadge"), getFechaCierre);
  estadoSelect?.addEventListener("change", () => {
    estadoSelect.dataset.estado = estadoSelect.value;
    updateDiasBadge && updateDiasBadge();
  });
  wireEtiquetasField(draft);
}

// Chips de etiquetas + popover para crear/reusar (dentro del tab "Tarea").
function wireEtiquetasField(draft) {
  draft.etiquetas = draft.etiquetas || [];
  const chipsEl = document.getElementById("taskEtiquetasChips");
  const addBtn = document.getElementById("taskEtiquetaAddBtn");
  const popover = document.getElementById("taskEtiquetaPopover");
  if (!chipsEl || !addBtn || !popover) return;

  function renderChips() {
    chipsEl.innerHTML = draft.etiquetas.map((et, i) => etiquetaChipHtml(et, { removable: true, index: i })).join("");
    chipsEl.querySelectorAll("[data-etiqueta-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.etiquetas.splice(Number(btn.dataset.etiquetaRemove), 1);
        renderChips();
      });
    });
  }
  renderChips();

  function onDocClick(e) {
    if (!popover.contains(e.target) && e.target !== addBtn) closePopover();
  }

  function closePopover() {
    popover.classList.add("hidden");
    popover.innerHTML = "";
    document.removeEventListener("click", onDocClick, true);
  }

  function openPopover() {
    let selectedColor = TAG_COLORS[0].name;
    const existentes = getEtiquetasRegistro().filter((r) => !draft.etiquetas.some((et) => et.nombre === r.nombre));
    popover.innerHTML = `
      <input type="text" id="etiquetaNombreInput" placeholder="Nombre de la etiqueta" />
      <div id="etiquetaColorGrid">${tagColorGridHtml(selectedColor)}</div>
      <button type="button" class="primary etiqueta-crear-btn" id="etiquetaCrearBtn">Crear etiqueta</button>
      ${existentes.length ? `
      <div class="etiqueta-existentes">
        <div class="etiqueta-existentes-title">Etiquetas existentes</div>
        ${existentes.map((r) => `<button type="button" class="etiqueta-existente-item" data-existente-nombre="${escHtml(r.nombre)}" data-existente-color="${r.color}"><span class="etiqueta-swatch-sm" style="background:${resolveTagColor(r.color).bg}"></span>${escHtml(r.nombre)}</button>`).join("")}
      </div>` : ""}
    `;
    popover.classList.remove("hidden");

    const colorGrid = document.getElementById("etiquetaColorGrid");
    function wireColorGridClicks() {
      colorGrid.querySelectorAll("[data-tag-color]").forEach((tile) => {
        tile.addEventListener("click", () => {
          selectedColor = tile.dataset.tagColor;
          colorGrid.innerHTML = tagColorGridHtml(selectedColor);
          wireColorGridClicks();
        });
      });
    }
    wireColorGridClicks();

    document.getElementById("etiquetaCrearBtn").addEventListener("click", async () => {
      const nombre = document.getElementById("etiquetaNombreInput").value.trim();
      if (!nombre) { showToast("El nombre de la etiqueta es requerido"); return; }
      draft.etiquetas.push({ nombre, color: selectedColor });
      renderChips();
      closePopover();
      if (!state.etiquetas.some((e) => e.nombre.toLowerCase() === nombre.toLowerCase())) {
        try {
          const creada = await dataApi.createEtiqueta({ nombre, color: selectedColor, orden: state.etiquetas.length });
          state.etiquetas.push(creada);
        } catch (e) { /* etiqueta duplicada o catalogo no disponible: igual queda guardada en el tema */ }
      }
    });

    popover.querySelectorAll("[data-existente-nombre]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.etiquetas.push({ nombre: btn.dataset.existenteNombre, color: btn.dataset.existenteColor });
        renderChips();
        closePopover();
      });
    });

    setTimeout(() => document.addEventListener("click", onDocClick, true), 0);
  }

  addBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!popover.classList.contains("hidden")) { closePopover(); return; }
    openPopover();
  });
}

// =========================================================
// Task modal — Tab "Hitos"
// =========================================================
// Hitos + Gantt: sub-bloque propio dentro de la seccion General, en su
// propio wrapper (#taskHitosGanttWrap) para poder refrescarlo solo a el
// despues de una mutacion de hitos, sin perder lo que este a medio
// escribir en los campos generales (nombre/descripcion/etc, otro wrapper).
// Interruptor "Este tema usa hitos" (038_temas_usa_hitos.sql): en modo
// edicion se muestra arriba de la seccion; apagado oculta Hitos y Gantt.
// Cambia draft.usaHitos al toque (se persiste con "Guardar cambios", y
// "Cancelar" lo revierte via TAREA_FIELDS). Los hitos existentes no se borran.
function usaHitosToggleHtml(draft, mode) {
  if (mode !== "edit" || !puedeEditar()) return "";
  const on = draft.usaHitos !== false;
  const n = (draft.hitos || []).length;
  return `
    <label class="task-usa-hitos">
      <input type="checkbox" id="taskUsaHitosChk" ${on ? "checked" : ""} />
      <span>Este tema usa hitos</span>
    </label>
    ${!on && n ? `<p class="task-usa-hitos-note">Este tema tiene ${n} hito${n === 1 ? "" : "s"} guardado${n === 1 ? "" : "s"}: quedan ocultos, no se borran.</p>` : ""}`;
}

function buildHitosGanttSectionHtml(draft, mode) {
  const editable = mode === "edit";
  if (draft.usaHitos === false) {
    return usaHitosToggleHtml(draft, mode) || `<p class="task-usa-hitos-note">Este tema no usa hitos.</p>`;
  }
  calcularCascadaHitos(draft.hitos);
  const totalH = draft.hitos.length;
  const doneH = draft.hitos.filter((h) => h.estado === "Cerrado").length;
  return `
    ${usaHitosToggleHtml(draft, mode)}
    <div class="task-accordion open" data-accordion="hitos">
      ${accordionHeadHtml("hitos", "prioridad", "Hitos", totalH > 0 ? `${doneH}/${totalH}` : "")}
      <div class="task-accordion-body"><div class="task-accordion-body-inner">
        <div class="hito-compact-list" id="taskHitosList">${renderHitosCompactList(draft, { readonly: !editable })}</div>
        ${editable && puedeEditar() ? `<button type="button" class="col-add" id="taskAddHitoBtn" style="margin-top:10px">+ Agregar hito</button>` : ""}
        <div id="taskHitoInlineFormWrap"></div>
      </div></div>
    </div>

    <div class="task-accordion ${isAccordionOpen("gantt", false) ? "open" : ""}" data-accordion="gantt">
      ${accordionHeadHtml("gantt", "ganttBarras", "Gantt")}
      <div class="task-accordion-body"><div class="task-accordion-body-inner">
        <div id="taskGanttWrap">${renderMiniGantt(draft)}</div>
      </div></div>
    </div>
  `;
}

function buildGeneralTabHtml(draft, mode) {
  return `
    <div id="taskEtiquetasWrap">${buildEtiquetasBlockHtml(draft, mode)}</div>
    <div class="task-accordion ${isAccordionOpen("datos", false) ? "open" : ""}" data-accordion="datos">
      ${accordionHeadHtml("datos", "lista", "Datos")}
      <div class="task-accordion-body"><div class="task-accordion-body-inner">${buildDatosFieldsHtml(draft, mode)}</div></div>
    </div>
    <div id="taskHitosGanttWrap">${buildHitosGanttSectionHtml(draft, mode)}</div>
  `;
}

// Arrastrar con el mouse (boton apretado) para desplazar el gantt en horizontal,
// ademas del scrollbar fino.
function wireGanttDragScroll(wrap) {
  const scrollEl = wrap.querySelector(".gantt-scroll");
  if (!scrollEl) return;
  let dragging = false;
  let startX = 0;
  let startScrollLeft = 0;

  scrollEl.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true;
    startX = e.clientX;
    startScrollLeft = scrollEl.scrollLeft;
    scrollEl.classList.add("dragging");
    scrollEl.setPointerCapture(e.pointerId);
  });
  scrollEl.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    scrollEl.scrollLeft = startScrollLeft - (e.clientX - startX);
  });
  const stopDrag = () => { dragging = false; scrollEl.classList.remove("dragging"); };
  scrollEl.addEventListener("pointerup", stopDrag);
  scrollEl.addEventListener("pointercancel", stopDrag);
}

function wireGanttZoom(draft) {
  const wrap = document.getElementById("taskGanttWrap");
  if (!wrap) return;
  wrap.querySelectorAll("[data-gantt-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (ganttZoom === btn.dataset.ganttZoom) return;
      ganttZoom = btn.dataset.ganttZoom;
      wrap.innerHTML = renderMiniGantt(draft);
      wireGanttZoom(draft);
    });
  });
  wireGanttDragScroll(wrap);
}

function wireHitosListButtons(draft, mode) {
  document.getElementById("taskUsaHitosChk")?.addEventListener("change", (e) => {
    draft.usaHitos = e.target.checked;
    refreshTaskGeneralPane(draft, mode);
    // Solo el campo (sin persistir): el tema se guarda con "Guardar cambios".
    const f = fechaLimiteDesdeHitos(draft);
    const input = document.getElementById("taskFechaLimiteInput");
    if (input) {
      input.readOnly = Boolean(f);
      input.classList.toggle("fecha-desde-hitos", Boolean(f));
      if (f) { input.value = f; input.dispatchEvent(new Event("input")); }
    }
  });
  const list = document.getElementById("taskHitosList");
  if (!list) return;
  list.querySelectorAll("[data-gde-open]").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openGDE(a.dataset.gdeOpen); });
  });
  list.querySelectorAll("[data-task-edit-hito]").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleHitoEditPanel(draft, btn.dataset.taskEditHito, () => refreshTaskGeneralPane(draft, mode));
    });
  });
  list.querySelectorAll("[data-task-delete-hito]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteHito(draft, btn.dataset.taskDeleteHito, { onSaved: () => refreshTaskGeneralPane(draft, mode) });
    });
  });
  list.querySelectorAll("[data-hito-comment]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const hito = hitoPorId(draft.hitos, btn.dataset.hitoComment);
      if (hito) setHitoCommentContext(hito);
    });
  });
}

// Reordenar hitos a mano arrastrando la fila (mismo patron que el drag&drop
// del kanban de temas). Solo en modo edicion — en vista los items no llevan
// draggable ni drag-handle.
function wireHitoDragReorder(draft, mode) {
  if (mode !== "edit") return;
  const list = document.getElementById("taskHitosList");
  if (!list) return;
  let dragId = "";

  list.querySelectorAll(".hito-item[draggable='true']").forEach((item) => {
    item.addEventListener("dragstart", () => {
      dragId = item.dataset.hitoId;
      item.classList.add("dragging");
      closeAllHitoEditPanels(null);
    });
    item.addEventListener("dragend", () => item.classList.remove("dragging"));
    item.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dragging = list.querySelector(".hito-item.dragging");
      if (!dragging || dragging === item) return;
      const rect = item.getBoundingClientRect();
      const before = (e.clientY - rect.top) < rect.height / 2;
      list.insertBefore(dragging, before ? item : item.nextSibling);
    });
  });

  list.addEventListener("dragover", (e) => e.preventDefault());
  list.addEventListener("drop", async (e) => {
    e.preventDefault();
    if (!dragId) return;
    dragId = "";
    const orderedIds = Array.from(list.querySelectorAll(".hito-item")).map((it) => it.dataset.hitoId);
    const porId = new Map(draft.hitos.map((h) => [h.id, h]));
    draft.hitos = orderedIds.map((id) => porId.get(id)).filter(Boolean);

    if (isPersistedTema(draft)) {
      const ok = await withBusy(async () => { await dataApi.reorderHitos(orderedIds); });
      if (!ok) return;
    }
    renderAll();
    refreshTaskGeneralPane(draft, mode);
  });
}

// Proximo id de hito para un tema: H-<codigo tema sin 'T-'>-<max sufijo + 1>.
function nextHitoId(tema) {
  const base = String(tema.id).replace(/^T-/, "");
  const nums = (tema.hitos || []).map((h) => {
    const m = /(\d+)$/.exec(h.id || "");
    return m ? parseInt(m[1], 10) : 0;
  });
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `H-${base}-${n}`;
}

function wireAddHitoInline(draft) {
  const addBtn = document.getElementById("taskAddHitoBtn");
  const wrap = document.getElementById("taskHitoInlineFormWrap");
  if (!addBtn || !wrap) return;
  addBtn.addEventListener("click", () => {
    wrap.innerHTML = `
      <div class="hito-inline-form">
        <label>Nombre<input id="inlineHitoNombre" /></label>
        <div class="row">
          <label>Vencimiento<input type="date" id="inlineHitoFecha" value="${fmtDate(new Date())}" /></label>
          <label>Estado<select id="inlineHitoEstado">${STATES.map((s) => `<option>${s}</option>`).join("")}</select></label>
        </div>
        <p class="gde-own-inherited">Sin dependencia ni responsable propio por ahora — se configuran despues desde Editar.</p>
        <div class="btn-group">
          <button type="button" class="primary" id="inlineHitoSaveBtn">Guardar hito</button>
          <button type="button" class="ghost" id="inlineHitoCancelBtn">Cancelar</button>
        </div>
      </div>`;
    addBtn.classList.add("hidden");
    document.getElementById("inlineHitoCancelBtn").addEventListener("click", () => {
      wrap.innerHTML = "";
      addBtn.classList.remove("hidden");
    });
    document.getElementById("inlineHitoSaveBtn").addEventListener("click", async () => {
      const nombre = document.getElementById("inlineHitoNombre").value.trim();
      const fechaManual = document.getElementById("inlineHitoFecha").value;
      const estado = document.getElementById("inlineHitoEstado").value;
      if (!nombre) { showToast("El nombre del hito es requerido"); return; }
      // Sin dependencia al crear (se agrega despues desde el panel de edicion):
      // fechaFin = fechaManual, fechaInicio = fechaFin - duracionPropia.
      const newHito = {
        id: nextHitoId(draft),
        nombre, estado,
        responsable: "",
        predecesorId: null, tipoVinculo: null, modoFecha: "fecha",
        desfasajeDias: null, fechaManual, duracionPropia: 4,
        fechaInicio: "", fechaLimite: "",
        fechaCierre: estado === "Cerrado" ? fmtDate(new Date()) : ""
      };
      draft.hitos.push(newHito);
      calcularCascadaHitos(draft.hitos);
      if (isPersistedTema(draft)) {
        const ok = await withBusy(async () => {
          await dataApi.createHito(draft.id, newHito);
          await dataApi.logActivity(draft.id, "Hito agregado", { hitoId: newHito.id });
        });
        if (!ok) { draft.hitos.pop(); return; }
      }
      draft.historial.push({ event: "Hito agregado", at: fmtDate(new Date()), by: activeUserName() });
      draft.ultimaActualizacion = fmtDate(new Date());
      await sincronizarFechaTema(draft);
      renderAll();
      refreshTaskGeneralPane(draft, "edit");
    });
  });
}

// Refresca SOLO el sub-bloque de hitos+gantt tras una mutacion de hitos
// (agregar/editar/borrar/reordenar) — nunca el wrapper de campos generales,
// para no pisar lo que el usuario tenga a medio escribir ahi (nombre,
// descripcion, etc.) con una mutacion que no los toca.
function refreshTaskGeneralPane(draft, mode) {
  const wrap = document.getElementById("taskHitosGanttWrap");
  if (!wrap) return;
  wrap.innerHTML = buildHitosGanttSectionHtml(draft, mode);
  wireHitosListButtons(draft, mode);
  wireHitoDragReorder(draft, mode);
  wireGanttZoom(draft);
  wireAccordionToggle("hitos");
  wireAccordionToggle("gantt");
  if (mode === "edit") wireAddHitoInline(draft);
  // Toda mutacion de hitos tambien empuja una entrada de historial — el feed
  // persistente de Comentarios + Actividad debe reflejarla al toque.
  refreshTaskFeedPane(draft, mode);
}

// =========================================================
// Task modal — panel persistente de Comentarios + Actividad (fase 3)
// No es una tab mas: vive siempre visible al costado del contenido
// principal, con un boton para ocultarlo/mostrarlo. Combina en un unico
// feed cronologico los eventos automaticos (activity_log) y los
// comentarios enriquecidos (Quill), cada uno opcionalmente etiquetado
// con el hito puntual al que se refiere.
// =========================================================
let feedPanelVisible = localStorage.getItem("sgtemas_feed_visible") !== "0";
// Filtro de contenido dentro del panel (no confundir con feedPanelVisible,
// que oculta el panel entero): solo comentarios, sin las entradas de
// activity_log — lo mas relevante del panel segun feedback de uso.
let feedOnlyComments = localStorage.getItem("sgtemas_feed_only_comments") === "1";
let feedQuillInstance = null;
let feedMentionCandidates = [];
let feedPendingMenciones = [];
// Comentario en curso dirigido a un hito puntual (boton de comentario en la
// fila del hito, ver renderHitosCompactList) — reemplaza al viejo <select>
// del composer por un chip "Comentando en: X" (rediseno v2.5). Se resetea
// al mandar el comentario, al limpiarlo a mano, o al re-pintar el panel.
let activeHitoCommentContext = null;
// Edicion in-place de un comentario ya guardado: solo uno a la vez (abrir
// "Editar" en otro cierra el anterior, mismo criterio que los popovers).
let editingComentarioId = null;
let editCommentQuillInstance = null;

// Solo quien creo el comentario puede editarlo -- ni el creador de la
// pizarra ni un Admin tienen ese permiso sobre comentarios ajenos, aunque
// si lo tengan para editar el resto del tema (ver esCreadorPizarra en
// otros lados). Mismo criterio que la policy RLS comentarios_update (ver
// supabase/migrations/025) -- si no coincide con el server, el update
// queda bloqueado por RLS aunque el boton se muestre. Borrar es una
// decision de moderacion distinta: sigue permitido al creador de la
// pizarra (comentarios_delete no se toco, ver data-comment-edit-delete).
function puedeEditarComentario(c) {
  return Boolean(c.id) && c.userId === activeUserId();
}

// Feed unico (rediseno v2.5): antes eran dos secciones separadas (Actividad
// arriba, Comentarios abajo); ahora se intercalan por timestamp real. Orden
// mas nuevo primero (arriba) — asi lo ultimo se ve sin tener que recorrer
// todo el panel. Un comentario con hitoId sigue etiquetado con el hito al
// que pertenece (ver feedCommentEntryHtml). feedOnlyComments filtra las
// entradas de activity_log, dejando solo los comentarios (toggle cableado
// en wireFeedPanel, boton #taskFeedFilterToggle).
function buildUnifiedFeedHtml(draft, mode) {
  const activityEntries = feedOnlyComments ? [] : (draft.historial || []).map((h) => ({ type: "activity", at: h.createdAt || h.at, data: h }));
  const commentEntries = (draft.comentarios || []).map((c) => ({ type: "comment", at: c.createdAt || c.at, data: c }));
  const merged = [...activityEntries, ...commentEntries].sort((a, b) => new Date(b.at) - new Date(a.at));
  if (!merged.length) {
    if (feedOnlyComments) return `<p style="color:var(--muted);font-size:12.5px">Todavia no hay comentarios en este tema.</p>`;
    const invitacion = mode === "edit" ? " Escribi el primer comentario abajo." : "";
    return `<p style="color:var(--muted);font-size:12.5px">Todavia no hay actividad en este tema.${invitacion}</p>`;
  }
  return merged.map((e) => (e.type === "activity" ? feedActivityEntryHtml(e.data) : feedCommentEntryHtml(e.data, draft))).join("");
}

// Repinta el feed completo y re-cablea sus botones de Editar/Guardar/Cancelar
// — se llama despues de crear, editar, borrar o cancelar la edicion de un
// comentario. scrollTop a 0 (no al fondo): con lo mas nuevo arriba, el fondo
// ya no es "lo ultimo".
function refreshComentariosList(draft, mode) {
  const list = document.getElementById("taskFeedList");
  if (!list) return;
  list.innerHTML = buildUnifiedFeedHtml(draft, mode);
  list.scrollTop = 0;
  wireComentariosListEvents(draft, mode);
}

function closeCommentEdit() {
  editingComentarioId = null;
  editCommentQuillInstance = null;
}

// Nota: editar/eliminar un comentario propio (o de cualquiera, si sos el
// creador de la pizarra) funciona sin importar el modo view/edit del modal
// -- es una accion autocontenida sobre ESE comentario, distinta de editar
// los campos del tema (ver puedeEditarComentario). Solo la CREACION de
// comentarios nuevos esta atada al modo edicion (ver buildFeedComposerHtml).
function wireComentariosListEvents(draft, mode) {
  const list = document.getElementById("taskFeedList");
  if (!list) return;

  list.querySelectorAll("[data-comment-edit-start]").forEach((btn) => {
    btn.addEventListener("click", () => {
      editingComentarioId = btn.dataset.commentEditStart;
      refreshComentariosList(draft, mode);
    });
  });

  list.querySelector("[data-comment-edit-delete]")?.addEventListener("click", async (e) => {
    const id = e.currentTarget.dataset.commentEditDelete;
    if (!confirm("Eliminar este comentario? Esta accion no se puede deshacer.")) return;
    const target = (draft.comentarios || []).find((c) => c.id === id);
    const hito = target?.hitoId ? hitoPorId(draft.hitos, target.hitoId) : null;
    const evento = hito ? `Comentario eliminado en hito "${hito.nombre}"` : "Comentario eliminado";
    const ok = await withBusy(async () => {
      await dataApi.deleteComentario(id);
      await dataApi.logActivity(draft.id, evento, { hitoId: target?.hitoId || null });
    });
    if (!ok) return;
    draft.comentarios = (draft.comentarios || []).filter((c) => c.id !== id);
    draft.historial.push({ event: evento, at: fmtDate(new Date()), createdAt: new Date().toISOString(), by: activeUserName() });
    closeCommentEdit();
    refreshComentariosList(draft, mode);
  });

  const editQuillContainer = document.getElementById("feedCommentEditQuill");
  if (!editQuillContainer) return; // ningun comentario en edicion ahora mismo

  const comentario = (draft.comentarios || []).find((c) => c.id === editingComentarioId);
  editCommentQuillInstance = new Quill(editQuillContainer, {
    theme: "snow",
    modules: {
      toolbar: {
        container: [["bold", "italic"], [{ list: "ordered" }, { list: "bullet" }], ["link", "image"]],
        handlers: { link: quillLinkHandler }
      }
    }
  });
  if (comentario) editCommentQuillInstance.clipboard.dangerouslyPasteHTML(comentario.text);
  editCommentQuillInstance.focus();
  editCommentQuillInstance.root.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      list.querySelector("[data-comment-edit-save]")?.click();
    }
  });

  list.querySelector("[data-comment-edit-cancel]")?.addEventListener("click", () => {
    closeCommentEdit();
    refreshComentariosList(draft, mode);
  });
  list.querySelector("[data-comment-edit-save]")?.addEventListener("click", async (e) => {
    const id = e.currentTarget.dataset.commentEditSave;
    const html = editCommentQuillInstance.root.innerHTML;
    const plain = editCommentQuillInstance.getText().trim();
    if (!plain) { showToast("El comentario no puede quedar vacio."); return; }
    const target = (draft.comentarios || []).find((c) => c.id === id);
    const textoNuevo = DOMPurify.sanitize(html);
    // A diferencia de crear (que ya queda registrado con solo aparecer en el
    // feed), editar SI deja un movimiento propio -- pero solo si el texto
    // realmente cambio, no por abrir "Editar" y guardar sin tocar nada.
    const huboCambio = Boolean(target) && target.text !== textoNuevo;
    const ok = await withBusy(async () => {
      await dataApi.updateComentario(id, html);
      if (huboCambio) await dataApi.logActivity(draft.id, "Comentario modificado", { hitoId: target?.hitoId || null });
    });
    if (!ok) return;
    if (target) target.text = textoNuevo;
    if (huboCambio) {
      const now = new Date().toISOString();
      draft.historial.push({ event: "Comentario modificado", at: fmtDate(new Date()), createdAt: now, by: activeUserName() });
    }
    closeCommentEdit();
    refreshComentariosList(draft, mode);
  });
}

// Lightbox para imagenes adjuntas en comentarios (Quill las inserta como
// <img> normales, base64 inline) — clic las abre mas grandes, con opcion
// de descargar sin salir del modal de tema.
function openImagePreview(src) {
  document.getElementById("imgPreviewImg").src = src;
  const ext = /^data:image\/(\w+)/.exec(src)?.[1] || "png";
  const downloadBtn = document.getElementById("imgPreviewDownloadBtn");
  downloadBtn.href = src;
  downloadBtn.download = `imagen.${ext === "jpeg" ? "jpg" : ext}`;
  els.modalImagePreview.showModal();
}

function feedActivityEntryHtml(h) {
  const fecha = h.createdAt ? fmtDateTimeNice(h.createdAt) : fmtDateNice(h.at);
  return `
    <div class="feed-entry feed-activity">
      <div class="activity-dot"></div>
      <div class="feed-entry-body">
        <div class="feed-entry-text">${escHtml(h.event)}</div>
        <div class="feed-entry-date">${escHtml(h.by || "sistema")} · ${fecha}</div>
      </div>
    </div>`;
}

// c.text ya es HTML sanitizado (DOMPurify, ver dataApi.createComentario) —
// se inyecta tal cual, nunca con escHtml.
function feedCommentEntryHtml(c, draft) {
  const hito = c.hitoId ? hitoPorId(draft.hitos, c.hitoId) : null;
  const isEditing = Boolean(c.id) && c.id === editingComentarioId;
  return `
    <div class="feed-entry feed-comment" data-comentario-id="${c.id || ""}">
      ${respAvatarHtml(c.by)}
      <div class="feed-entry-body">
        <div class="feed-entry-header">
          <strong>${escHtml(c.by)}</strong>
          <span class="feed-entry-date">${c.createdAt ? fmtDateTimeNice(c.createdAt) : fmtDateNice(c.at)}</span>
          ${!isEditing && puedeEditarComentario(c) ? `<button type="button" class="feed-comment-edit-link" data-comment-edit-start="${c.id}" title="Editar comentario" aria-label="Editar comentario">${icon("lapiz", 12)} Editar</button>` : ""}
        </div>
        ${hito ? `<div class="feed-comment-tag">${icon("prioridad", 12)} ${escHtml(hito.nombre)}</div>` : ""}
        ${isEditing ? `
          <div class="feed-comment-edit-wrap">
            <div class="task-feed-quill-wrap"><div id="feedCommentEditQuill"></div></div>
            <div class="feed-comment-edit-actions">
              <button type="button" class="btn-delete" data-comment-edit-delete="${c.id}">Eliminar</button>
              <div class="feed-comment-edit-actions-right">
                <button type="button" class="ghost" data-comment-edit-cancel>Cancelar</button>
                <button type="button" class="primary" data-comment-edit-save="${c.id}">Guardar</button>
              </div>
            </div>
          </div>` : `
          <div class="feed-comment-body">${c.text}</div>`}
      </div>
    </div>`;
}

// El composer (y el boton "Comentar" de una fila de hito, ver
// renderHitosCompactList) solo aparece con el modal en modo edicion — crear
// un comentario nuevo es una accion de edicion como cualquier otra, a
// diferencia de editar/eliminar uno ya existente (ver nota en
// wireComentariosListEvents).
function buildFeedComposerHtml(draft, mode) {
  if (!puedeEditar() || mode !== "edit") return "";
  return `
    <div class="task-feed-composer" id="taskFeedComposerWrap">
      <div class="task-comment-context ${activeHitoCommentContext ? "active" : ""}" id="taskCommentContext">
        ${icon("prioridad", 13)}
        <span>Comentando en: <span id="taskCommentContextName">${activeHitoCommentContext ? escHtml(activeHitoCommentContext.nombre) : ""}</span></span>
        <button type="button" id="taskCommentContextClear" title="Quitar y comentar en el tema">${icon("cerrar", 12)}</button>
      </div>
      <div class="task-feed-quill-wrap">
        <div id="taskFeedQuill"></div>
        <div class="task-feed-mention-menu hidden" id="taskFeedMentionMenu"></div>
      </div>
      <div class="task-feed-composer-actions">
        <div class="task-feed-toolbar" id="taskFeedToolbar">
          <button type="button" class="ql-bold" title="Negrita"></button>
          <button type="button" class="ql-italic" title="Cursiva"></button>
          <button type="button" class="ql-list" value="ordered" title="Lista numerada"></button>
          <button type="button" class="ql-list" value="bullet" title="Viñetas"></button>
          <button type="button" class="ql-link" title="Enlace"></button>
          <button type="button" class="ql-image" title="Adjuntar imagen"></button>
        </div>
        <button type="button" class="primary task-feed-send" id="taskFeedSendBtn">Comentar</button>
      </div>
    </div>`;
}

function buildFeedPanelHtml(draft, mode) {
  return `
    <aside class="task-feed-panel ${feedPanelVisible ? "" : "hidden"}" id="taskFeedPanel">
      <div class="task-feed-header">
        ${icon("historial", 16)}<span class="mono">Actividad</span>
        <button type="button" class="task-feed-filter-toggle" id="taskFeedFilterToggle" title="${feedOnlyComments ? "Mostrar tambien la actividad del sistema" : "Mostrar solo comentarios, sin la actividad del sistema"}">
          <span>Solo comentarios</span>
          <span class="toggle-switch ${feedOnlyComments ? "on" : ""}" id="taskFeedFilterSwitch"></span>
        </button>
      </div>
      <div class="task-feed-list" id="taskFeedList">${buildUnifiedFeedHtml(draft, mode)}</div>
      ${buildFeedComposerHtml(draft, mode)}
    </aside>`;
}

// Setea/limpia el hito activo del composer y anima la aparicion del chip
// (ver .task-comment-context en styles.css — @starting-style + allow-discrete,
// mismo patron que el modal). null limpia y vuelve a "comentario general".
function setHitoCommentContext(hito) {
  activeHitoCommentContext = hito ? { id: hito.id, nombre: hito.nombre } : null;
  const ctx = document.getElementById("taskCommentContext");
  const nameEl = document.getElementById("taskCommentContextName");
  if (ctx) {
    if (hito) {
      if (nameEl) nameEl.textContent = hito.nombre;
      ctx.classList.add("active");
    } else {
      ctx.classList.remove("active");
    }
  }
  if (hito) {
    feedQuillInstance?.focus();
    document.getElementById("taskFeedComposerWrap")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function toggleFeedPanel() {
  feedPanelVisible = !feedPanelVisible;
  localStorage.setItem("sgtemas_feed_visible", feedPanelVisible ? "1" : "0");
  const panel = document.getElementById("taskFeedPanel");
  const btn = document.getElementById("taskFeedToggleBtn");
  if (panel) panel.classList.toggle("hidden", !feedPanelVisible);
  if (btn) btn.title = feedPanelVisible ? "Ocultar actividad" : "Mostrar actividad";
}

// @menciones: implementacion liviana (sin plugin de Quill) — detecta "@algo"
// justo antes del cursor, ofrece candidatos entre los miembros de la
// pizarra actual (creador + colaboradores aceptados, via RPC
// get_board_members) e inserta "@Nombre" como texto en negrita al elegir,
// acumulando el id en feedPendingMenciones para guardarlo en el comentario.
function wireFeedPanel(draft, mode) {
  document.getElementById("taskFeedToggleBtn")?.addEventListener("click", toggleFeedPanel);
  document.getElementById("taskFeedFilterToggle")?.addEventListener("click", () => {
    feedOnlyComments = !feedOnlyComments;
    localStorage.setItem("sgtemas_feed_only_comments", feedOnlyComments ? "1" : "0");
    document.getElementById("taskFeedFilterSwitch")?.classList.toggle("on", feedOnlyComments);
    refreshTaskFeedPane(draft, mode);
  });
  const feedList = document.getElementById("taskFeedList");
  // Delegado en el contenedor (no por <img>): sobrevive a refreshComentariosList,
  // que solo reemplaza el innerHTML de #taskFeedList sin recrear el nodo.
  feedList?.addEventListener("click", (e) => {
    const img = e.target.closest(".feed-comment-body img");
    if (img) { openImagePreview(img.src); return; }
    // Los enlaces vienen del HTML crudo de Quill (sin target propio) --
    // se intercepta el click en vez de bakear target="_blank" al guardar
    // para que tambien funcione en comentarios ya guardados antes de esto.
    const link = e.target.closest(".feed-comment-body a[href]");
    if (link) { e.preventDefault(); window.open(link.href, "_blank", "noopener,noreferrer"); }
  });
  // Antes del early-return de abajo: "Editar"/"Eliminar" en un comentario
  // propio deben funcionar aunque el usuario actual no tenga permiso para
  // crear uno nuevo (ej. su rol cambio despues de comentar, o el modal esta
  // en modo vista y por eso el composer no esta visible).
  wireComentariosListEvents(draft, mode);

  const quillContainer = document.getElementById("taskFeedQuill");
  if (!quillContainer) return; // sin permiso de edicion: no hay composer

  activeHitoCommentContext = null;
  document.getElementById("taskCommentContextClear")?.addEventListener("click", () => setHitoCommentContext(null));

  feedPendingMenciones = [];
  feedMentionCandidates = [];
  feedQuillInstance = new Quill(quillContainer, {
    theme: "snow",
    placeholder: "Escribi un comentario...",
    modules: { toolbar: { container: "#taskFeedToolbar", handlers: { link: quillLinkHandler } } }
  });
  // Ctrl/Cmd+Enter envia sin soltar el mouse — Enter solo hace salto de
  // linea (Quill), asi que no alcanza con eso para no interrumpir el typing.
  feedQuillInstance.root.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      document.getElementById("taskFeedSendBtn")?.click();
    }
  });

  // Se pide en segundo plano, sin bloquear el resto del wiring (boton
  // Comentar incluido): si el usuario comenta antes de que resuelva, las
  // @menciones simplemente no ofrecen candidatos todavia, pero el guardado
  // del comentario nunca debe quedar a la espera de esta llamada (ver bug
  // reportado: el click en "Comentar" se perdia si el listener se
  // registraba recien despues de este await).
  pizarraApi.getBoardMembers(state.currentPizarraId)
    .then((members) => { feedMentionCandidates = members; })
    .catch(() => { feedMentionCandidates = []; });

  const menuEl = document.getElementById("taskFeedMentionMenu");
  feedQuillInstance.on("text-change", () => {
    if (!menuEl) return;
    const sel = feedQuillInstance.getSelection();
    if (!sel) { menuEl.classList.add("hidden"); return; }
    const textBefore = feedQuillInstance.getText(0, sel.index);
    const m = /@([^\s@]{0,30})$/.exec(textBefore);
    if (!m) { menuEl.classList.add("hidden"); return; }
    const q = m[1].toLowerCase();
    const matches = feedMentionCandidates.filter((u) => (u.nombre || "").toLowerCase().includes(q));
    if (!matches.length) { menuEl.classList.add("hidden"); return; }
    menuEl.innerHTML = matches.slice(0, 6).map((u) => `<button type="button" class="task-feed-mention-item" data-mention-id="${u.id}" data-mention-nombre="${escHtml(u.nombre)}" data-mention-at="${m[1].length}">${escHtml(u.nombre)}</button>`).join("");
    menuEl.classList.remove("hidden");
    menuEl.querySelectorAll("[data-mention-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const atLen = Number(btn.dataset.mentionAt);
        const curSel = feedQuillInstance.getSelection();
        if (!curSel) return;
        const from = curSel.index - 1 - atLen;
        const nombre = btn.dataset.mentionNombre;
        feedQuillInstance.deleteText(from, atLen + 1);
        feedQuillInstance.insertText(from, `@${nombre} `, "bold", true);
        feedQuillInstance.setSelection(from + nombre.length + 2);
        if (!feedPendingMenciones.includes(btn.dataset.mentionId)) feedPendingMenciones.push(btn.dataset.mentionId);
        menuEl.classList.add("hidden");
      });
    });
  });

  document.getElementById("taskFeedSendBtn")?.addEventListener("click", async () => {
    const html = feedQuillInstance.root.innerHTML;
    const plain = feedQuillInstance.getText().trim();
    if (!plain) return;
    if (!isPersistedTema(draft)) { showToast("Guarda el tema antes de comentar."); return; }
    const hitoId = activeHitoCommentContext?.id || null;
    const currentUser = activeUserName();
    const menciones = [...feedPendingMenciones];
    let nuevoComentario = null;
    // Cargar el comentario ya queda registrado con solo aparecer en el feed
    // -- no hace falta un movimiento de actividad aparte que repita lo mismo
    // (ver logActivity solo en el edit de abajo, para "Comentario modificado").
    const ok = await withBusy(async () => {
      nuevoComentario = await dataApi.createComentario(draft.id, html, { hitoId, menciones });
    });
    if (!ok) return;
    const now = new Date().toISOString();
    draft.comentarios = draft.comentarios || [];
    // Se usa la fila que devuelve createComentario (con id/userId reales) en
    // vez de armar el objeto a mano — sin eso, "Editar" no funcionaba en un
    // comentario recien creado hasta recargar el tema (no tenia id todavia).
    draft.comentarios.push(nuevoComentario || { by: currentUser, text: DOMPurify.sanitize(html), at: fmtDate(new Date()), createdAt: now, hitoId, menciones });
    draft.ultimaActualizacion = fmtDate(new Date());
    feedQuillInstance.setContents([]);
    feedPendingMenciones = [];
    setHitoCommentContext(null);
    renderAll();
    refreshTaskFeedPane(draft, mode);
  });
}

// scrollTop a 0 (no al fondo): con lo mas nuevo arriba, el fondo ya no es
// "lo ultimo" — ver buildUnifiedFeedHtml.
function refreshTaskFeedPane(draft, mode) {
  const list = document.getElementById("taskFeedList");
  if (!list) return;
  list.innerHTML = buildUnifiedFeedHtml(draft, mode);
  list.scrollTop = 0;
  wireComentariosListEvents(draft, mode);
}

// =========================================================
// Task modal — solapas de accesorios condicionales (fase 3: Expediente y
// Planillas, solo si la pizarra activa los tiene habilitados). Mapa no es
// una solapa del tema (vive a nivel tema pero fuera del modal, fase 5).
// =========================================================
function accesorioHabilitado(key) {
  return Boolean(state.pizarraActual?.accesorios?.[key]?.enabled);
}

function accesoriosDisponiblesParaConectar() {
  return [
    { key: "expediente", label: "Expediente" },
    { key: "planillas", label: "Planillas" }
  ].filter((a) => !accesorioHabilitado(a.key));
}

// Habilitar accesorios por pizarra todavia no existe (fases 4/5) — placeholder
// simple que no bloquea el resto de esta fase, tal como pidio el usuario.
function openConectarAccesorioModal() {
  const disponibles = accesoriosDisponiblesParaConectar();
  els.dynamicForm.innerHTML = `
    <h3>Conectar un accesorio</h3>
    <p style="color:var(--muted);font-size:13px;margin:8px 0 16px">
      ${escHtml(disponibles.map((a) => a.label).join(", "))} todavia no se pueden conectar desde aca — la
      habilitacion de accesorios por pizarra se configura desde ajustes de la pizarra en una proxima fase.
    </p>
    <div class="btn-group" style="justify-content:flex-end">
      <button type="button" class="primary" id="conectarAccesorioOk">Entendido</button>
    </div>
  `;
  els.modalForm.showModal();
  document.getElementById("conectarAccesorioOk").addEventListener("click", () => els.modalForm.close());
}

// Panel "Colaboradores" de la pizarra actual, estilo compartir de Google
// Sheets: invitar por email arriba, lista de "con acceso" (dueno + cada
// colaborador con su rol) abajo. Invitar: si el email ya tiene cuenta en
// notby queda sumado al toque; si no, se crea la cuenta (magic link, ver
// authApi.inviteNewUserByEmail) y como el trigger handle_new_user la deja
// aprobada de una (supabase/migrations/021), se reintenta el alta como
// colaborador en el momento en vez de pedirle al dueno que reinvite despues.
// Solo lo abre el creador de la pizarra (ver esCreadorPizarra() en el
// listener de topbarInviteBtn, y esDueno en renderMisPizarras) --
// list_board_collaborators tambien lo exige del lado del servidor.
// pizarraId/nombre son opcionales: sin argumentos administra la pizarra
// abierta actualmente (uso desde la topbar); "Mis pizarras" pasa una
// pizarra explicita que puede no ser la que esta abierta.
function openColaboradoresModal(pizarraId = state.currentPizarraId, nombre = state.pizarraActual?.nombre) {
  els.dynamicForm.innerHTML = `
    <h3>Colaboradores</h3>
    <p style="color:var(--muted);font-size:13px;margin:8px 0 16px">
      Compartir <strong>${escHtml(nombre || "esta pizarra")}</strong>. Si la persona ya
      tiene cuenta en notby queda sumada al toque; si no, le mandamos un correo para que confirme la suya.
    </p>
    <div class="colab-invite-row">
      <input type="email" id="inviteColabEmail" placeholder="Email de la persona a invitar" required autofocus />
      <select id="inviteColabPermiso">
        <option value="edit">Puede editar</option>
        <option value="view">Solo puede ver</option>
      </select>
      <button class="primary" type="submit">Invitar</button>
    </div>
    <div id="inviteColabMsg"></div>
    <div class="colab-list-title">Con acceso</div>
    <div id="colabList" class="colab-list"><p style="color:var(--muted);font-size:13px">Cargando...</p></div>
    <div class="btn-group" style="justify-content:flex-end;margin-top:6px">
      <button class="ghost js-close-modal-form" type="button">Cerrar</button>
    </div>
  `;

  async function refreshColabList() {
    const listEl = document.getElementById("colabList");
    if (!listEl) return;
    let colaboradores = [];
    try { colaboradores = await pizarraApi.listColaboradores(pizarraId); }
    catch (err) {
      console.error(err);
      listEl.innerHTML = `<p style="color:var(--muted);font-size:13px">No se pudo cargar la lista de colaboradores.</p>`;
      return;
    }
    listEl.innerHTML = colaboradores.map((c) => `
      <div class="colab-row">
        <span class="colab-avatar">${escHtml((c.nombre || c.email || "?").trim().charAt(0).toUpperCase())}</span>
        <span class="colab-info">
          <span class="colab-nombre">${escHtml(c.nombre)}</span>
          <span class="colab-email">${escHtml(c.email)}</span>
        </span>
        ${c.esPropietario ? `
          <span class="colab-rol-fijo">Propietario</span>
        ` : `
          <select class="pill colab-rol-select" data-colab-rol="${c.usuarioId}">
            <option value="edit" ${c.permiso === "edit" ? "selected" : ""}>Editor</option>
            <option value="view" ${c.permiso === "view" ? "selected" : ""}>Visualizador</option>
          </select>
          <button type="button" class="colab-quitar" data-colab-quitar="${c.usuarioId}" title="Quitar acceso" aria-label="Quitar acceso">${icon("papelera", 14)}</button>
        `}
      </div>
    `).join("") || `<p style="color:var(--muted);font-size:13px">Todavia no hay colaboradores.</p>`;

    listEl.querySelectorAll("[data-colab-rol]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const ok = await withBusy(() => pizarraApi.updateColaboradorPermiso(pizarraId, sel.dataset.colabRol, sel.value));
        if (ok) showToast("Rol actualizado");
      });
    });
    listEl.querySelectorAll("[data-colab-quitar]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const persona = colaboradores.find((c) => c.usuarioId === btn.dataset.colabQuitar);
        if (!confirm(`Quitar a ${persona ? persona.nombre : "esta persona"} de esta pizarra?`)) return;
        const ok = await withBusy(() => pizarraApi.removeColaborador(pizarraId, btn.dataset.colabQuitar));
        if (ok) { showToast("Colaborador quitado"); await refreshColabList(); }
      });
    });
  }

  els.dynamicForm.onsubmit = async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("inviteColabEmail");
    const email = emailInput.value.trim().toLowerCase();
    const permiso = document.getElementById("inviteColabPermiso").value;
    const msg = document.getElementById("inviteColabMsg");
    const btn = els.dynamicForm.querySelector(".primary");
    if (btn) { btn.disabled = true; btn.textContent = "Invitando..."; }
    msg.innerHTML = "";
    try {
      let candidato = await pizarraApi.findCollaboratorCandidate(email);
      if (!candidato) {
        await authApi.inviteNewUserByEmail(email);
        candidato = await pizarraApi.findCollaboratorCandidate(email);
      }
      if (candidato) {
        await pizarraApi.addColaborador(pizarraId, candidato.id, permiso);
        showToast(`${candidato.nombre} se sumo a esta pizarra.`);
        emailInput.value = "";
        await refreshColabList();
        return;
      }
      msg.innerHTML = `<div class="login-success" style="margin-top:0">Le mandamos un correo a ${escHtml(email)} para que confirme su cuenta. En cuanto entre por primera vez, volvé a invitarla para sumarla.</div>`;
    } catch (err) {
      const rateLimited = err && err.status === 429;
      msg.innerHTML = `<div class="login-error" style="margin-top:0">${rateLimited ? "Ya se mando un correo hace poco. Esperá un minuto y probá de nuevo." : "No se pudo completar la invitacion."}</div>`;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Invitar"; }
    }
  };

  els.modalForm.showModal();
  refreshColabList();
}

function buildExpedienteTabHtml(draft, mode) {
  const editable = mode === "edit";
  const hasExp = Boolean(draft.expediente);
  return editable ? `
    <div class="gde-compact-row">
      <input type="checkbox" id="taskHasExpChk" ${hasExp ? "checked" : ""} />
      <span class="gde-compact-number ${hasExp ? "" : "muted"}" id="taskGdeCompactNumber">${hasExp ? escHtml(draft.expediente) : "Sin expediente asociado"}</span>
      ${hasExp ? `<a href="#" class="gde-link" data-gde-open="${escHtml(draft.expediente)}" title="Abrir en GDE">${icon("enlace", 12)}</a>` : ""}
      <button type="button" class="gde-compact-expand" id="taskGdeExpandBtn" title="${hasExp ? "Editar expediente" : "Agregar expediente"}">${icon("lapiz", 12)}</button>
    </div>
    <div data-gde-container class="hidden">${buildGdeToggleWidget(draft.expediente || "")}</div>`
    : `
    <div class="gde-compact-row">
      <span class="gde-compact-number ${hasExp ? "" : "muted"}">${hasExp ? escHtml(draft.expediente) : "Sin expediente asociado"}</span>
      ${hasExp ? `<a href="#" class="gde-link" data-gde-open="${escHtml(draft.expediente)}" title="Abrir en GDE">${icon("enlace", 12)}</a>` : ""}
    </div>`;
}

function wireExpedienteTabEvents(draft, mode) {
  els.taskForm.querySelectorAll('.task-pane[data-task-pane="expediente"] [data-gde-open]').forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openGDE(a.dataset.gdeOpen); });
  });
  if (mode !== "edit") return;
  const gdeContainer = els.taskForm.querySelector('.task-pane[data-task-pane="expediente"] [data-gde-container]');
  if (gdeContainer) wireGdeToggleWidget(gdeContainer.querySelector("[data-gde-toggle]"), draft.expediente || "", "pegar", "tarea-");

  const hasExpChk = document.getElementById("taskHasExpChk");
  const expandBtn = document.getElementById("taskGdeExpandBtn");
  const compactNumber = document.getElementById("taskGdeCompactNumber");
  hasExpChk?.addEventListener("change", () => {
    if (hasExpChk.checked) {
      gdeContainer?.classList.remove("hidden");
    } else {
      gdeContainer?.classList.add("hidden");
      const hidden = document.getElementById("tarea-gdeNumeroHidden");
      if (hidden) hidden.value = "";
      if (compactNumber) { compactNumber.textContent = "Sin expediente asociado"; compactNumber.classList.add("muted"); }
    }
  });
  expandBtn?.addEventListener("click", () => {
    const willShow = gdeContainer?.classList.contains("hidden");
    gdeContainer?.classList.toggle("hidden");
    if (willShow && hasExpChk && !hasExpChk.checked) hasExpChk.checked = true;
  });
  ["input", "change"].forEach((evt) => gdeContainer?.addEventListener(evt, () => {
    const hidden = document.getElementById("tarea-gdeNumeroHidden");
    if (!compactNumber || !hidden) return;
    const val = hidden.value.trim();
    compactNumber.textContent = val || "Sin expediente asociado";
    compactNumber.classList.toggle("muted", !val);
  }));
}

// Planillas queda config-only por ahora (fase 5): sin sync real, solo
// muestra el link vinculado a la pizarra si ya existe.
function buildPlanillasTabHtml() {
  const url = state.pizarraActual?.accesorios?.planillas?.url;
  return `
    <div class="task-section">
      <p style="color:var(--muted);font-size:13px">Todavia no hay datos sincronizados de una planilla para este tema.</p>
      ${url
        ? `<p style="font-size:13px">Planilla vinculada a esta pizarra: <a href="${escHtml(url)}" target="_blank" rel="noopener" class="link">${escHtml(url)}</a></p>`
        : `<p style="color:var(--muted);font-size:12.5px">Esta pizarra todavia no tiene una planilla vinculada.</p>`}
    </div>`;
}

// =========================================================
// Task modal — Tab "Documentos"
// =========================================================
// Documentos son objetos {id, nombre, storagePath, ...}. Enlace de descarga
// via signed URL generada al hacer clic.
function renderDocItem(d, opts = {}) {
  const { showDelete = false } = opts;
  const nombre = d && d.nombre ? d.nombre : String(d || "");
  const id = d && d.id ? d.id : "";
  const puedeBorrar = showDelete && id && (esAdmin() || (d.uploadedBy && d.uploadedBy === activeUserId()));
  return `<div class="doc-item">
    <span>${icon("documento", 14)} ${escHtml(nombre)}</span>
    ${id ? `<a href="#" class="link" data-doc-download="${id}" style="margin-left:8px">Ver / descargar</a>` : ""}
    ${puedeBorrar ? `<a href="#" class="link" data-doc-delete="${id}" style="margin-left:8px;color:#dc2626">Eliminar</a>` : ""}
  </div>`;
}

// onDeleted (opcional): callback tras un borrado exitoso, para que el
// caller actualice su propia lista local (draft.documentos, ex.documentos,
// etc) -- wireDocDownloads solo toca el state global compartido.
function wireDocDownloads(container, onDeleted) {
  if (!container) return;
  container.querySelectorAll("[data-doc-download]").forEach((a) => {
    a.addEventListener("click", async (e) => {
      e.preventDefault();
      const doc = state.documentos.find((x) => x.id === a.dataset.docDownload);
      if (!doc || !doc.storagePath) { showToast("Documento no disponible"); return; }
      await withBusy(async () => {
        const url = await dataApi.getDocumentoUrl(doc.storagePath);
        window.open(url, "_blank", "noopener");
      });
    });
  });
  container.querySelectorAll("[data-doc-delete]").forEach((a) => {
    a.addEventListener("click", async (e) => {
      e.preventDefault();
      const doc = state.documentos.find((x) => x.id === a.dataset.docDelete);
      if (!doc) return;
      if (!confirm(`¿Eliminar "${doc.nombre}"? Esta acción no se puede deshacer.`)) return;
      await withBusy(async () => {
        await dataApi.deleteDocumento(doc);
        state.documentos = state.documentos.filter((x) => x.id !== doc.id);
        onDeleted?.(doc);
      });
    });
  });
}

function buildDocumentosTabHtml(tema, mode) {
  const docHtml = tema.documentos.length
    ? tema.documentos.map((d) => renderDocItem(d, { showDelete: true })).join("")
    : `<p style="color:var(--muted)">Sin documentos adjuntos.</p>`;
  return `
    <div id="taskDocList">${docHtml}</div>
    ${mode === "edit" && puedeEditar() ? `<button type="button" class="col-add" id="taskUploadDocBtn" style="margin-top:10px">${icon("adjunto", 14)} Adjuntar documento</button>` : ""}
  `;
}

function wireDocumentosTabEvents(draft, mode) {
  wireDocDownloads(document.getElementById("taskDocList"), (doc) => {
    draft.documentos = draft.documentos.filter((x) => x.id !== doc.id);
    dataApi.logActivity(draft.id, `Documento eliminado: ${doc.nombre}`).catch(() => {});
    renderAll();
    refreshTaskDocumentosPane(draft, mode);
  });
  const btn = document.getElementById("taskUploadDocBtn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    if (!isPersistedTema(draft)) { showToast("Guarda el tema antes de adjuntar documentos."); return; }
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      await withBusy(async () => {
        const doc = await dataApi.uploadDocumento(file, { relacionadoTipo: "tema", temaId: draft.id });
        await dataApi.logActivity(draft.id, `Documento adjuntado: ${file.name}`);
        draft.documentos.push(doc);
        state.documentos.push(doc);
        renderAll();
        refreshTaskDocumentosPane(draft, mode);
      });
    };
    input.click();
  });
}

function refreshTaskDocumentosPane(draft, mode) {
  const pane = els.taskForm.querySelector('.task-pane[data-task-pane="documentos"]');
  if (!pane) return;
  pane.innerHTML = buildDocumentosTabHtml(draft, mode);
  wireDocumentosTabEvents(draft, mode);
  const tabBtn = els.taskForm.querySelector('.task-tab[data-task-tab="documentos"]');
  if (tabBtn) tabBtn.textContent = `Documentos${draft.documentos.length ? ` (${draft.documentos.length})` : ""}`;
}

// =========================================================
// Task modal — shell (tabs + header + footer) and entry point
// =========================================================
function wireTaskModalTabs() {
  els.taskForm.querySelectorAll(".task-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      els.taskForm.querySelectorAll(".task-tab").forEach((t) => t.classList.remove("active"));
      els.taskForm.querySelectorAll(".task-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      const pane = els.taskForm.querySelector(`.task-pane[data-task-pane="${tab.dataset.taskTab}"]`);
      if (pane) pane.classList.add("active");
      if (tab.dataset.taskTab === "general") autoResizeTextarea(document.getElementById("taskNombreInput"));
    });
  });
}

// Boton candado del header: reemplaza al viejo checkbox "Tema privado" del
// tab General (rediseno v2.5). Mismo criterio de permiso que antes (ver
// esCreadorPizarra): solo el creador de la pizarra puede tocarlo, y solo en
// modo edicion — el resto ve un indicador estatico si el tema es privado, o
// nada si no lo es (no hay nada que mostrar). El valor viaja en un input
// oculto name="privado" para que siga entrando por FormData en el onsubmit
// existente sin tocar esa logica mas de lo necesario.
// Badge de estado del header en modo vista (rediseno v2.5): a diferencia del
// badge generico usado en tablas/kanban (ver badge()), este lleva icono +
// flecha como en el mockup aprobado — clic entra a modo edicion (mismo path
// que el boton "Editar" del footer), asi la flecha no es una promesa vacia.
function estadoHeaderBadgeHtml(estado) {
  return `
    <button type="button" class="task-modal-estado-badge ${badgeClass(estado)}" id="taskEstadoBadgeBtn" title="Cambiar estado">
      ${icon("rayo", 14)}
      <span>${escHtml(estado)}</span>
      ${icon("chevronAbajo", 12)}
    </button>`;
}

function lockButtonHtml(draft, mode) {
  const locked = Boolean(draft.privado);
  const interactive = mode === "edit" && esCreadorPizarra();
  if (!interactive && !locked) return "";
  if (interactive) {
    const label = locked ? "Privado — clic para hacer publico" : "Publico — clic para hacer privado";
    return `
      <input type="hidden" name="privado" id="taskPrivadoInput" value="${locked ? "1" : ""}" />
      <button type="button" class="lock-btn ${locked ? "locked" : ""}" id="taskPrivadoBtn" title="${label}">${icon(locked ? "candado" : "candadoAbierto", 16)}</button>`;
  }
  return `<span class="lock-btn locked static" title="Privado — solo lo puede ver el creador de la pizarra">${icon("candado", 16)}</span>`;
}

// El modal unifica vista (readonly) y edicion. `initialMode` decide con que modo
// abre; "Editar"/"Cancelar" alternan entre ambos sin cerrar la ventana ni perder
// los tabs Documentos/accesorios ya cargados (esos se persisten al toque, no
// dependen de Guardar/Cancelar de la seccion General). El panel de Actividad
// no es una tab — vive siempre visible, ver buildFeedPanelHtml.
function renderTaskFormShell(draft, isEdit, initialMode) {
  let mode = initialMode || (isEdit ? "view" : "edit");
  let tareaSnapshot = mode === "edit" ? snapshotTareaFields(draft) : null;

  function currentTab() {
    return els.taskForm.querySelector(".task-tab.active")?.dataset.taskTab || "general";
  }

  function footerHtml() {
    if (mode === "view") {
      return `
        ${puedeEliminarTema(draft) ? `<button type="button" class="btn-delete" id="taskDeleteBtn">Eliminar</button>` : "<span></span>"}
        ${puedeEditar() ? `<button type="button" class="primary" id="taskEditBtn">Editar</button>` : ""}
      `;
    }
    return `
      <button type="button" class="ghost" id="taskModalCancelBtn">Cancelar</button>
      ${puedeEditar() ? `<button class="primary" value="submit">Guardar cambios</button>` : ""}
    `;
  }

  function enterEditMode(focusEstado) {
    const tab = currentTab();
    mode = "edit";
    tareaSnapshot = snapshotTareaFields(draft);
    render(tab);
    if (focusEstado) els.taskForm.querySelector('[name="estado"]')?.focus();
  }

  function wireFooterEvents() {
    if (mode === "view") {
      document.getElementById("taskEditBtn")?.addEventListener("click", () => enterEditMode(false));
      document.getElementById("taskEstadoBadgeBtn")?.addEventListener("click", () => enterEditMode(true));
      document.getElementById("taskDeleteBtn")?.addEventListener("click", async () => {
        if (!confirm("Eliminar este tema? Esta accion no se puede deshacer.")) return;
        await withBusy(async () => {
          await dataApi.deleteTema(draft.id);
          els.modalTask.close();
          await reloadState();
        });
      });
    } else {
      document.getElementById("taskModalCancelBtn").addEventListener("click", () => {
        if (!isEdit) { els.modalTask.close(); return; }
        const tab = currentTab();
        restoreTareaFields(draft, tareaSnapshot);
        mode = "view";
        render(tab);
      });
    }
  }

  function render(tab) {
    const activeTab = tab || "general";
    const editable = mode === "edit";
    const accesoriosTabs = [];
    if (accesorioHabilitado("expediente")) accesoriosTabs.push({ key: "expediente", label: `${icon("conectado", 12)} Expediente` });
    if (accesorioHabilitado("planillas")) accesoriosTabs.push({ key: "planillas", label: `${icon("conectado", 12)} Planillas` });
    const puedeConectarAccesorio = esCreadorPizarra() && accesoriosDisponiblesParaConectar().length > 0;

    els.taskForm.innerHTML = `
      <div class="task-modal-header">
        <span class="id-pill">${escHtml(draft.id)}</span>
        <div class="task-modal-title-wrap">
          ${editable
            ? `<textarea name="nombre" id="taskNombreInput" class="task-modal-title-input" rows="1" required>${escHtml(draft.nombre || "")}</textarea>
               <button type="button" class="task-modal-edit-pencil" id="taskTitleFocusBtn" title="Editar nombre">${icon("lapiz", 15)}</button>`
            : `<h3 class="task-modal-title" id="taskModalTitle">${escHtml(draft.nombre) || "Nuevo tema"}</h3>`}
        </div>
        <div class="task-modal-header-actions">
          ${lockButtonHtml(draft, mode)}
          ${editable
            ? `<select name="estado" class="task-modal-estado-select" data-estado="${escHtml(draft.estado)}">${STATES.map((s) => `<option ${draft.estado === s ? "selected" : ""}>${s}</option>`).join("")}</select>`
            : (puedeEditar() ? estadoHeaderBadgeHtml(draft.estado) : badge(draft.estado))}
          <button type="button" class="task-feed-toggle-btn" id="taskFeedToggleBtn" title="${feedPanelVisible ? "Ocultar actividad" : "Mostrar actividad"}" aria-label="Mostrar u ocultar actividad">${icon("comentario", 16)}</button>
          <button type="button" class="task-modal-close" id="taskModalCloseBtn" aria-label="Cerrar">${icon("cerrar", 14)}</button>
        </div>
      </div>

      <div class="task-modal-body">
        <div class="task-modal-main">
          <div class="task-modal-tabs">
            <button type="button" class="task-tab ${activeTab === "general" ? "active" : ""}" data-task-tab="general">General</button>
            <button type="button" class="task-tab ${activeTab === "documentos" ? "active" : ""}" data-task-tab="documentos">Documentos${draft.documentos.length ? ` (${draft.documentos.length})` : ""}</button>
            ${accesoriosTabs.map((a) => `<button type="button" class="task-tab ${activeTab === a.key ? "active" : ""}" data-task-tab="${a.key}">${a.label}</button>`).join("")}
            ${puedeConectarAccesorio ? `<button type="button" class="task-tab-add" id="taskConectarAccesorioBtn" title="Conectar un accesorio">+</button>` : ""}
          </div>

          <div class="task-modal-content">
            <div class="task-pane ${activeTab === "general" ? "active" : ""}" data-task-pane="general">${buildGeneralTabHtml(draft, mode)}</div>
            <div class="task-pane ${activeTab === "documentos" ? "active" : ""}" data-task-pane="documentos">${buildDocumentosTabHtml(draft, mode)}</div>
            ${accesorioHabilitado("expediente") ? `<div class="task-pane ${activeTab === "expediente" ? "active" : ""}" data-task-pane="expediente">${buildExpedienteTabHtml(draft, mode)}</div>` : ""}
            ${accesorioHabilitado("planillas") ? `<div class="task-pane ${activeTab === "planillas" ? "active" : ""}" data-task-pane="planillas">${buildPlanillasTabHtml()}</div>` : ""}
          </div>
        </div>
        ${buildFeedPanelHtml(draft, mode)}
      </div>

      <div class="task-modal-footer ${editable ? "" : "footer-view"}">${footerHtml()}</div>
    `;

    wireTaskModalTabs();
    wireGeneralTabEvents(draft, mode);
    wireHitosListButtons(draft, mode);
    wireHitoDragReorder(draft, mode);
    wireGanttZoom(draft);
    wireAccordionToggle("datos");
    wireAccordionToggle("hitos");
    wireAccordionToggle("gantt");
    if (editable) wireAddHitoInline(draft);
    wireDocumentosTabEvents(draft, mode);
    if (accesorioHabilitado("expediente")) wireExpedienteTabEvents(draft, mode);
    wireFeedPanel(draft, mode);
    document.getElementById("taskConectarAccesorioBtn")?.addEventListener("click", openConectarAccesorioModal);

    document.getElementById("taskModalCloseBtn").addEventListener("click", () => els.modalTask.close());
    wireFooterEvents();
  }

  els.taskForm.onsubmit = async (e) => {
    e.preventDefault();
    if (mode !== "edit" || !puedeEditar()) return;
    const resp = getSelectedResp(els.taskForm);
    const estadoVal = els.taskForm.querySelector('[name="estado"]')?.value || draft.estado;
    // Pendiente admite quedar sin responsable (se muestra "Sin responsable");
    // cualquier otro estado lo requiere.
    if (!resp && estadoVal !== "Pendiente") { showToast("Selecciona al menos un responsable"); return; }
    const nombreVal = (els.taskForm.querySelector('[name="nombre"]')?.value || "").trim();
    if (!nombreVal) { showToast("El nombre del tema es requerido"); return; }
    const data = Object.fromEntries(new FormData(els.taskForm).entries());
    data.responsable = resp;
    // El input oculto de privacidad (boton candado del header) solo existe en
    // el DOM para el creador de la pizarra (ver lockButtonHtml) — si no esta,
    // se preserva el valor actual en vez de asumir false (evita que un editor
    // no-creador lo desmarque sin querer al no tener control para tocarlo).
    const privadoInputEl = els.taskForm.querySelector('[name="privado"]');
    data.privado = privadoInputEl ? privadoInputEl.value === "1" : draft.privado;
    const hasExp = document.getElementById("taskHasExpChk")?.checked;
    const gdeHidden = document.getElementById("tarea-gdeNumeroHidden");
    data.expediente = hasExp ? (gdeHidden ? gdeHidden.value.trim() : (draft.expediente || "")) : "";
    delete data.numero;

    Object.assign(draft, data);
    const fechaHitos = fechaLimiteDesdeHitos(draft);
    if (fechaHitos) draft.fechaLimite = fechaHitos;
    // El <select name="estado"> sigue ofreciendo nombres (STATES); se resuelve
    // a la columna real de la pizarra actual para persistir columna_id.
    const selCol = state.columnas.find((c) => c.nombre === draft.estado);
    if (selCol) { draft.columnaId = selCol.id; draft.esInicial = selCol.esInicial; draft.esFinal = selCol.esFinal; draft.esArchivado = selCol.esArchivado; }
    draft.ultimaActualizacion = fmtDate(new Date());
    if (esTemaFinalizado(draft)) {
      if (!draft.fechaCierre) {
        draft.fechaCierre = fmtDate(new Date());
        draft.cerradoPor = activeUserName();
      }
    } else if (draft.fechaCierre) {
      // Se revierte el cierre: limpiar fechaCierre para que los dias
      // restantes vuelvan a contar contra hoy.
      draft.fechaCierre = "";
      draft.cerradoPor = "";
    }

    const submitBtn = els.taskForm.querySelector('[value="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    // Solo registra actividad si algun campo del tema realmente cambio --
    // tareaSnapshot se capturo al entrar en modo edicion (enterEditMode);
    // apretar "Guardar cambios" sin tocar nada no debe dejar un movimiento
    // fantasma en el feed.
    const huboCambios = isEdit && JSON.stringify(tareaSnapshot) !== JSON.stringify(snapshotTareaFields(draft));
    const ok = await withBusy(async () => {
      if (isEdit) {
        await dataApi.updateTema(draft.id, draft);
        if (huboCambios) await dataApi.logActivity(draft.id, "Tema editado");
      } else {
        draft.creadoPor = activeUserId();
        await dataApi.createTema(draft);
        await dataApi.logActivity(draft.id, "Tema creado");
        // Hitos agregados en memoria antes de guardar el tema nuevo.
        for (const h of (draft.hitos || [])) await dataApi.createHito(draft.id, h);
      }
      await reloadState();
    });
    if (submitBtn) submitBtn.disabled = false;
    if (!ok) return;

    if (isEdit) {
      mode = "view";
      render(currentTab());
    } else {
      els.modalTask.close();
    }
  };

  render("general");
}

// Tema nuevo con los valores por defecto (formulario y fila vacia de la Tabla).
function nuevoTemaDraft(id, defaultEstado = "Pendiente") {
  const defaultCol = state.columnas.find((c) => c.nombre === defaultEstado)
    || state.columnas.find((c) => c.esInicial)
    || state.columnas[0]
    || null;
  return {
    id,
    nombre: "", solicitante: "", etiquetas: [],
    prioridad: "Media", responsable: state.config.currentUser,
    columnaId: defaultCol ? defaultCol.id : null,
    estado: defaultCol ? defaultCol.nombre : defaultEstado,
    esInicial: defaultCol ? defaultCol.esInicial : true,
    esFinal: defaultCol ? defaultCol.esFinal : false,
    esArchivado: defaultCol ? defaultCol.esArchivado : false,
    expediente: "", gde: "",
    fechaInicio: fmtDate(new Date()), fechaLimite: fmtDate(new Date()),
    descripcion: "", privado: false, usaHitos: true,
    hitos: [], comentarios: [], documentos: [],
    historial: [{ event: "Tema creado", at: fmtDate(new Date()), by: activeUserName() }],
    ultimaActualizacion: fmtDate(new Date()),
    __persisted: false  // aun no existe en Supabase
  };
}

async function openTemaForm(existing = null, defaultEstado = "Pendiente", opts = {}) {
  const isEdit = Boolean(existing);
  const draft = existing || nuevoTemaDraft(await nextTemaId(), defaultEstado);
  const mode = opts.mode || (isEdit ? "view" : "edit");
  renderTaskFormShell(draft, isEdit, mode);
  els.modalTask.showModal();
  if (opts.activeTab) {
    const tabBtn = els.taskForm.querySelector(`.task-tab[data-task-tab="${opts.activeTab}"]`);
    if (tabBtn) tabBtn.click();
  }
}

// =========================================================
// Hito edit modal (separate, small dialog — dialog#modalForm)
// =========================================================
// Dialogo chico de edicion rapida (alcanzable p.ej. desde la fila de un hito
// en la tabla de Expedientes). No tiene UI de dependencias — eso vive en el
// panel expandible del tab "Hitos" del modal de tema. La fecha que se carga
// aca es fechaManual (el "ancla" cuando el hito no tiene predecesor o esta
// en modo 'fecha'); fechaInicio/fechaLimite se recalculan solas al guardar.
function openHitoForm(tema, existing = null, opts = {}) {
  const isEdit = Boolean(existing);
  const hasOwnExp = Boolean(existing?.expediente);
  els.dynamicForm.innerHTML = `
    <h3>${isEdit ? "Editar hito" : `Nuevo hito para ${tema.id}`}</h3>
    <label>Nombre<input name="nombre" value="${escHtml(existing?.nombre || "")}" required /></label>
    <div class="row">
      ${buildRespSelector(existing?.responsable || tema.responsable)}
      <label>Estado<select name="estado">${STATES.map((s) => `<option ${existing?.estado === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    </div>
    <div class="row">
      <label>Vencimiento
        <span class="fecha-with-badge">
          <input type="date" name="fechaManual" id="hitoFechaLimiteInput" value="${existing?.fechaManual || existing?.fechaLimite || ""}" required />
          ${diasRestantesBadge(existing?.fechaLimite || "", existing?.estado === "Cerrado" ? existing?.fechaCierre : null, "hitoDiasBadge")}
        </span>
      </label>
      <label>Duración propia (días)<input type="number" name="duracionPropia" value="${existing?.duracionPropia ?? 4}" min="1" step="1" /></label>
    </div>
    ${existing?.predecesorId ? `<p class="gde-own-inherited">Este hito depende de otro — para tocar la dependencia usá el tab Hitos del tema.</p>` : ""}
    <label>Descripcion<textarea name="descripcion">${escHtml(existing?.descripcion || "")}</textarea></label>
    <label style="display:flex;flex-direction:row;align-items:center;gap:8px;font-size:13px;color:var(--text)">
      <input type="checkbox" id="hitoOwnExpChk" ${hasOwnExp ? "checked" : ""} style="width:auto" />
      Este hito tiene expediente propio
    </label>
    <p id="hitoExpInherited" class="gde-own-inherited ${hasOwnExp ? "hidden" : ""}">${tema.expediente ? `Sin expediente propio · hereda ${escHtml(tema.expediente)} del tema` : "Sin expediente propio · el tema tampoco tiene expediente asociado"}</p>
    <div id="hitoExpWrap" class="${hasOwnExp ? "" : "hidden"}">${buildGdeToggleWidget(existing?.expediente || "")}</div>
    <div class="btn-group">
      ${isEdit && puedeEliminar() ? `<button type="button" class="ghost" id="hitoDeleteBtn" style="color:#dc2626;margin-right:auto">${icon("papelera", 14)} Eliminar</button>` : ""}
      <button class="primary" value="submit">Guardar</button>
      <button class="ghost" type="button" id="hitoCancelBtn">Cancelar</button>
    </div>
  `;
  initRespDropdowns(els.dynamicForm);
  wireGdeToggleWidget(document.getElementById("hitoExpWrap").querySelector("[data-gde-toggle]"), existing?.expediente || "", "pegar", "hito-");
  const hitoEstadoSelect = els.dynamicForm.querySelector('[name="estado"]');
  const getHitoFechaCierre = () => {
    const currentEstado = hitoEstadoSelect ? hitoEstadoSelect.value : existing?.estado;
    return currentEstado === "Cerrado" ? (existing?.fechaCierre || fmtDate(new Date())) : null;
  };
  const updateHitoDiasBadge = wireDiasBadge(document.getElementById("hitoFechaLimiteInput"), document.getElementById("hitoDiasBadge"), getHitoFechaCierre);
  hitoEstadoSelect?.addEventListener("change", () => updateHitoDiasBadge && updateHitoDiasBadge());

  const ownExpChk = document.getElementById("hitoOwnExpChk");
  const expWrap = document.getElementById("hitoExpWrap");
  const inheritedMsg = document.getElementById("hitoExpInherited");
  ownExpChk.addEventListener("change", () => {
    expWrap.classList.toggle("hidden", !ownExpChk.checked);
    inheritedMsg.classList.toggle("hidden", ownExpChk.checked);
  });

  document.getElementById("hitoCancelBtn").addEventListener("click", () => els.modalForm.close());

  if (isEdit && puedeEliminar()) {
    document.getElementById("hitoDeleteBtn").addEventListener("click", () => {
      els.modalForm.close();
      deleteHito(tema, existing.id, opts);
    });
  }

  els.dynamicForm.onsubmit = async (e) => {
    e.preventDefault();
    const resp = getSelectedResp(els.dynamicForm);
    if (!resp) { showToast("Selecciona al menos un responsable"); return; }
    const data = Object.fromEntries(new FormData(els.dynamicForm).entries());
    data.responsable = resp;
    data.duracionPropia = Math.max(1, parseInt(data.duracionPropia, 10) || 4);
    const hiddenExp = document.getElementById("hito-gdeNumeroHidden");
    data.expediente = ownExpChk.checked ? (hiddenExp?.value.trim() || "") : "";
    delete data.numero;

    const persisted = isPersistedTema(tema);
    const targetHito = isEdit
      ? Object.assign(existing, data)
      : { id: nextHitoId(tema), predecesorId: null, tipoVinculo: null, modoFecha: "fecha", desfasajeDias: null, ...data };
    if (targetHito.estado === "Cerrado") {
      if (!targetHito.fechaCierre) targetHito.fechaCierre = fmtDate(new Date());
    } else if (targetHito.fechaCierre) {
      // Se revierte el cierre: limpiar fechaCierre para que los dias
      // restantes vuelvan a contar contra hoy.
      targetHito.fechaCierre = "";
    }

    if (!isEdit) tema.hitos.push(targetHito);
    const fechasAntes = new Map(tema.hitos.map((h) => [h.id, `${h.fechaInicio}|${h.fechaLimite}`]));
    calcularCascadaHitos(tema.hitos);
    const cambiados = tema.hitos.filter((h) => h.id === targetHito.id || fechasAntes.get(h.id) !== `${h.fechaInicio}|${h.fechaLimite}`);

    if (persisted) {
      const ok = await withBusy(async () => {
        if (isEdit) {
          for (const h of cambiados) await dataApi.updateHito(h.id, h);
          await dataApi.logActivity(tema.id, `Hito ${existing.id} editado`, { hitoId: existing.id });
        } else {
          await dataApi.createHito(tema.id, targetHito);
          await dataApi.logActivity(tema.id, "Hito agregado", { hitoId: targetHito.id });
        }
      });
      if (!ok) { if (!isEdit) tema.hitos.pop(); return; }
    }
    tema.historial.push({ event: isEdit ? `Hito ${existing.id} editado` : "Hito agregado", at: fmtDate(new Date()), by: activeUserName() });
    tema.ultimaActualizacion = fmtDate(new Date());
    await sincronizarFechaTema(tema);
    els.modalForm.close();
    renderAll();
    if (opts.onSaved) opts.onSaved(); else openTemaFormById(tema.id, { activeTab: "general" });
  };
  els.modalForm.showModal();
}

async function deleteHito(tema, hitoId, opts = {}) {
  if (!confirm("Eliminar hito?")) return;
  if (isPersistedTema(tema)) {
    const ok = await withBusy(async () => {
      await dataApi.deleteHito(hitoId);
      await dataApi.logActivity(tema.id, `Hito ${hitoId} eliminado`, { hitoId });
    });
    if (!ok) return;
  }
  tema.hitos = tema.hitos.filter((h) => h.id !== hitoId);
  tema.historial.push({ event: `Hito ${hitoId} eliminado`, at: fmtDate(new Date()), by: activeUserName() });
  tema.ultimaActualizacion = fmtDate(new Date());
  await sincronizarFechaTema(tema);
  renderAll();
  if (opts.onSaved) opts.onSaved(); else openTemaFormById(tema.id, { activeTab: "general" });
}

// =========================================================
// GDE número builder widget
// =========================================================
const GDE_TIPOS = ["EX","IF","NO","RE","DI","PV","DE","DP","NR","PE"];
const GDE_ECOSISTEMAS = ["APN","GCBA","PBA","CABA","PMN"];

function parseGdeNumero(numero) {
  const anioActual = String(new Date().getFullYear());
  const vacio = { tipo: "EX", anio: anioActual, num: "", ecosistema: "APN", reparticion: "" };
  if (!numero) return vacio;
  // Formato real: EX-2024-106335934--APN-SOP#MEC  (separador "--" entre número y ecosistema)
  const sepIdx = numero.indexOf("--");
  if (sepIdx !== -1) {
    const left  = numero.substring(0, sepIdx).split("-");
    const right = numero.substring(sepIdx + 2).split("-");
    return {
      tipo:        left[0]  || "EX",
      anio:        left[1]  || anioActual,
      num:         left[2]  || "",
      ecosistema:  right[0] || "APN",
      reparticion: right.slice(1).join("-") || ""
    };
  }
  // Fallback: separador " - " (formato antiguo) o guión simple
  const legacyIdx = numero.indexOf(" - ");
  if (legacyIdx !== -1) {
    const left  = numero.substring(0, legacyIdx).split("-");
    const right = numero.substring(legacyIdx + 3).split("-");
    return {
      tipo:        left[0]  || "EX",
      anio:        left[1]  || anioActual,
      num:         left[2]  || "",
      ecosistema:  right[0] || "APN",
      reparticion: right.slice(1).join("-") || ""
    };
  }
  // Fallback: guión simple (EX-2022-94776460-APN-CEFISU#MDS)
  const parts = numero.split("-");
  return {
    tipo:        parts[0] || "EX",
    anio:        parts[1] || anioActual,
    num:         parts[2] || "",
    ecosistema:  parts[3] || "APN",
    reparticion: parts.slice(4).join("-") || ""
  };
}

function buildGdeWidget(existingNumero, idPrefix = "") {
  const p = parseGdeNumero(existingNumero);
  const tipoOpts = GDE_TIPOS.map((t) => `<option ${p.tipo === t ? "selected" : ""}>${t}</option>`).join("");
  const ecoOpts  = GDE_ECOSISTEMAS.map((e) => `<option ${p.ecosistema === e ? "selected" : ""}>${e}</option>`).join("");
  return `
    <fieldset class="gde-widget">
      <legend>Número de expediente GDE</legend>
      <div class="gde-parts">
        <label class="gde-part-label">
          <span>Tipo</span>
          <select id="${idPrefix}gdeTipo" class="gde-part-input" style="width:72px">${tipoOpts}</select>
        </label>
        <span class="gde-dash">-</span>
        <label class="gde-part-label">
          <span>Año</span>
          <input id="${idPrefix}gdeAnio" class="gde-part-input" value="${escHtml(p.anio)}" maxlength="4" style="width:62px;text-align:center" />
        </label>
        <span class="gde-dash">-</span>
        <label class="gde-part-label">
          <span>Número</span>
          <input id="${idPrefix}gdeNum" class="gde-part-input" value="${escHtml(p.num)}" placeholder="12345678" style="width:116px;text-align:center" />
        </label>
        <span class="gde-dash gde-dash-wide">--</span>
        <label class="gde-part-label">
          <span>Ecosistema</span>
          <select id="${idPrefix}gdeEco" class="gde-part-input" style="width:72px">${ecoOpts}</select>
        </label>
        <span class="gde-dash">-</span>
        <label class="gde-part-label">
          <span>Repartición</span>
          <input id="${idPrefix}gdeRep" class="gde-part-input" value="${escHtml(p.reparticion)}" placeholder="DGDA#MEC" style="width:130px" />
        </label>
      </div>
      <div class="gde-preview-row">
        <span class="gde-preview-label">Número completo:</span>
        <code id="${idPrefix}gdePreviewCode" class="gde-preview-code">${escHtml(existingNumero || "—")}</code>
        <button type="button" id="${idPrefix}btnGdeWidgetOpen" class="action gde-form-btn">${icon("enlace", 14)} Buscar en GDE</button>
      </div>
      <input type="hidden" name="numero" id="${idPrefix}gdeNumeroHidden" value="${escHtml(existingNumero || "")}" />
    </fieldset>`;
}

function wireGdeWidget(idPrefix = "") {
  const fields = ["gdeTipo","gdeAnio","gdeNum","gdeEco","gdeRep"].map((f) => idPrefix + f);
  const update = () => {
    const v = (id) => (document.getElementById(id)?.value || "").trim().toUpperCase();
    const tipo = v(`${idPrefix}gdeTipo`), anio = v(`${idPrefix}gdeAnio`), num = v(`${idPrefix}gdeNum`);
    const eco  = v(`${idPrefix}gdeEco`),  rep  = v(`${idPrefix}gdeRep`);
    const left  = [tipo, anio, num].filter(Boolean).join("-");
    const right = [eco, rep].filter(Boolean).join("-");
    // Separador "--" (doble guión) entre número y ecosistema
    const full = left && right ? `${left}--${right}` : left || right;
    const preview = document.getElementById(`${idPrefix}gdePreviewCode`);
    const hidden  = document.getElementById(`${idPrefix}gdeNumeroHidden`);
    if (preview) preview.textContent = full || "—";
    if (hidden)  hidden.value = full;
  };
  fields.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", update);
    if (el) el.addEventListener("change", update);
  });
  const btnGde = document.getElementById(`${idPrefix}btnGdeWidgetOpen`);
  if (btnGde) {
    btnGde.addEventListener("click", () => {
      const num = document.getElementById(`${idPrefix}gdeNumeroHidden`)?.value.trim();
      if (num) openGDE(num);
      else showToast("Completa el número de expediente primero");
    });
  }
  update();
}

// =========================================================
// GDE toggle widget — "Pegar número" / "Armar por partes"
// =========================================================
function buildGdeToggleWidget(existingNumero, initialMode) {
  const mode = initialMode || "pegar";
  return `
    <div class="gde-toggle-wrap" data-gde-toggle>
      <div class="gde-mode-toggle">
        <button type="button" class="gde-mode-btn ${mode === "pegar" ? "active" : ""}" data-gde-mode-btn="pegar">Pegar número</button>
        <button type="button" class="gde-mode-btn ${mode === "armar" ? "active" : ""}" data-gde-mode-btn="armar">Armar por partes</button>
      </div>
      <div class="gde-mode-body" data-gde-mode-body></div>
    </div>`;
}

function renderGdeModeBody(wrap, mode, numero, idPrefix = "") {
  const body = wrap.querySelector("[data-gde-mode-body]");
  if (!body) return;
  if (mode === "armar") {
    body.innerHTML = buildGdeWidget(numero, idPrefix);
    wireGdeWidget(idPrefix);
  } else {
    body.innerHTML = `
      <div class="gde-paste-row">
        <input type="text" class="gde-paste-input" id="${idPrefix}gdePasteInput" placeholder="EX-2024-106335934--APN-SOP#MEC" value="${escHtml(numero || "")}" />
        <button type="button" class="action gde-form-btn" id="${idPrefix}btnGdeVerificar">${icon("enlace", 14)} Verificar</button>
      </div>
      <div class="gde-preview-row">
        <span class="gde-preview-label">Número completo:</span>
        <code id="${idPrefix}gdePreviewCode" class="gde-preview-code">${escHtml(numero || "—")}</code>
      </div>
      <input type="hidden" name="numero" id="${idPrefix}gdeNumeroHidden" value="${escHtml(numero || "")}" />`;
    wireGdePasteMode(idPrefix);
  }
}

function wireGdePasteMode(idPrefix = "") {
  const input = document.getElementById(`${idPrefix}gdePasteInput`);
  const hidden = document.getElementById(`${idPrefix}gdeNumeroHidden`);
  const preview = document.getElementById(`${idPrefix}gdePreviewCode`);
  if (!input || !hidden || !preview) return;
  const update = () => {
    const raw = input.value.trim();
    if (!raw) { hidden.value = ""; preview.textContent = "—"; return; }
    const p = parseGdeNumero(raw);
    const left = [p.tipo, p.anio, p.num].filter(Boolean).join("-");
    const right = [p.ecosistema, p.reparticion].filter(Boolean).join("-");
    const full = left && right ? `${left}--${right}` : (left || right);
    hidden.value = full || raw;
    preview.textContent = hidden.value || "—";
  };
  input.addEventListener("input", update);
  const btn = document.getElementById(`${idPrefix}btnGdeVerificar`);
  if (btn) {
    btn.addEventListener("click", () => {
      const num = hidden.value.trim();
      if (num) openGDE(num);
      else showToast("Completa el número de expediente primero");
    });
  }
  update();
}

function wireGdeToggleWidget(wrap, existingNumero, initialMode, idPrefix = "") {
  if (!wrap) return;
  let mode = initialMode || "pegar";
  renderGdeModeBody(wrap, mode, existingNumero, idPrefix);
  wrap.querySelectorAll("[data-gde-mode-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.gdeModeBtn;
      if (newMode === mode) return;
      const currentHidden = document.getElementById(`${idPrefix}gdeNumeroHidden`);
      const currentNumero = currentHidden ? currentHidden.value.trim() : existingNumero;
      mode = newMode;
      wrap.querySelectorAll("[data-gde-mode-btn]").forEach((b) => b.classList.toggle("active", b.dataset.gdeModeBtn === mode));
      renderGdeModeBody(wrap, mode, currentNumero, idPrefix);
    });
  });
}

// onCreated(numero): si se pasa, el submit de un expediente NUEVO evita
// reloadState() (reemplazaria state.temas completo mientras el modal de
// tema sigue abierto -- dejaria huerfano el "draft" que ese modal edita,
// ver comentario en ensureBoardRealtimeSubscription mas arriba sobre por
// que el refresh de Realtime se difiere con un modal abierto). En cambio
// empuja el registro a mano a state.expedientes y solo re-renderiza el tab
// Expedientes, y le devuelve el numero recien creado al llamador.
function openExpedienteForm(existing = null, onCreated = null) {
  const isEdit = Boolean(existing?.numero);
  els.dynamicForm.innerHTML = `
    <h3>${isEdit ? "Editar expediente" : "Nuevo expediente"}</h3>
    ${buildGdeWidget(existing?.numero || "")}
    <div class="row">
      <label>Tema asociado<input name="temaAsociado" value="${escHtml(existing?.temaAsociado || "")}" /></label>
      ${buildRespSelector(existing?.responsable || state.config.currentUser)}
    </div>
    <div class="row">
      <label>Inicio<input type="date" name="fechaInicio" value="${existing?.fechaInicio || fmtDate(new Date())}" /></label>
      <label>Vencimiento<input type="date" name="fechaLimite" value="${existing?.fechaLimite || fmtDate(new Date())}" /></label>
    </div>
    <label>Estado<select name="estado">${["Activo","En revision","Cerrado"].map((s) => `<option ${existing?.estado === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    <div class="btn-group">
      <button class="primary" value="submit">Guardar</button>
      <button class="ghost js-close-modal-form" type="button">Cancelar</button>
    </div>
  `;
  wireGdeWidget();
  initRespDropdowns(els.dynamicForm);
  els.dynamicForm.onsubmit = async (e) => {
    e.preventDefault();
    const numero = document.getElementById("gdeNumeroHidden")?.value.trim();
    if (!numero) { showToast("Completa el número de expediente"); return; }
    const resp = getSelectedResp(els.dynamicForm);
    if (!resp) { showToast("Selecciona al menos un responsable"); return; }
    const data = Object.fromEntries(new FormData(els.dynamicForm).entries());
    data.numero = numero;
    data.responsable = resp;
    data.ultimaActualizacion = fmtDate(new Date());
    const ok = await withBusy(async () => {
      if (isEdit) {
        await dataApi.updateExpediente(existing.numero, data);
        await reloadState();
      } else {
        await dataApi.createExpediente(data);
        if (onCreated) {
          state.expedientes.push({
            numero: data.numero, gde: data.gde || "", temaAsociado: data.temaAsociado || "",
            fechaInicio: data.fechaInicio || "", fechaLimite: data.fechaLimite || "",
            ultimaActualizacion: data.ultimaActualizacion || "", responsable: data.responsable || "",
            estado: data.estado || "Activo", documentos: [], historial: []
          });
          renderExpedientes();
        } else {
          await reloadState();
        }
      }
    });
    if (!ok) return;
    els.modalForm.close();
    if (!isEdit && onCreated) onCreated(data.numero);
  };
  els.modalForm.showModal();
}

// =========================================================
// Notas -- bloc de notas libres por pizarra (ver supabase/migrations/034
// a 037). Cualquier colaborador con permiso de edicion puede editar/
// borrar cualquier nota, no solo la propia (a diferencia de comentarios).
// Tocar CUALQUIER nota (suelta o agrupada) abre siempre la misma ventana
// emergente (ver .nota-popup-shell en styles.css): tamaño y ubicacion
// fijos, header con Volver/Cerrar pegado arriba, footer de acciones
// pegado abajo, y el contenido del medio con su propio scroll si no
// entra. Una nota suelta se ve y edita exactamente igual que una
// agrupada (openNotaDetailPopup/openNotaDetailEditForm con grupoId=null),
// ya no hay un modo de edicion aparte in-line en la grilla.
// =========================================================
let notaPopupQuillInstance = null;
let notaGrupoFiltro = ""; // "" = todas (grupos colapsados en tiles); "__sin_grupo__"
// Si la vista actual del popup es el formulario de edicion y tiene cambios
// sin guardar -- lo marca openNotaDetailEditForm, lo resetea cualquiera de
// las tres funciones openNotaGroupPopup/openNotaDetailPopup/
// openNotaDetailEditForm al renderizar su vista. Vive a nivel de modulo
// (no como variable local de closure) porque el click afuera del dialog y
// la tecla Escape -- ver bindEvents -- necesitan poder leerlo desde
// afuera de openNotaDetailEditForm.
let notaPopupDirty = false;

// Mismo criterio para cerrar el popup sin importar como se dispare: boton
// X, click en el backdrop (afuera de la nota) o tecla Escape. Si hay
// cambios sin guardar en el formulario de edicion, avisa y NO cierra; si
// no, cierra igual que un Cancelar.
function closeNotaPopupOrWarn() {
  if (notaPopupDirty) { showToast("Tenés cambios sin guardar. Guardalos o cancelá antes de cerrar."); return; }
  els.modalForm.close();
}
function notaGrupoNombre(id) {
  const g = (state.notasGrupos || []).find((x) => x.id === id);
  return g ? g.nombre : "";
}

// Orden a asignarle a una nota que ENTRA a grupoId (recien creada, o
// movida desde otro grupo/suelta) para que caiga al final de la lista
// manual existente, en vez de competir por la posicion 0 con lo que ya
// este ahi (ver migrations/037_notas_orden.sql).
function nextOrdenEnGrupo(grupoId) {
  const existentes = state.notas.filter((n) => n.grupoId === grupoId).map((n) => n.orden ?? 0);
  return existentes.length ? Math.max(...existentes) + 1 : 0;
}

// "Springboard": el dialog ya anima fade+scale(.96→1) desde el centro
// (regla generica de dialog#modalForm, compartida con Expedientes/
// Responsables/etc). Para una nota/grupo conviene que arranque desde
// donde se tocó -- la tarjeta o el tile -- como al abrir una carpeta de
// apps en un celular, asi que se calcula un transform-origin dinamico en
// vez de tocar la animacion generica. El dialog todavia esta
// display:none en este momento (no se puede medir su rect real), pero su
// tamaño es fijo via .nota-popup-shell y queda centrado por default, asi
// que se puede predecir sin medirlo. Se resetea al cerrar (ver
// bindEvents, listener "close" de els.modalForm).
function prepareNotaPopupOpen(originEl) {
  if (!els.modalForm) return;
  els.modalForm.classList.add("nota-popup-open");
  if (!originEl) { els.modalForm.style.transformOrigin = ""; return; }
  const rect = originEl.getBoundingClientRect();
  const dialogW = Math.min(660, window.innerWidth * 0.96);
  const dialogH = Math.min(616, window.innerHeight * 0.84);
  const dialogLeft = (window.innerWidth - dialogW) / 2;
  const dialogTop = (window.innerHeight - dialogH) / 2;
  const originX = (rect.left + rect.width / 2) - dialogLeft;
  const originY = (rect.top + rect.height / 2) - dialogTop;
  els.modalForm.style.transformOrigin = `${originX}px ${originY}px`;
}

// Pills "Todas"/"Sin grupo" filtran la grilla principal; un grupo puntual
// no filtra -- directamente abre su popup (mismo destino que tocar el
// tile), para no mantener un tercer modo de vista intermedio.
function renderNotaGrupoPills() {
  if (!els.notaGrupoPills) return;
  const grupos = (state.notasGrupos || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  const pill = (value, label, deletable) => `
    <button type="button" class="pill nota-grupo-pill ${notaGrupoFiltro === value ? "active" : ""}" data-nota-grupo-filter="${escHtml(value)}">
      ${escHtml(label)}
      ${deletable && puedeEditar() ? `<span class="nota-grupo-pill-x" data-nota-grupo-delete="${value}" title="Eliminar grupo">${icon("cerrar", 10)}</span>` : ""}
    </button>`;
  els.notaGrupoPills.innerHTML = [
    pill("", "Todas", false),
    pill("__sin_grupo__", "Sin grupo", false),
    ...grupos.map((g) => pill(g.id, g.nombre, true))
  ].join("");

  els.notaGrupoPills.querySelectorAll("[data-nota-grupo-filter]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (e.target.closest("[data-nota-grupo-delete]")) return;
      const value = btn.dataset.notaGrupoFilter;
      if (value === "" || value === "__sin_grupo__") { notaGrupoFiltro = value; renderNotas(); }
      else openNotaGroupPopup(value, btn);
    });
  });
  els.notaGrupoPills.querySelectorAll("[data-nota-grupo-delete]").forEach((x) => {
    x.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!confirm("Eliminar este grupo? Las notas quedan sin grupo, no se borran.")) return;
      const id = x.dataset.notaGrupoDelete;
      const ok = await withBusy(async () => {
        await dataApi.deleteNotaGrupo(id);
        await reloadState();
      });
      if (ok) showToast("Grupo eliminado");
    });
  });
}

// Siempre en miniatura (altura fija via CSS, ver .nota-card en
// styles.css): el preview del contenido se recorta igual para todas,
// sin importar cuanto texto tenga la nota. Clic en cualquier parte de la
// tarjeta abre el detalle como ventana emergente (wireNotaCards) -- ya
// no hay botones de Editar/Eliminar en la grilla, esos viven adentro del
// popup, igual que en una nota agrupada.
// Un chip por tema vinculado (una nota puede tener varios, ver
// 039_notas_varios_temas.sql). Los ids de temas que ya no existen se omiten.
function notaTemaChipsHtml(n) {
  const etiquetas = (n.etiquetas || []).map((et) => etiquetaChipHtml(et)).join("");
  return etiquetas + (n.temaIds || [])
    .map((id) => state.temas.find((t) => t.id === id))
    .filter(Boolean)
    .map((t) => `<button type="button" class="nota-chip nota-chip-link" data-nota-open-tema="${escHtml(t.id)}">${icon("enlace", 11)} ${escHtml(t.nombre)}</button>`)
    .join("");
}

function notaReadCardHtml(n) {
  const chips = notaTemaChipsHtml(n);
  return `
    <article class="nota-card" data-nota-id="${n.id}" ${puedeEditar() ? 'draggable="true"' : ""}>
      <div class="nota-card-titulo">${escHtml(n.titulo || "Sin titulo")}</div>
      ${chips ? `<div class="nota-card-chips">${chips}</div>` : ""}
      <div class="nota-card-body nota-rich-preview">${n.contenido || ""}</div>
      <div class="nota-card-meta">${n.autor ? escHtml(n.autor) + " · " : ""}${fmtDateTimeNice(n.updatedAt)}</div>
    </article>`;
}

// Tile tipo "carpeta" que representa UN grupo entero en la grilla principal
// (vista "Todas"): clic abre el popup con la lista de notas de adentro,
// igual gesto que una carpeta de apps en un celular. El mini-stack de
// arriba es solo un preview (hasta 4 titulos), no son clickeables por si
// solos.
// Preview tipo carpeta de iOS: el stack se adapta a cuantas notas hay
// realmente adentro (1 = un bloque ancho, 2 = dos lado a lado, 3 = uno
// arriba + dos abajo, 4+ = grilla 2x2 con un "+N" en el ultimo lugar en
// vez de la 4ta nota real). stack-<n> (n=1..4) define el grid-template-
// columns en CSS; cada chip entra con una animacion escalonada
// (nota-group-card-stack .nota-group-card-chip, ver styles.css) para que
// se sienta una transicion, no un refresco brusco.
function notaGroupCardHtml(grupo, notasDelGrupo) {
  const total = notasDelGrupo.length;
  const stackCount = Math.min(total, 4);
  const preview = notasDelGrupo.slice(0, total > 4 ? 3 : 4);
  const chips = preview.map((n) => `<span class="nota-group-card-chip">${escHtml(n.titulo || "Sin titulo")}</span>`);
  if (total > 4) chips.push(`<span class="nota-group-card-chip nota-group-card-chip-more">+${total - 3}</span>`);
  return `
    <article class="nota-card nota-group-card" data-nota-group="${grupo.id}">
      <div class="nota-card-titulo">${icon("carpeta", 13)} ${escHtml(grupo.nombre)}</div>
      <div class="nota-group-card-stack stack-${stackCount}">
        ${chips.join("")}
      </div>
      <div class="nota-card-meta">${total} nota${total === 1 ? "" : "s"}</div>
    </article>`;
}

function renderNotas() {
  if (!els.notasGrid) return;
  renderNotaGrupoPills();

  const soloSinGrupo = notaGrupoFiltro === "__sin_grupo__";
  let notas = (state.notas || []).slice().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  if (soloSinGrupo) notas = notas.filter((n) => !n.grupoId);

  const cards = [];
  if (soloSinGrupo) {
    notas.forEach((n) => cards.push(notaReadCardHtml(n)));
  } else {
    // Vista "Todas": las notas agrupadas se colapsan en UN tile por grupo
    // (una sola vez cada uno); las sueltas se ven igual que siempre.
    const gruposVistos = new Set();
    notas.forEach((n) => {
      if (n.grupoId) {
        if (gruposVistos.has(n.grupoId)) return;
        gruposVistos.add(n.grupoId);
        const grupo = (state.notasGrupos || []).find((g) => g.id === n.grupoId) || { id: n.grupoId, nombre: "Grupo" };
        // Mismo orden manual que el popup del grupo (ver openNotaGroupPopup),
        // no el updatedAt desc del resto de la grilla -- asi el preview del
        // tile no "salta" respecto de como se ve la lista de adentro.
        const delGrupo = notas.filter((x) => x.grupoId === n.grupoId).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
        cards.push(notaGroupCardHtml(grupo, delGrupo));
      } else {
        cards.push(notaReadCardHtml(n));
      }
    });
  }

  els.notasGrid.innerHTML = cards.length
    ? cards.join("")
    : `<p style="color:var(--muted)">Todavia no hay notas${soloSinGrupo ? " sin grupo" : " en esta pizarra"}.${puedeEditar() ? ' Crea la primera con "+ Nueva nota".' : ""}</p>`;

  wireNotaCards();
}

// =========================================================
// Popups de nota (lista de un grupo -> detalle de una nota -> editar).
// Reusan el dialog generico els.modalForm/els.dynamicForm (mismo que
// Expedientes/Responsables). Las tres vistas navegan DENTRO del mismo
// dialog ya abierto (showModal() en un <dialog> ya abierto tira
// InvalidStateError) -- "Volver"/"Cancelar" solo reemplazan el innerHTML,
// no abren un dialog nuevo encima. Las tres envuelven su contenido en
// <div class="nota-popup-shell"> (tamaño y posicion fijos, header/footer
// pegados arriba/abajo, scroll propio en el medio -- ver styles.css) para
// que la ventana se sienta igual sin importar que vista este mostrando.
// originEl (opcional, solo importa en la apertura fresca) es el elemento
// que se tocó para llegar aca -- ver prepareNotaPopupOpen.
// =========================================================
function openNotaGroupPopup(grupoId, originEl = null) {
  notaPopupDirty = false;
  const grupo = (state.notasGrupos || []).find((g) => g.id === grupoId) || { id: grupoId, nombre: "Grupo" };
  // Orden manual (arrastrar en la lista de abajo), no updatedAt -- ver
  // migrations/037_notas_orden.sql.
  const notas = (state.notas || []).filter((n) => n.grupoId === grupoId).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  els.dynamicForm.innerHTML = `
    <div class="nota-popup-shell">
      <div class="nota-popup-head-row">
        <button type="button" class="ghost nota-popup-back" id="notaGroupBackBtn">${icon("chevronIzquierda", 13)} Volver</button>
        <button type="button" class="icon-btn" id="notaGroupCloseBtn" title="Cerrar" aria-label="Cerrar">${icon("cerrar", 16)}</button>
      </div>
      <div class="nota-popup-scroll">
        <div class="nota-group-popup-head">
          ${icon("carpeta", 16)}
          <input type="text" id="notaGroupNombreInput" class="nota-group-popup-nombre" maxlength="60" value="${escHtml(grupo.nombre)}" ${puedeEditar() ? "" : "disabled"} />
        </div>
        <div class="nota-group-popup-list" id="notaGroupPopupList">
          ${notas.length ? notas.map((n) => `
            <div class="nota-group-popup-item" data-nota-id="${n.id}" ${puedeEditar() ? 'draggable="true"' : ""}>
              <div class="nota-group-popup-item-open" data-nota-id="${n.id}" draggable="false">
                <div class="nota-group-popup-item-head">
                  <span class="nota-group-popup-item-titulo">${escHtml(n.titulo || "Sin titulo")}</span>
                  <span class="nota-group-popup-item-meta">${fmtDateTimeNice(n.updatedAt)}</span>
                </div>
                <div class="nota-group-popup-item-preview nota-rich-preview">${n.contenido || ""}</div>
              </div>
              ${puedeEditar() ? `<button type="button" class="nota-group-popup-item-remove" data-nota-remove="${n.id}" draggable="false" title="Quitar del grupo" aria-label="Quitar del grupo">${icon("cerrar", 12)}</button>` : ""}
            </div>
          `).join("") : `<p style="color:var(--muted)">Este grupo todavia no tiene notas.</p>`}
        </div>
      </div>
      ${puedeEditar() ? `
        <div class="nota-popup-footer-row">
          <button type="button" class="icon-btn nota-btn-danger" id="notaGroupDeleteBtn" title="Eliminar grupo" aria-label="Eliminar grupo">${icon("papelera", 16)}</button>
          <button type="button" class="primary" id="notaGroupAddBtn">+ Nueva nota</button>
        </div>` : ""}
    </div>
  `;
  document.getElementById("notaGroupBackBtn").addEventListener("click", () => els.modalForm.close());
  document.getElementById("notaGroupCloseBtn").addEventListener("click", () => els.modalForm.close());
  els.dynamicForm.querySelectorAll(".nota-group-popup-item-open").forEach((el) => {
    el.addEventListener("click", (e) => {
      // Enlace dentro del preview: se abre en pestaña nueva, igual que en
      // .nota-card-body/.nota-popup-body -- no corresponde ademas abrir
      // el popup de detalle encima.
      const link = e.target.closest(".nota-group-popup-item-preview a[href]");
      if (link) { e.preventDefault(); window.open(link.href, "_blank", "noopener,noreferrer"); return; }
      openNotaDetailPopup(el.dataset.notaId, grupoId);
    });
  });
  els.dynamicForm.querySelectorAll("[data-nota-remove]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await removeNotaFromGrupo(btn.dataset.notaRemove, grupoId);
    });
  });
  document.getElementById("notaGroupAddBtn")?.addEventListener("click", () => openNotaDetailEditForm(null, grupoId));
  document.getElementById("notaGroupDeleteBtn")?.addEventListener("click", async () => {
    if (!confirm("Eliminar este grupo? Las notas quedan sin grupo, no se borran.")) return;
    const ok = await withBusy(async () => {
      await dataApi.deleteNotaGrupo(grupoId);
      await reloadState();
    });
    if (ok) { els.modalForm.close(); showToast("Grupo eliminado"); }
  });

  // Nombre editable in-place: se guarda al perder foco o con Enter, sin
  // reloadState (perderia el popup abierto) -- se parchea state.notasGrupos
  // a mano y se refrescan los pills de afuera.
  if (puedeEditar()) {
    const nombreInput = document.getElementById("notaGroupNombreInput");
    let nombreVigente = grupo.nombre;
    const guardarNombre = async () => {
      const nuevo = nombreInput.value.trim();
      if (!nuevo || nuevo === nombreVigente) { nombreInput.value = nombreVigente; return; }
      const ok = await withBusy(async () => {
        await dataApi.renameNotaGrupo(grupoId, nuevo);
        const g = state.notasGrupos.find((x) => x.id === grupoId);
        if (g) g.nombre = nuevo;
      });
      if (ok) { nombreVigente = nuevo; renderNotaGrupoPills(); }
      else nombreInput.value = nombreVigente;
    };
    nombreInput.addEventListener("blur", guardarNombre);
    nombreInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); nombreInput.blur(); } });
  }

  // Arrastrar para reordenar manualmente las notas de este grupo (mismo
  // patron que bindKanban(): insertBefore segun la posicion vertical del
  // cursor). Al soltar, se persiste el orden final del DOM -- no hace
  // falta parchear state.notas a mano, reloadState() ya lo trae
  // actualizado y no toca este popup (no esta atado a renderNotas()).
  if (puedeEditar()) {
    const list = document.getElementById("notaGroupPopupList");
    let dragId = "";
    list?.querySelectorAll(".nota-group-popup-item[draggable='true']").forEach((item) => {
      item.addEventListener("dragstart", () => { dragId = item.dataset.notaId; item.classList.add("dragging"); });
      item.addEventListener("dragend", () => item.classList.remove("dragging"));
      item.addEventListener("dragover", (e) => {
        e.preventDefault();
        const dragging = list.querySelector(".nota-group-popup-item.dragging");
        if (!dragging || dragging === item) return;
        // Grilla de tarjetas: el orden corre de izquierda a derecha, asi
        // que se decide por la mitad horizontal de la tarjeta.
        const rect = item.getBoundingClientRect();
        const before = (e.clientX - rect.left) < rect.width / 2;
        item.parentElement.insertBefore(dragging, before ? item : item.nextSibling);
      });
    });
    list?.addEventListener("dragover", (e) => e.preventDefault());
    list?.addEventListener("drop", async (e) => {
      e.preventDefault();
      if (!dragId) return;
      dragId = "";
      const orderedIds = [...list.querySelectorAll(".nota-group-popup-item")].map((el) => el.dataset.notaId);
      await withBusy(async () => {
        await dataApi.reorderNotas(orderedIds);
        await reloadState();
      });
    });
  }

  if (!els.modalForm.open) { prepareNotaPopupOpen(originEl); els.modalForm.showModal(); }
}

// grupoId null = nota suelta (sin grupo): no hay un popup de grupo al
// cual "volver", asi que ese boton se oculta y solo queda la X.
function openNotaDetailPopup(notaId, grupoId, originEl = null) {
  const nota = state.notas.find((n) => n.id === notaId);
  if (!nota) { if (grupoId) openNotaGroupPopup(grupoId); else els.modalForm.close(); return; }
  notaPopupDirty = false;
  const temaChips = notaTemaChipsHtml(nota);
  els.dynamicForm.innerHTML = `
    <div class="nota-popup-shell">
      <div class="nota-popup-head-row">
        ${grupoId ? `<button type="button" class="ghost nota-popup-back" id="notaPopupBack">${icon("chevronIzquierda", 13)} Volver</button>` : "<span></span>"}
        <button type="button" class="icon-btn" id="notaPopupCloseBtn" title="Cerrar" aria-label="Cerrar">${icon("cerrar", 16)}</button>
      </div>
      <div class="nota-popup-scroll">
        <h3>${escHtml(nota.titulo || "Sin titulo")}</h3>
        ${temaChips ? `<div class="nota-card-chips">${temaChips}</div>` : ""}
        <div class="nota-popup-body nota-rich-preview">${nota.contenido || ""}</div>
        <div class="nota-card-meta">${nota.autor ? escHtml(nota.autor) + " · " : ""}${fmtDateTimeNice(nota.updatedAt)}</div>
      </div>
      ${puedeEditar() ? `
        <div class="nota-popup-footer-row">
          <button type="button" class="icon-btn nota-btn-danger" id="notaPopupDeleteBtn" title="Eliminar" aria-label="Eliminar">${icon("papelera", 16)}</button>
          <button type="button" class="primary" id="notaPopupEditBtn">${icon("lapiz", 12)} Editar</button>
        </div>` : ""}
    </div>
  `;
  document.getElementById("notaPopupBack")?.addEventListener("click", () => openNotaGroupPopup(grupoId));
  document.getElementById("notaPopupCloseBtn").addEventListener("click", () => els.modalForm.close());
  document.getElementById("notaPopupEditBtn")?.addEventListener("click", () => openNotaDetailEditForm(notaId, grupoId));
  document.getElementById("notaPopupDeleteBtn")?.addEventListener("click", async () => {
    if (!confirm("Eliminar esta nota? Esta accion no se puede deshacer.")) return;
    const ok = await withBusy(async () => {
      await dataApi.deleteNota(notaId);
      await reloadState();
    });
    if (!ok) return;
    showToast("Nota eliminada");
    if (grupoId && state.notas.some((n) => n.grupoId === grupoId)) openNotaGroupPopup(grupoId); else els.modalForm.close();
  });
  els.dynamicForm.querySelectorAll("[data-nota-open-tema]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const t = state.temas.find((x) => x.id === btn.dataset.notaOpenTema);
      if (t) { els.modalForm.close(); openTemaForm(t, undefined, { mode: "edit" }); }
    });
  });
  if (!els.modalForm.open) { prepareNotaPopupOpen(originEl); els.modalForm.showModal(); }
}

// notaId null = nota nueva (suelta si grupoId tambien es null, o directo
// adentro de un grupo si se vino de "+ Nueva nota aqui"); si no, edita la
// existente. Mismo formulario para los tres casos.
function openNotaDetailEditForm(notaId, grupoId, originEl = null) {
  const existing = notaId ? state.notas.find((n) => n.id === notaId) : null;
  if (notaId && !existing) { if (grupoId) openNotaGroupPopup(grupoId); else els.modalForm.close(); return; }
  notaPopupDirty = false;
  const grupos = (state.notasGrupos || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  const temasOrdenados = state.temas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  const grupoActual = existing ? existing.grupoId : grupoId;
  // Opciones: catalogo de etiquetas (mismo que los temas) + las que la nota
  // ya tenga aunque hayan salido del catalogo, para no perderlas al guardar.
  const colorPorEtiqueta = tagColorMap();
  (existing?.etiquetas || []).forEach((et) => { if (et.nombre && !colorPorEtiqueta.has(et.nombre)) colorPorEtiqueta.set(et.nombre, et.color); });
  const etiquetasDisponibles = [...colorPorEtiqueta].map(([nombre, color]) => ({ nombre, color })).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const etiquetasActuales = new Set((existing?.etiquetas || []).map((et) => et.nombre));
  els.dynamicForm.innerHTML = `
    <div class="nota-popup-shell">
      <div class="nota-popup-head-row">
        <span></span>
        <button type="button" class="icon-btn" id="notaPopupEditCloseBtn" title="Cerrar" aria-label="Cerrar">${icon("cerrar", 16)}</button>
      </div>
      <div class="nota-popup-scroll">
        <h3>${existing ? "Editar nota" : "Nueva nota"}</h3>
        <input type="text" id="notaPopupEditTitulo" class="nota-edit-titulo" maxlength="120" placeholder="Titulo de la nota" value="${escHtml(existing?.titulo || "")}" />
        <div class="nota-edit-row">
          <select id="notaPopupEditGrupo">
            <option value="">Sin grupo</option>
            ${grupos.map((g) => `<option value="${g.id}" ${grupoActual === g.id ? "selected" : ""}>${escHtml(g.nombre)}</option>`).join("")}
            <option value="__nuevo__">+ Nuevo grupo…</option>
          </select>
        </div>
        <details class="nota-temas-picker" id="notaPopupEditTemas">
          <summary><span id="notaPopupEditTemasLabel"></span></summary>
          ${temasOrdenados.length > 8 ? `<input type="search" class="nota-temas-search" id="notaPopupEditTemasSearch" placeholder="Buscar tema" aria-label="Buscar tema" />` : ""}
          <div class="nota-temas-list">
            ${temasOrdenados.map((t) => `
              <label class="nota-temas-opt" data-nombre="${escHtml(msNorm(t.nombre))}">
                <input type="checkbox" value="${escHtml(t.id)}" ${(existing?.temaIds || []).includes(t.id) ? "checked" : ""} />
                <span>${escHtml(t.nombre)}</span>
              </label>`).join("") || `<p class="nota-temas-empty">No hay temas en esta pizarra.</p>`}
          </div>
        </details>
        <details class="nota-temas-picker" id="notaPopupEditEtiquetas">
          <summary><span id="notaPopupEditEtiquetasLabel"></span></summary>
          <div class="nota-temas-list">
            ${etiquetasDisponibles.map((et) => `
              <label class="nota-temas-opt">
                <input type="checkbox" value="${escHtml(et.nombre)}" ${etiquetasActuales.has(et.nombre) ? "checked" : ""} />
                ${etiquetaChipHtml(et)}
              </label>`).join("") || `<p class="nota-temas-empty">No hay etiquetas creadas. Se crean desde un tema.</p>`}
          </div>
        </details>
        <div class="task-feed-quill-wrap"><div id="notaPopupEditQuill"></div></div>
      </div>
      <div class="btn-group">
        <button type="button" class="primary" id="notaPopupSaveBtn">${icon("check", 12)} Guardar</button>
        <button type="button" class="ghost" id="notaPopupCancelBtn">Cancelar</button>
      </div>
    </div>
  `;
  notaPopupQuillInstance = new Quill(document.getElementById("notaPopupEditQuill"), {
    theme: "snow",
    modules: {
      toolbar: {
        container: [["bold", "italic"], [{ list: "ordered" }, { list: "bullet" }], ["link", "image"]],
        handlers: { link: quillLinkHandler }
      }
    }
  });
  if (existing?.contenido) notaPopupQuillInstance.clipboard.dangerouslyPasteHTML(existing.contenido);
  document.getElementById("notaPopupEditTitulo").focus();

  // "+ Nuevo grupo…": se crea al toque (sin cerrar la edicion en curso, sin
  // reloadState -- perderia lo que se esta tipeando en el Quill) y se
  // inserta como <option> nueva antes del sentinel "__nuevo__".
  document.getElementById("notaPopupEditGrupo").addEventListener("change", async (e) => {
    const sel = e.target;
    if (sel.value !== "__nuevo__") { marcarDirty(); return; }
    const nombre = window.prompt("Nombre del nuevo grupo:");
    if (!nombre || !nombre.trim()) { sel.value = grupoActual || ""; return; }
    const grupo = await dataApi.createNotaGrupo(nombre.trim());
    state.notasGrupos.push(grupo);
    const opt = document.createElement("option");
    opt.value = grupo.id;
    opt.textContent = grupo.nombre;
    sel.insertBefore(opt, sel.querySelector('option[value="__nuevo__"]'));
    sel.value = grupo.id;
    marcarDirty();
  });

  // Guarda sin preguntar (es una salida explicita); la X de arriba, el
  // click afuera del popup y Escape, en cambio, son el cierre
  // "accidental" -- esos si se frenan si hay cambios sin guardar
  // (notaPopupDirty, marcado por interaccion real en vez de comparar HTML
  // serializado contra el original, que puede diferir en formato sin que
  // el usuario haya tocado nada).
  function marcarDirty() { notaPopupDirty = true; }
  document.getElementById("notaPopupEditTitulo").addEventListener("input", marcarDirty);
  const temasPicker = document.getElementById("notaPopupEditTemas");
  const temasElegidos = () => [...temasPicker.querySelectorAll('input[type="checkbox"]:checked')].map((c) => c.value);
  const actualizarLabelTemas = () => {
    const ids = temasElegidos();
    const nombres = ids.map((id) => state.temas.find((t) => t.id === id)?.nombre).filter(Boolean);
    document.getElementById("notaPopupEditTemasLabel").textContent =
      !ids.length ? "Sin temas vinculados" : ids.length === 1 ? `Tema: ${nombres[0] || ids[0]}` : `${ids.length} temas vinculados`;
  };
  actualizarLabelTemas();
  temasPicker.addEventListener("change", (e) => {
    if (e.target.matches('input[type="checkbox"]')) { actualizarLabelTemas(); marcarDirty(); }
  });
  const etiquetasPicker = document.getElementById("notaPopupEditEtiquetas");
  const etiquetasElegidas = () => [...etiquetasPicker.querySelectorAll('input[type="checkbox"]:checked')]
    .map((c) => ({ nombre: c.value, color: colorPorEtiqueta.get(c.value) || "" }));
  const actualizarLabelEtiquetas = () => {
    const ets = etiquetasElegidas();
    document.getElementById("notaPopupEditEtiquetasLabel").textContent =
      !ets.length ? "Sin etiquetas" : ets.length === 1 ? `Etiqueta: ${ets[0].nombre}` : `${ets.length} etiquetas`;
  };
  actualizarLabelEtiquetas();
  etiquetasPicker.addEventListener("change", (e) => {
    if (e.target.matches('input[type="checkbox"]')) { actualizarLabelEtiquetas(); marcarDirty(); }
  });
  document.getElementById("notaPopupEditTemasSearch")?.addEventListener("input", (e) => {
    const q = msNorm(e.target.value.trim());
    temasPicker.querySelectorAll(".nota-temas-opt").forEach((opt) => { opt.hidden = Boolean(q) && !opt.dataset.nombre.includes(q); });
  });
  notaPopupQuillInstance.on("text-change", marcarDirty);

  document.getElementById("notaPopupEditCloseBtn").addEventListener("click", closeNotaPopupOrWarn);
  document.getElementById("notaPopupCancelBtn").addEventListener("click", () => {
    if (existing) openNotaDetailPopup(notaId, grupoId);
    else if (grupoId) openNotaGroupPopup(grupoId);
    else els.modalForm.close();
  });
  document.getElementById("notaPopupSaveBtn").addEventListener("click", async () => {
    const titulo = document.getElementById("notaPopupEditTitulo").value.trim();
    const nuevoGrupoId = document.getElementById("notaPopupEditGrupo").value || null;
    const temaIds = temasElegidos();
    const etiquetas = etiquetasElegidas();
    const html = notaPopupQuillInstance.root.innerHTML;
    const plain = notaPopupQuillInstance.getText().trim();
    if (!titulo && !plain) { showToast("La nota necesita un titulo o contenido."); return; }
    // Cambio de grupo (o nota nueva directo en un grupo): va al final de
    // la lista manual de ese grupo. Si el grupo no cambio, no se toca el
    // orden existente (se omite el campo, ver updateNota en dataApi.js).
    const cambioDeGrupo = nuevoGrupoId && nuevoGrupoId !== (existing?.grupoId || null);
    const orden = cambioDeGrupo ? nextOrdenEnGrupo(nuevoGrupoId) : undefined;
    const ok = await withBusy(async () => {
      if (existing) await dataApi.updateNota(notaId, titulo, html, { grupoId: nuevoGrupoId, temaIds, etiquetas, orden });
      else await dataApi.createNota(titulo, html, { grupoId: nuevoGrupoId, temaIds, etiquetas, orden: orden ?? null });
      await reloadState();
    });
    if (!ok) return;
    showToast(existing ? "Nota actualizada" : "Nota creada");
    if (nuevoGrupoId) openNotaGroupPopup(nuevoGrupoId);
    else if (existing) openNotaDetailPopup(notaId, null);
    else els.modalForm.close();
  });
  if (!els.modalForm.open) { prepareNotaPopupOpen(originEl); els.modalForm.showModal(); }
}

// Arrastrar una tarjeta sobre otra las agrupa (mismo gesto que en un
// celular al soltar un icono sobre otro para crear una carpeta): si el
// destino ya tiene grupo, la que se soltó se suma a ese grupo; si ninguna
// tiene grupo todavia, se crea uno nuevo (pide el nombre) y quedan las dos
// adentro. targetEl recibe un pulso de animacion (nota-merge-pop) antes
// de recargar, para que se sienta la union en vez de un cambio brusco.
async function mergeNotasEnGrupo(sourceId, targetId, targetEl) {
  const source = state.notas.find((n) => n.id === sourceId);
  const target = state.notas.find((n) => n.id === targetId);
  if (!source || !target) return;

  let grupoId = target.grupoId || source.grupoId || null;
  let grupoNombre = grupoId ? notaGrupoNombre(grupoId) : "";
  if (!grupoId) {
    const nombre = window.prompt("Nombre del grupo para unir estas notas:", "Nuevo grupo");
    if (!nombre || !nombre.trim()) return;
    const grupo = await dataApi.createNotaGrupo(nombre.trim());
    state.notasGrupos.push(grupo);
    grupoId = grupo.id;
    grupoNombre = grupo.nombre;
  }

  targetEl?.classList.add("nota-merge-pop");
  await new Promise((resolve) => setTimeout(resolve, 220));

  // Contador local (no nextOrdenEnGrupo repetido): si el grupo es nuevo,
  // state.notas todavia no sabe de ninguna de las dos hasta el reloadState
  // final, asi que llamarla dos veces daria el mismo valor para ambas.
  let siguienteOrden = nextOrdenEnGrupo(grupoId);
  const ok = await withBusy(async () => {
    if (source.grupoId !== grupoId) await dataApi.updateNota(source.id, source.titulo, source.contenido, { grupoId, temaIds: source.temaIds, orden: siguienteOrden++ });
    if (target.grupoId !== grupoId) await dataApi.updateNota(target.id, target.titulo, target.contenido, { grupoId, temaIds: target.temaIds, orden: siguienteOrden++ });
    await reloadState();
  });
  if (ok) showToast(`Notas agrupadas en "${grupoNombre}"`);
}

// Soltar una nota suelta directo sobre el tile de un grupo: a diferencia
// de mergeNotasEnGrupo, el grupo destino ya existe (es el tile), asi que
// no hace falta preguntar nombre -- solo se suma.
async function addNotaToGrupo(notaId, grupoId, targetEl) {
  const nota = state.notas.find((n) => n.id === notaId);
  if (!nota || nota.grupoId === grupoId) return;
  targetEl?.classList.add("nota-merge-pop");
  await new Promise((resolve) => setTimeout(resolve, 220));
  const ok = await withBusy(async () => {
    await dataApi.updateNota(nota.id, nota.titulo, nota.contenido, { grupoId, temaIds: nota.temaIds, orden: nextOrdenEnGrupo(grupoId) });
    await reloadState();
  });
  if (ok) showToast("Nota agregada al grupo");
}

// Saca una nota del grupo sin borrarla (vuelve a "Sin grupo"). Mismo
// criterio que borrar la ultima nota de un popup abierto: si no queda
// ninguna, se cierra el dialog en vez de mostrar un popup de grupo
// vacio; si quedan otras, se refresca la lista en el lugar.
async function removeNotaFromGrupo(notaId, grupoId) {
  const nota = state.notas.find((n) => n.id === notaId);
  if (!nota) return;
  const ok = await withBusy(async () => {
    await dataApi.updateNota(nota.id, nota.titulo, nota.contenido, { grupoId: null, temaIds: nota.temaIds });
    await reloadState();
  });
  if (!ok) return;
  showToast("Nota quitada del grupo");
  if (state.notas.some((n) => n.grupoId === grupoId)) openNotaGroupPopup(grupoId); else els.modalForm.close();
}

function wireNotaCards() {
  let notaDragId = "";
  if (puedeEditar()) {
    els.notasGrid.querySelectorAll(".nota-card[draggable='true']").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        notaDragId = card.dataset.notaId;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
      card.addEventListener("dragover", (e) => {
        if (!notaDragId || notaDragId === card.dataset.notaId) return;
        e.preventDefault();
        card.classList.add("nota-merge-target");
      });
      card.addEventListener("dragleave", () => card.classList.remove("nota-merge-target"));
      card.addEventListener("drop", async (e) => {
        e.preventDefault();
        card.classList.remove("nota-merge-target");
        const targetId = card.dataset.notaId;
        const sourceId = notaDragId;
        notaDragId = "";
        if (!sourceId || sourceId === targetId) return;
        await mergeNotasEnGrupo(sourceId, targetId, card);
      });
    });

    els.notasGrid.querySelectorAll(".nota-group-card").forEach((tile) => {
      tile.addEventListener("dragover", (e) => {
        if (!notaDragId) return;
        e.preventDefault();
        tile.classList.add("nota-merge-target");
      });
      tile.addEventListener("dragleave", () => tile.classList.remove("nota-merge-target"));
      tile.addEventListener("drop", async (e) => {
        e.preventDefault();
        tile.classList.remove("nota-merge-target");
        const sourceId = notaDragId;
        notaDragId = "";
        if (!sourceId) return;
        await addNotaToGrupo(sourceId, tile.dataset.notaGroup, tile);
      });
    });
  }

  // El tile de grupo y la tarjeta de una nota suelta son un solo clic =
  // abrir la ventana emergente correspondiente (lista del grupo o detalle
  // de la nota) -- gesto de carpeta/app, sin importar el rol: cualquiera
  // puede VER, solo Editor/Admin ve los botones de accion una vez adentro
  // (eso ya lo filtra puedeEditar() en cada popup). prepareNotaPopupOpen
  // hace que la ventana "crezca" visualmente desde lo que se tocó.
  els.notasGrid.querySelectorAll(".nota-group-card").forEach((tile) => {
    tile.addEventListener("click", () => openNotaGroupPopup(tile.dataset.notaGroup, tile));
  });
  els.notasGrid.querySelectorAll(".nota-card[data-nota-id]:not(.nota-group-card)").forEach((card) => {
    card.addEventListener("click", (e) => {
      // Imagen o enlace: los maneja el listener delegado en els.notasGrid
      // (lightbox / abrir en pestaña nueva), no corresponde ademas abrir
      // el popup de detalle encima.
      if (e.target.closest("img, a[href]")) return;
      openNotaDetailPopup(card.dataset.notaId, null, card);
    });
  });
  els.notasGrid.querySelectorAll("[data-nota-open-tema]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const tema = state.temas.find((t) => t.id === btn.dataset.notaOpenTema);
      if (tema) openTemaForm(tema, undefined, { mode: "edit" });
    });
  });
}

// =========================================================
// Responsables
// =========================================================
function nextRespId() {
  const nums = state.responsables.map((r) => parseInt(r.id.replace("R-",""), 10)).filter((n) => !isNaN(n));
  return `R-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3,"0")}`;
}

function respMatchesName(respStr, fullName) {
  if (!respStr || !fullName) return false;
  return respStr.split(",").map((s) => s.trim()).includes(fullName);
}

function getRespStats(fullName) {
  const temas = state.temas.filter((t) => respMatchesName(t.responsable, fullName));
  const hitosAsignados = state.temas.flatMap(hitosDe).filter((h) => respMatchesName(h.responsable, fullName));
  const temasConHito = unique(state.temas.filter((t) => hitosDe(t).some((h) => respMatchesName(h.responsable, fullName))).map((t) => t.id));
  return { temas: temas.length, hitos: hitosAsignados.length, temasConHito: temasConHito.length };
}

function renderResponsables() {
  if (!els.respGrid) return;
  const isList = respViewMode === "lista";
  els.respTarjetas.classList.toggle("hidden", isList);
  els.respLista.classList.toggle("hidden", !isList);

  if (isList) {
    els.tbodyResponsables.innerHTML = state.responsables.map((r, idx) => {
      const fullName = [r.nombre, r.apellido].filter(Boolean).join(" ");
      const stats = getRespStats(fullName);
      const initials = [r.nombre[0], r.apellido?.[0]].filter(Boolean).join("").toUpperCase() || "?";
      const color = RESP_PALETTE[idx % RESP_PALETTE.length];
      return `<tr>
        <td><div style="display:flex;gap:8px;align-items:center"><div class="resp-avatar-sm" style="background:${color}">${initials}</div><span style="font-weight:500">${escHtml(fullName)}</span></div></td>
        <td>${r.cargo || "<span style='color:var(--muted)'>—</span>"}</td>
        <td>${r.dependencia || "<span style='color:var(--muted)'>—</span>"}</td>
        <td>${r.email || "<span style='color:var(--muted)'>—</span>"}</td>
        <td>${r.usuarioGDE || "<span style='color:var(--muted)'>—</span>"}</td>
        <td class="num">${stats.temas}</td>
        <td class="num">${stats.hitos}</td>
        <td><button class="ghost" data-resp-edit="${r.id}" style="font-size:12.5px">${icon("lapiz", 12)} Editar</button></td>
      </tr>`;
    }).join("") || `<tr><td colspan="8">Todavía no hay responsables. Creá el primero.</td></tr>`;
    els.tbodyResponsables.querySelectorAll("[data-resp-edit]").forEach((btn) => {
      btn.addEventListener("click", () => { const r = state.responsables.find((x) => x.id === btn.dataset.respEdit); if (r) openResponsableForm(r); });
    });
    return;
  }

  els.respGrid.innerHTML = state.responsables.map((r, idx) => {
    const fullName = [r.nombre, r.apellido].filter(Boolean).join(" ");
    const stats = getRespStats(fullName);
    const initials = [r.nombre[0], r.apellido?.[0]].filter(Boolean).join("").toUpperCase() || "?";
    const color = RESP_PALETTE[idx % RESP_PALETTE.length];
    return `
      <div class="resp-card" data-resp-id="${r.id}">
        <button type="button" class="resp-card-edit" data-resp-edit="${r.id}" title="Editar">${icon("lapiz", 14)}</button>
        <div class="resp-card-head">
          <div class="resp-avatar-lg" style="background:${color}">${initials}</div>
          <div class="resp-info">
            <div class="resp-name">${escHtml(fullName)}</div>
            ${r.email ? `<div class="resp-email">${icon("correo", 12)} ${escHtml(r.email)}</div>` : `<div class="resp-email" style="color:#c0c9d8">Sin correo</div>`}
            ${r.cargo ? `<div class="resp-dep">${icon("maletin", 12)} ${escHtml(r.cargo)}</div>` : ""}
            ${r.dependencia ? `<div class="resp-dep">${icon("carpeta", 12)} ${escHtml(r.dependencia)}</div>` : ""}
            ${r.usuarioGDE ? `<div class="resp-dep">${icon("llave", 12)} GDE: ${escHtml(r.usuarioGDE)}</div>` : ""}
          </div>
        </div>
        <hr class="resp-divider" />
        <div class="resp-stats">
          <div class="resp-stat"><strong>${stats.temas}</strong><small>Temas propios</small></div>
          <div class="resp-stat"><strong>${stats.hitos}</strong><small>Hitos asignados</small></div>
          <div class="resp-stat"><strong>${stats.temasConHito}</strong><small>Temas con hitos</small></div>
        </div>
      </div>`;
  }).join("");

  els.respGrid.querySelectorAll("[data-resp-edit]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); const r = state.responsables.find((x) => x.id === btn.dataset.respEdit); if (r) openResponsableForm(r); });
  });
}

function openResponsableForm(existing = null) {
  const isEdit = Boolean(existing);
  els.dynamicForm.innerHTML = `
    <h3>${isEdit ? "Editar responsable" : "Nuevo responsable"}</h3>
    <div class="row">
      <label>Nombre<input name="nombre" value="${escHtml(existing?.nombre || "")}" required /></label>
      <label>Apellido<input name="apellido" value="${escHtml(existing?.apellido || "")}" /></label>
    </div>
    <label>Correo electronico<input type="email" name="email" value="${escHtml(existing?.email || "")}" /></label>
    <div class="row">
      <label>Cargo<input name="cargo" value="${escHtml(existing?.cargo || "")}" /></label>
      <label>Dependencia<input name="dependencia" value="${escHtml(existing?.dependencia || "")}" /></label>
    </div>
    <label>Usuario GDE<input name="usuarioGDE" value="${escHtml(existing?.usuarioGDE || "")}" /></label>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      ${isEdit && esAdmin() ? `<button class="ghost" type="button" id="deleteRespBtn" style="color:#dc2626">Eliminar</button><span style="flex:1"></span>` : ""}
      <button class="primary" value="submit">Guardar</button>
      <button class="ghost js-close-modal-form" value="cancel" type="button">Cancelar</button>
    </div>
  `;
  if (isEdit && esAdmin()) {
    const delBtn = els.dynamicForm.querySelector("#deleteRespBtn");
    if (delBtn) {
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Eliminar a ${existing.nombre}?`)) return;
        const fullNameDel = [existing.nombre, existing.apellido].filter(Boolean).join(" ");
        await withBusy(async () => {
          await dataApi.deleteResponsable(existing.id, fullNameDel);
          els.modalForm.close();
          await reloadState();
        });
      });
    }
  }
  els.dynamicForm.onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(els.dynamicForm).entries());
    if (!data.nombre || !data.nombre.trim()) { showToast("El nombre es requerido"); return; }
    await withBusy(async () => {
      if (isEdit) await dataApi.updateResponsable(existing.id, data);
      else await dataApi.createResponsable(data);
      els.modalForm.close();
      await reloadState();
    });
  };
  els.modalForm.showModal();
}

function openUsuarioForm() {
  // Con Supabase Auth las cuentas se crean por auto-registro (nunca guardamos
  // contrasenas). El admin no crea usuarios directamente: quedan activos
  // solos apenas se registran (ver handle_new_user, supabase/migrations/021)
  // y desde aca se les puede cambiar el rol o desactivarlos si hace falta.
  els.dynamicForm.innerHTML = `
    <h3>Alta de usuarios</h3>
    <p style="font-size:13.5px;line-height:1.6;color:var(--text)">
      Los usuarios se dan de alta ellos mismos desde la pantalla de inicio con
      <strong>"Crear cuenta"</strong> y quedan activos al instante, sin necesitar
      aprobacion. Una vez registrados vas a poder cambiarles el rol
      (Admin / Editor / Viewer) o desactivarlos desde la tabla de arriba.
    </p>
    <div class="btn-group" style="justify-content:flex-end">
      <button class="primary js-close-modal-form" type="button">Entendido</button>
    </div>
  `;
  els.dynamicForm.onsubmit = (e) => { e.preventDefault(); els.modalForm.close(); };
  els.modalForm.showModal();
}

// =========================================================
// Exports — Planilla (Excel/PDF), estructura validada en
// docs/reportes/template_reporte_temas.xlsx.xlsx
// =========================================================
const REPORTE_COLUMNAS = [
  "Fecha", "Nivel", "ID Tema", "Etiquetas", "Solicitante", "Importancia", "Provincia",
  "Municipio", "Hito / Tema", "Responsable", "Estado", "Expediente", "Dependencia",
  "Fecha de inicio", "Fecha de finalización", "Días restantes para su finalización",
  "Última actualización", "Fecha última act", "Vencido", "Privado"
];
const REPORTE_ESTADO_LABEL = {
  "Pendiente": "01 - Pendiente",
  "En curso": "02 - En curso",
  "En revision": "03 - En revisión",
  "Cerrado": "04 - Cerrado",
  "Bloqueado": "05 - Bloqueado"
};
const REPORTE_ESTADO_COLOR = {
  "Pendiente":   { fill: "FFFEE2E2", text: "FF991B1B" },
  "En curso":    { fill: "FFDBEAFE", text: "FF1D4ED8" },
  "En revision": { fill: "FFEDE9FE", text: "FF5B21B6" },
  "Cerrado":     { fill: "FFD1FAE5", text: "FF047857" },
  "Bloqueado":   { fill: "FFFEF3C7", text: "FF92400E" }
};
const REPORTE_TEMA_FILL = "FFD6E4F7";
const REPORTE_TEMA_TEXT = "FF1F3864";
const REPORTE_HEADER_FILL = "FF0B5394";

function reporteVencido(estado, fechaLimite) {
  if (!fechaLimite) return "-";
  return (!esNombreEstadoFinalizado(estado) && daysUntil(fechaLimite) < 0) ? "Sí" : "No";
}

function reporteDiasRestantes(estado, fechaLimite) {
  if (esNombreEstadoFinalizado(estado) || !fechaLimite) return "-";
  return daysUntil(fechaLimite);
}

// Fuente unica de verdad para las filas de la Planilla — la usan tanto el
// exportador Excel como el PDF. `nivel`/`estadoRaw`/`privadoRaw` quedan crudos
// para poder pintar colores; el resto ya viene formateado para mostrar.
function buildReporteRows(temas, secciones) {
  const sec = secciones || { resumen: true, temas: true, hitos: true, expedientes: false, actividad: false };
  const rows = [];
  temas.forEach((t) => {
    calcularCascadaHitos(t.hitos);
    if (sec.temas) {
      rows.push({
        nivel: "TEMA", estadoRaw: t.estado, privadoRaw: t.privado,
        Fecha: t.fechaInicio || "", "Nivel": "TEMA", "ID Tema": t.id,
        "Etiquetas": (t.etiquetas || []).map((e) => e.nombre).join(", "),
        "Solicitante": t.solicitante || "", "Importancia": t.prioridad || "",
        "Provincia": t.provincia || "", "Municipio": t.municipio || "",
        "Hito / Tema": t.nombre, "Responsable": t.responsable || "",
        "Estado": REPORTE_ESTADO_LABEL[t.estado] || t.estado,
        "Expediente": t.expediente || "", "Dependencia": "",
        "Fecha de inicio": t.fechaInicio || "", "Fecha de finalización": t.fechaLimite || "",
        "Días restantes para su finalización": reporteDiasRestantes(t.estado, t.fechaLimite),
        "Última actualización": t.descripcion || "", "Fecha última act": t.ultimaActualizacion || "",
        "Vencido": reporteVencido(t.estado, t.fechaLimite), "Privado": t.privado ? "Sí" : "No"
      });
    }
    if (sec.hitos) {
      hitosDe(t).forEach((h) => {
        let dependencia = "";
        if (h.predecesorId) {
          const pred = hitoPorId(t.hitos, h.predecesorId);
          if (pred) dependencia = `${pred.nombre} — ${h.tipoVinculo || "FC"}`;
        }
        rows.push({
          nivel: "HITO", estadoRaw: h.estado, privadoRaw: t.privado,
          Fecha: t.fechaInicio || "", "Nivel": "HITO", "ID Tema": t.id,
          "Etiquetas": "", "Solicitante": "", "Importancia": "", "Provincia": "", "Municipio": "",
          "Hito / Tema": h.nombre, "Responsable": h.responsable || t.responsable || "",
          "Estado": REPORTE_ESTADO_LABEL[h.estado] || h.estado,
          "Expediente": "", "Dependencia": dependencia,
          "Fecha de inicio": h.fechaInicio || "", "Fecha de finalización": h.fechaLimite || "",
          "Días restantes para su finalización": reporteDiasRestantes(h.estado, h.fechaLimite),
          "Última actualización": "", "Fecha última act": "",
          "Vencido": reporteVencido(h.estado, h.fechaLimite), "Privado": t.privado ? "Sí" : "No"
        });
      });
    }
  });
  return rows;
}

function reporteNombreArchivo(ext) {
  return `reporte_temas_${fmtDate(new Date())}.${ext}`;
}

// -------- Excel --------
async function generarPlanillaExcel(temas, secciones) {
  const sec = secciones || state.reportFilters.secciones;
  const rows = buildReporteRows(temas, sec);
  const wb = new ExcelJS.Workbook();
  wb.creator = "Seguimiento-Hitos";
  wb.created = new Date();

  const headerStyle = (cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: REPORTE_HEADER_FILL } };
    cell.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" }, name: "Arial" };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };

  if (sec.resumen) {
    const ws = wb.addWorksheet("Resumen");
    ws.columns = [{ width: 32 }, { width: 14 }];
    ws.getCell("A1").value = "Indicador"; ws.getCell("B1").value = "Valor";
    ["A1", "B1"].forEach((a) => headerStyle(ws.getCell(a)));
    const temaRows = rows.filter((r) => r.nivel === "TEMA");
    const hitoRows = rows.filter((r) => r.nivel === "HITO");
    const porEstado = STATES.map((s) => [`  ${s}`, temaRows.filter((r) => r.estadoRaw === s).length]);
    let r = 2;
    ws.getCell(`A${r}`).value = "Temas por estado"; ws.getCell(`A${r}`).font = { bold: true }; r++;
    porEstado.forEach(([label, count]) => { ws.getCell(`A${r}`).value = label; ws.getCell(`B${r}`).value = count; r++; });
    ws.getCell(`A${r}`).value = "Temas vencidos"; ws.getCell(`B${r}`).value = temaRows.filter((x) => x.Vencido === "Sí").length; r++;
    ws.getCell(`A${r}`).value = "Hitos vencidos"; ws.getCell(`B${r}`).value = hitoRows.filter((x) => x.Vencido === "Sí").length; r++;
    ws.getCell(`A${r}`).value = "Temas con expediente"; ws.getCell(`B${r}`).value = temaRows.filter((x) => x.Expediente).length; r++;
    ws.getCell(`A${r}`).value = "Total de temas en este reporte"; ws.getCell(`B${r}`).value = temaRows.length;
  }

  if (sec.temas) {
    const ws = wb.addWorksheet("Seguimiento temas");
    ws.getRow(1).height = 12.75;
    REPORTE_COLUMNAS.forEach((col, i) => { const c = ws.getRow(2).getCell(i + 1); c.value = col; headerStyle(c); });
    ws.getRow(2).height = 48;
    ws.views = [{ state: "frozen", xSplit: 0, ySplit: 2 }];
    ws.columns = [10.53, 9.73, 16, 19.73, 29.13, 16.12, 19.59, 19.59, 73.58, 21, 17.15, 39.53, 39.53, 18.4, 18.4, 21, 32.4, 19.4, 12, 11].map((width) => ({ width }));
    rows.forEach((row, idx) => {
      const excelRow = idx + 3;
      REPORTE_COLUMNAS.forEach((col, i) => {
        const cell = ws.getRow(excelRow).getCell(i + 1);
        cell.value = row[col];
        if (["Fecha", "Fecha de inicio", "Fecha de finalización"].includes(col) && row[col]) {
          cell.value = new Date(`${row[col]}T00:00:00`);
          cell.numFmt = col === "Fecha" ? "dd/mm" : "dd/mm/yy";
        }
      });
      const estadoColor = REPORTE_ESTADO_COLOR[row.estadoRaw];
      const estadoCell = ws.getRow(excelRow).getCell(11);
      if (estadoColor) {
        estadoCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: estadoColor.fill } };
        estadoCell.font = { color: { argb: estadoColor.text }, bold: row.nivel === "TEMA" };
      }
      if (row.nivel === "TEMA") {
        REPORTE_COLUMNAS.forEach((col, i) => {
          if (col === "Estado") return;
          const cell = ws.getRow(excelRow).getCell(i + 1);
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: REPORTE_TEMA_FILL } };
          cell.font = { bold: true, color: { argb: REPORTE_TEMA_TEXT } };
        });
      }
    });
  }

  if (sec.expedientes) {
    const expedientesDelReporte = state.expedientes.filter((e) =>
      temas.some((t) => t.expediente === e.numero)
    );
    const ws = wb.addWorksheet("Expedientes");
    const cols = ["Número", "Tema asociado", "Responsable", "Estado", "Inicio", "Vencimiento", "Última actualización"];
    cols.forEach((col, i) => { const c = ws.getRow(1).getCell(i + 1); c.value = col; headerStyle(c); });
    ws.columns = [18, 30, 24, 14, 14, 14, 18].map((width) => ({ width }));
    expedientesDelReporte.forEach((e, idx) => {
      const row = ws.getRow(idx + 2);
      row.getCell(1).value = e.numero; row.getCell(2).value = e.temaAsociado;
      row.getCell(3).value = e.responsable; row.getCell(4).value = e.estado;
      row.getCell(5).value = e.fechaInicio; row.getCell(6).value = e.fechaLimite;
      row.getCell(7).value = e.ultimaActualizacion;
    });
  }

  if (sec.actividad) {
    const eventos = temas.flatMap((t) => (t.historial || []).map((h) => ({ ...h, temaId: t.id, temaNombre: t.nombre })))
      .sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    const ws = wb.addWorksheet("Historial de actividad");
    const cols = ["Fecha", "Tema", "Evento", "Por"];
    cols.forEach((col, i) => { const c = ws.getRow(1).getCell(i + 1); c.value = col; headerStyle(c); });
    ws.columns = [14, 30, 40, 20].map((width) => ({ width }));
    eventos.forEach((ev, idx) => {
      const row = ws.getRow(idx + 2);
      row.getCell(1).value = ev.at; row.getCell(2).value = `${ev.temaId} — ${ev.temaNombre}`;
      row.getCell(3).value = ev.event; row.getCell(4).value = ev.by || "sistema";
    });
  }

  // Leyenda: texto fijo ya redactado, siempre incluida (no es un dato filtrable).
  const wsL = wb.addWorksheet("Leyenda");
  wsL.columns = [{ width: 19.26 }, { width: 74 }];
  const leyendaEstados = [
    ["01 - Pendiente", "El tema o hito está anotado pero todavía no arrancó ningún trabajo sobre él. No hay ningún impedimento externo: simplemente no se empezó, sea porque no llegó su turno de prioridad o porque su fecha de inicio prevista todavía no llegó.\nEjemplo: un hito recién creado que espera a que se libere el responsable, o un trámite que se sabe que hay que iniciar pero que aún no se gestionó."],
    ["02 - En curso", "Hay trabajo activo sucediendo ahora mismo: alguien lo está redactando, coordinando, auditando o ejecutando en este momento.\nEjemplo: el responsable está armando la documentación, coordinando una reunión, o la obra está en ejecución."],
    ["03 - En revisión", "El trabajo de fondo ya está terminado; lo único que falta es que un tercero lo revise, valide, apruebe o firme antes de poder cerrarlo. No depende de generar más contenido, sino de que alguien más lo mire.\nEjemplo: un informe redactado que espera la firma de un Secretario, o una rendición ya armada que está en poder de auditoría externa."],
    ["04 - Cerrado", "Está completado y no requiere ninguna acción adicional de nadie.\nEjemplo: expediente firmado y archivado, hito cumplido y verificado, reunión realizada y sin pendientes posteriores."],
    ["05 - Bloqueado", "No puede avanzar porque depende de un tercero o de algo externo que todavía no está resuelto. La diferencia con \"Pendiente\" es que acá ya se intentó avanzar pero hay un impedimento concreto identificado.\nEjemplo: el hito de elevación del expediente en T-002 es \"Bloqueado\" y no \"Pendiente\" porque está esperando que se apruebe la rendición contable —no es que no arrancó, es que está frenado por algo fuera del equipo."]
  ];
  const leyendaImportancia = [
    ["Alta", "Tiene alta exposición institucional: involucra a autoridades (Ministro, Secretarios, intendentes), compromisos públicos ya asumidos, o su demora genera un riesgo concreto -legal, presupuestario o de imagen-. Se prioriza por encima del resto de la agenda.\nEjemplo: pedido de reunión de un intendente, expediente con vencimiento normativo, compromiso ya comunicado públicamente."],
    ["Media", "Afecta la gestión habitual del área pero no compromete al Ministerio frente a terceros de forma crítica si se demora unos días. Tiene plazos, aunque con margen razonable de reprogramación.\nEjemplo: seguimiento de una obra en curso sin alertas activas, actualización de un convenio sin fecha límite inminente."],
    ["Baja", "Bajo impacto o urgencia: puede posponerse sin consecuencias relevantes ni para el área ni para terceros. Se resuelve cuando hay disponibilidad, sin correr al resto de la agenda.\nEjemplo: trámites administrativos de rutina, actualizaciones internas sin fecha de vencimiento definida."],
    ["Nota", "\"Importancia\" clasifica la prioridad de gestión del tema, no si está vencido. Un tema de Importancia Baja puede estar vencido igual (ver columna Vencido en \"Seguimiento temas\"), sin que eso lo vuelva Alta automáticamente."]
  ];
  wsL.mergeCells("A1:B1"); wsL.getCell("A1").value = "Estados"; headerStyle(wsL.getCell("A1"));
  let lr = 2;
  leyendaEstados.forEach(([a, b]) => { wsL.getCell(`A${lr}`).value = a; wsL.getCell(`B${lr}`).value = b; wsL.getCell(`B${lr}`).alignment = { wrapText: true, vertical: "top" }; lr++; });
  lr++;
  wsL.mergeCells(`A${lr}:B${lr}`); wsL.getCell(`A${lr}`).value = "Importancia"; headerStyle(wsL.getCell(`A${lr}`)); lr++;
  leyendaImportancia.forEach(([a, b]) => { wsL.getCell(`A${lr}`).value = a; wsL.getCell(`B${lr}`).value = b; wsL.getCell(`B${lr}`).alignment = { wrapText: true, vertical: "top" }; lr++; });

  const buffer = await wb.xlsx.writeBuffer();
  download(reporteNombreArchivo("xlsx"), buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

// -------- PDF --------
function generarPlanillaPdf(temas, secciones) {
  const sec = secciones || state.reportFilters.secciones;
  const rows = sec.temas || sec.hitos ? buildReporteRows(temas, sec) : [];
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFontSize(14);
  doc.text("Reporte de Temas — SSOyS", 24, 28);
  doc.setFontSize(9);
  doc.setTextColor(100);
  const nFiltros = reportFiltersCount(state.reportFilters);
  doc.text(`Generado: ${fmtDate(new Date())} · Usuario: ${state.config.currentUser} · ${nFiltros} filtro${nFiltros === 1 ? "" : "s"} activo${nFiltros === 1 ? "" : "s"} · ${temas.length} temas`, 24, 42);
  doc.setTextColor(0);

  if (rows.length) {
    autoTable(doc, {
      startY: 54,
      head: [REPORTE_COLUMNAS],
      body: rows.map((r) => REPORTE_COLUMNAS.map((c) => (r[c] === undefined || r[c] === null ? "" : String(r[c])))),
      styles: { fontSize: 6.5, cellPadding: 3 },
      headStyles: { fillColor: [11, 83, 148], textColor: 255, fontStyle: "bold" },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const row = rows[data.row.index];
        if (!row) return;
        if (row.nivel === "TEMA") {
          data.cell.styles.fillColor = [214, 228, 247];
          data.cell.styles.textColor = [31, 56, 100];
          data.cell.styles.fontStyle = "bold";
        }
        if (REPORTE_COLUMNAS[data.column.index] === "Estado") {
          const c = REPORTE_ESTADO_COLOR[row.estadoRaw];
          if (c) {
            data.cell.styles.fillColor = hexToRgb(c.fill);
            data.cell.styles.textColor = hexToRgb(c.text);
            data.cell.styles.fontStyle = row.nivel === "TEMA" ? "bold" : "normal";
          }
        }
      }
    });
  }

  doc.save(reporteNombreArchivo("pdf"));
}

function hexToRgb(argb) {
  const hex = argb.length === 8 ? argb.slice(2) : argb;
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function download(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

// =========================================================
// Utils
// =========================================================
// state.temas solo trae los temas del tablero actual (fetchInitialState
// filtra por pizarra_id) pero temas.id es una PK global — calcular el
// proximo id contra ese state alcanza mientras hay un solo tablero, pero en
// un tablero nuevo (sin temas todavia) siempre da "T-001" y choca contra el
// de otro tablero. Se consulta la PK global real en vez de confiar en el
// state en memoria.
async function nextTemaId() {
  const max = await dataApi.getMaxTemaIdNum();
  return `T-${String(max + 1).padStart(3,"0")}`;
}
function nextDocId() {
  const ids = state.documentos.map((d) => parseInt(d.id.replace(/\D/g,""), 10) || 0);
  return `D-${String((Math.max(0,...ids)) + 1).padStart(3,"0")}`;
}

function countBy(arr, k) { return arr.reduce((acc, x) => { const v = x[k] || "Sin asignar"; acc[v] = (acc[v]||0)+1; return acc; }, {}); }
function sum(arr) { return arr.reduce((a, b) => a + b, 0); }
function objToText(o) { return Object.entries(o).map(([k,v]) => `${escHtml(k)}: ${v}`).join(" · "); }
function avgResolutionDays(temas) {
  const closed = temas.filter((t) => t.fechaCierre && t.fechaInicio);
  if (!closed.length) return 0;
  return Math.round(closed.reduce((acc, t) => acc + daysBetween(t.fechaInicio, t.fechaCierre), 0) / closed.length);
}

function daysUntil(d) { return daysBetween(fmtDate(new Date()), d); }
function daysBetween(a, b) {
  if (!a || !b) return 0;
  return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
}
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtDateNice(s) {
  if (!s) return "-";
  const d = new Date(s + "T00:00:00");
  if (isNaN(d)) return s;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(2);
  return `${dd}/${mm}/${yy}`;
}

function fmtDateTimeNice(s) {
  if (!s) return "—";
  const d = new Date(s.includes("T") ? s : s + "T00:00:00");
  if (isNaN(d)) return s;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(2);
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yy} ${hh}:${mi}`;
}

function fmtDateFeed(s) {
  if (!s) return "-";
  const d = new Date(s + "T00:00:00");
  if (isNaN(d)) return s;
  return d.toLocaleDateString("es", { day: "numeric", month: "short" });
}

function dateTone(s, estado) {
  if (esNombreEstadoFinalizado(estado)) return "tone-done";
  if (!s) return "tone-blue"; // sin vencimiento cargado
  const d = daysUntil(s);
  if (d < 0) return "tone-red";
  if (d <= 3) return "tone-orange";
  if (d <= 7) return "tone-yellow";
  return "tone-blue";
}

function badge(s) { return `<span class="badge ${badgeClass(s)}">${escHtml(s)}</span>`; }
function badgeClass(s) { return `b-${(s||"").toLowerCase().replace(/\s+/g,"-")}`; }
