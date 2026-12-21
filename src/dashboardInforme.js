// Archivos que se descargan desde el Dashboard: el informe en PDF y el Excel
// de "Temas que requieren atencion". Reciben los datos ya calculados (ver
// datosDashboard en app.js): aca solo se arma el documento.
// Formato: manual de tableros SSOyS v2.9 (A4 apaisado, Montserrat, totales al
// pie de cada tabla con borde doble).
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

const NAVY = [35, 43, 77], AZUL = [47, 111, 208], TEXTO2 = [90, 100, 128], LINEA = [218, 224, 236], CONTROL = [124, 134, 160], PANEL = [244, 247, 252];
const TONOS = { info: [47, 111, 208], crit: [220, 76, 62], warn: [227, 160, 8], none: [154, 160, 174] };
const TONO_ESTADO = { "En curso": "info", "Bloqueado": "crit", "En revision": "warn", "Pendiente": "none" };
const MARGEN = 32;
// Intensidad del mapa de calor (0 a 4), los mismos tonos que en pantalla.
const CALOR = [[244, 247, 252], [220, 230, 248], [179, 203, 242], [127, 166, 236], [47, 111, 208]];

// Montserrat reducida a caracteres latinos (licencia SIL OFL, en los
// metadatos de cada archivo). Se pide recien al descargar el primer informe.
const FUENTES = {
  normal: new URL("./fonts/Montserrat-Regular.ttf", import.meta.url).href,
  bold: new URL("./fonts/Montserrat-Bold.ttf", import.meta.url).href
};
let fuentesCargadas = null;
function cargarFuentes() {
  fuentesCargadas ||= Promise.all(Object.entries(FUENTES).map(async ([estilo, url]) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error("No se pudo cargar la tipografía del informe.");
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return [estilo, btoa(bin)];
  })).catch((e) => { fuentesCargadas = null; throw e; });
  return fuentesCargadas;
}

export async function informeDashboardPdf(d) {
  const fuentes = await cargarFuentes();
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  fuentes.forEach(([estilo, base64]) => {
    doc.addFileToVFS(`Montserrat-${estilo}.ttf`, base64);
    doc.addFont(`Montserrat-${estilo}.ttf`, "Montserrat", estilo);
  });
  const ancho = doc.internal.pageSize.getWidth(), alto = doc.internal.pageSize.getHeight(), util = ancho - MARGEN * 2;
  const escribir = (texto, x, y, { tam = 9, estilo = "normal", color = NAVY, ...op } = {}) => {
    doc.setFont("Montserrat", estilo); doc.setFontSize(tam); doc.setTextColor(...color);
    doc.text(texto, x, y, op);
  };
  // Baja a una hoja nueva si lo que sigue no entra entero.
  const lugar = (y, necesario) => {
    if (y + necesario <= alto - 40) return y;
    doc.addPage();
    return MARGEN + 12;
  };
  // Tabla con titulo. numericas: indices de columnas alineadas a la derecha.
  const tabla = ({ titulo, x = MARGEN, y, w = util, cabeza, filas, total, numericas = [], columnas = {}, pintar }) => {
    escribir(titulo, x, y, { tam: 10.5, estilo: "bold" });
    autoTable(doc, {
      startY: y + 8, margin: { left: x, right: ancho - x - w, top: MARGEN, bottom: 40 }, tableWidth: w,
      head: [cabeza], body: filas, foot: total ? [total] : undefined, showFoot: "lastPage", rowPageBreak: "avoid", theme: "plain",
      styles: { font: "Montserrat", fontSize: 8, textColor: NAVY, cellPadding: { top: 4, bottom: 4, left: 6, right: 6 }, lineColor: LINEA, lineWidth: { bottom: 0.6 } },
      headStyles: { font: "Montserrat", fontStyle: "bold", fontSize: 7.5, textColor: 255, fillColor: NAVY, lineWidth: 0 },
      footStyles: { font: "Montserrat", fontStyle: "bold", textColor: NAVY, lineWidth: 0 },
      columnStyles: columnas,
      didParseCell: (c) => { if (numericas.includes(c.column.index)) c.cell.styles.halign = "right"; pintar?.(c); },
      didDrawCell: (c) => {
        if (c.section !== "foot") return;
        doc.setDrawColor(...CONTROL); doc.setLineWidth(0.6);
        [0, 2].forEach((dy) => doc.line(c.cell.x, c.cell.y + dy, c.cell.x + c.cell.width, c.cell.y + dy));
      }
    });
    return doc.lastAutoTable.finalY;
  };

  const k = d.kpis;
  // ---- Hoja 1: encabezado, indicadores y composicion ----
  escribir(d.pizarra.toUpperCase(), MARGEN, 36, { tam: 7.5, estilo: "bold", color: TEXTO2, charSpace: 0.8 });
  escribir("Tablero de control de gestión · Informe", MARGEN, 56, { tam: 17, estilo: "bold" });
  const datos = doc.setFont("Montserrat", "normal").setFontSize(8.5).splitTextToSize(`Corte: ${d.corte} · Fuente: Notby · Generado el ${d.generado} · Filtros: ${d.filtros}`, util);
  escribir(datos, MARGEN, 71, { tam: 8.5, color: TEXTO2 });
  let y = 71 + (datos.length - 1) * 10 + 14;

  const indicadores = [
    ["Total de temas", d.total, d.total === d.cartera ? "Cartera total" : `De ${d.cartera} en cartera`],
    ["Temas activos", k.activos, `${d.pct(k.activos, d.total)} del total`],
    ["Temas cerrados", k.cerradosHistoricos, `${d.pct(k.cerradosHistoricos, d.total)} del total`],
    ["Vencidos", k.vencidosTemas, `${d.pct(k.vencidosTemas, k.activos)} de los activos`],
    ["Bloqueados", k.bloqueados, `${d.pct(k.bloqueados, k.activos)} de los activos`],
    ["Sin actividad", k.sinActividad, `+14 días · ${d.pct(k.sinActividad, k.activos)}`],
    ["Prioridad alta", d.alta, `${d.pct(d.alta, k.activos)} de los activos`],
    ["Resolución", k.cerradosHistoricos ? `${k.tiempoPromResolucion} días` : "—", k.cerradosHistoricos ? "Promedio" : "Sin temas cerrados"]
  ];
  const wInd = (util - 7 * 8) / 8;
  indicadores.forEach(([rotulo, valor, detalle], i) => {
    const x = MARGEN + i * (wInd + 8);
    doc.setDrawColor(...LINEA); doc.setFillColor(...PANEL); doc.setLineWidth(0.7);
    doc.roundedRect(x, y, wInd, 54, 5, 5, "FD");
    escribir(rotulo, x + 8, y + 14, { tam: 7, estilo: "bold", color: TEXTO2 });
    escribir(String(valor), x + 8, y + 33, { tam: 15, estilo: "bold" });
    escribir(detalle, x + 8, y + 46, { tam: 6.5, color: TEXTO2 });
  });
  y += 54 + 24;

  if (k.activos) {
    escribir("Estado de gestión de los temas activos", MARGEN, y, { tam: 10.5, estilo: "bold" });
    y += 8;
    let x = MARGEN, xLey = MARGEN;
    d.estados.forEach((e) => {
      const w = (e.cant / k.activos) * util, color = TONOS[TONO_ESTADO[e.nombre]] || CONTROL;
      doc.setFillColor(...color); doc.rect(x, y, Math.max(w - 1.5, 0.5), 16, "F");
      x += w;
      doc.roundedRect(xLey, y + 24, 8, 8, 1.5, 1.5, "F");
      const t = `${e.texto}: ${e.cant} (${d.pct(e.cant, k.activos)})`;
      escribir(t, xLey + 12, y + 31, { tam: 8 });
      xLey += 12 + doc.getTextWidth(t) + 18;
    });
    y += 56;
  }

  const w3 = (util - 2 * 18) / 3, col = (i) => MARGEN + i * (w3 + 18);
  const der = { 1: { cellWidth: 48 }, 2: { cellWidth: 62 } };
  const yTablas = y;
  tabla({ titulo: "Temas por estado", x: col(0), y, w: w3, cabeza: ["Estado", "Temas", "% activos"], numericas: [1, 2], columnas: der,
    filas: d.estados.map((e) => [e.texto, e.cant, d.pct(e.cant, k.activos)]), total: ["Total", k.activos, k.activos ? "100 %" : "0 %"] });
  tabla({ titulo: "Temas por responsable", x: col(1), y: yTablas, w: w3, cabeza: ["Responsable", "Temas"], numericas: [1], columnas: { 1: der[1] }, filas: d.filasResponsable.map((f) => [f.nombre, f.cant]) });
  tabla({ titulo: "Temas por etiqueta", x: col(2), y: yTablas, w: w3, cabeza: ["Etiqueta", "Temas"], numericas: [1], columnas: { 1: der[1] }, filas: d.filasEtiqueta.map((f) => [f.nombre, f.cant]) });

  // ---- Hoja 2: tiempos e hitos ----
  doc.addPage();
  y = MARGEN + 12;
  const suma = (filas, campo) => filas.reduce((a, f) => a + f[campo], 0);
  const conInicio = suma(d.antiguedad, "cant");
  const pies = [
    tabla({ titulo: "Antigüedad de los temas activos", x: col(0), y, w: w3, cabeza: ["Tramo", "Temas", "% activos"], numericas: [1, 2], columnas: der,
      filas: d.antiguedad.map((a) => [a.nombre, a.cant, d.pct(a.cant, k.activos)]), total: ["Total", conInicio, d.pct(conInicio, k.activos)] }),
    tabla({ titulo: "Ingresos y cierres · últimas 8 semanas", x: col(1), y, w: w3, cabeza: ["Semana del", "Ingresados", "Cerrados"], numericas: [1, 2], columnas: { 1: { cellWidth: 72 }, 2: { cellWidth: 64 } },
      filas: d.semanas.map((s) => [s.nombre, s.ingresados, s.cerrados]), total: ["Total", suma(d.semanas, "ingresados"), suma(d.semanas, "cerrados")] }),
    tabla({ titulo: "Seguimiento de hitos", x: col(2), y, w: w3, cabeza: ["Estado", "Hitos", "%"], numericas: [1, 2], columnas: der,
      filas: d.hitos.map((h) => [h.nombre, h.cant, d.pct(h.cant, d.totalHitos)]), total: ["Total", d.totalHitos, d.totalHitos ? "100 %" : "0 %"] })
  ];
  y = Math.max(...pies) + 28;

  if (d.atencion.length) {
    y = lugar(y, 90);
    y = tabla({ titulo: "Temas que requieren atención", y, cabeza: ["Código", "Tema", "Responsable", "Estado", "Motivo", "Fecha"], numericas: [5],
      columnas: { 0: { cellWidth: 48 }, 2: { cellWidth: 150 }, 3: { cellWidth: 68 }, 4: { cellWidth: 170 }, 5: { cellWidth: 60 } },
      filas: d.atencion.map((t) => [t.id, t.hito ? `${t.nombre}\nHito: ${t.hito}` : t.nombre, t.responsable, t.estado, t.motivo, t.fechaTxt]) }) + 28;
  }
  if (d.avance.length) {
    y = lugar(y, 90);
    y = tabla({ titulo: "Avance de hitos por tema", y, cabeza: ["Código", "Tema", "Hitos cumplidos", "Avance"], numericas: [2, 3],
      columnas: { 0: { cellWidth: 48 }, 2: { cellWidth: 100 }, 3: { cellWidth: 60 } }, filas: d.avance.map((a) => [a.id, a.nombre, `${a.hechos} de ${a.total}`, `${a.pct} %`]) }) + 28;
  }
  if (d.mapa.filas.length) {
    y = lugar(y, 90);
    y = tabla({ titulo: d.mapa.titulo, y, cabeza: d.mapa.cabeza, numericas: [9], filas: d.mapa.filas,
      columnas: { 0: { cellWidth: 150 }, 9: { cellWidth: 70 }, ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { cellWidth: (util - 220) / 8 }])) },
      pintar: (c) => {
        if (c.column.index < 1 || c.column.index > 8) return;
        c.cell.styles.halign = "center";
        if (c.section !== "body") return;
        const n = d.mapa.niveles[c.row.index][c.column.index - 1];
        c.cell.styles.fillColor = CALOR[n];
        c.cell.styles.textColor = n === 4 ? 255 : n ? NAVY : TEXTO2;
      } }) + 28;
  }
  if (d.senales.length) {
    y = lugar(y, 90);
    y = tabla({ titulo: "Señales por etiqueta", y, cabeza: ["Etiqueta", "Señal", "Detalle"], columnas: { 0: { cellWidth: 150 }, 1: { cellWidth: 90 } }, filas: d.senales }) + 28;
  }

  // ---- Textos de cierre ----
  const parrafo = (texto, tam, color, w = util, x = MARGEN) => {
    const lineas = doc.setFont("Montserrat", "normal").setFontSize(tam).splitTextToSize(texto, w);
    y = lugar(y, lineas.length * tam * 1.4);
    escribir(lineas, x, y, { tam, color, lineHeightFactor: 1.4 });
    y += lineas.length * tam * 1.4 + 4;
  };
  y = lugar(y, 150);
  escribir("Resumen ejecutivo de gestión", MARGEN, y, { tam: 10.5, estilo: "bold" });
  y += 16;
  d.resumen.parrafos.forEach((p) => parrafo(p.flat().join(""), 9, NAVY));
  y += 8;
  escribir("Acciones sugeridas", MARGEN, y, { tam: 9, estilo: "bold" });
  y += 14;
  d.resumen.acciones.forEach((a) => parrafo(`•  ${a}`, 9, NAVY, util - 8, MARGEN + 4));
  y = lugar(y + 10, 50);
  escribir("Nota metodológica", MARGEN, y, { tam: 8.5, estilo: "bold" });
  y += 12;
  parrafo(d.nota, 7.5, TEXTO2);

  const hojas = doc.getNumberOfPages();
  for (let i = 1; i <= hojas; i++) {
    doc.setPage(i);
    escribir(d.pizarra, MARGEN, alto - 18, { tam: 7, color: TEXTO2 });
    escribir(`Tablero de control de gestión · página ${i} de ${hojas}`, ancho - MARGEN, alto - 18, { tam: 7, color: TEXTO2, align: "right" });
  }
  return doc.output("arraybuffer");
}

export async function excelAtencion(filas) {
  const columnas = [
    ["Código", 10, "id"], ["Tema", 48, "nombre"], ["Hito", 26, "hito"], ["Responsable", 28, "responsable"], ["Etiquetas", 24, "etiquetas"],
    ["Estado", 14, "estado"], ["Prioridad", 11, "prioridad"], ["Expediente", 40, "expediente"], ["Motivo", 30, "motivo"], ["Fecha", 12, "fecha"]
  ];
  const wb = new ExcelJS.Workbook();
  wb.creator = "Notby";
  wb.created = new Date();
  const ws = wb.addWorksheet("Requieren atención", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columnas.map(([, width]) => ({ width }));
  const fuente = { name: "Montserrat", size: 10 };
  columnas.forEach(([titulo], i) => {
    const c = ws.getRow(1).getCell(i + 1);
    c.value = titulo;
    c.font = { ...fuente, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF232B4D" } };
    c.alignment = { vertical: "middle", horizontal: i === columnas.length - 1 ? "right" : "left", wrapText: true };
  });
  filas.forEach((f, n) => columnas.forEach(([, , clave], i) => {
    const c = ws.getRow(n + 2).getCell(i + 1);
    const esFecha = clave === "fecha" && f.fecha;
    c.value = esFecha ? new Date(`${f.fecha}T00:00:00Z`) : f[clave];
    c.font = clave === "motivo" && f.tipo === "venc" ? { ...fuente, bold: true, color: { argb: "FFB3261E" } } : fuente;
    c.alignment = { vertical: "top", wrapText: true };
    c.border = { bottom: { style: "thin", color: { argb: "FFDAE0EC" } } };
    if (esFecha) c.numFmt = "dd/mm/yyyy";
  }));
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: filas.length + 1, column: columnas.length } };
  return wb.xlsx.writeBuffer();
}
