/**
 * @module domain/pdf
 * @description PDF d'une seule page écrit à la main (PDF 1.4, polices standard Helvetica),
 * pour le programme du mois (domain/programme.js). Aucune dépendance : fonctionne dans le
 * navigateur comme dans Node. Mise en page : A4 portrait jusqu'à 5 colonnes de dates, paysage
 * au-delà, puis texte réduit jusqu'à ce que tout tienne ; en dernier recours, tableau réduit à l'échelle.
 */
import { HELVETICA, HELVETICA_BOLD } from './helvetica.js';

/** Page A4 en points (1/72 de pouce) et marge. */
const A4 = { short: 595.28, long: 841.89 };
const MARGIN = 36;
/** Couleurs du modèle Programme-COM : en-tête orange saumon, lignes alternées gris clair. */
const ORANGE = '1 0.6 0.4';
const GREY = '0.96 0.96 0.96';
/** Tailles de texte essayées (points), de la plus grande à la plus petite. */
const LARGEST = 12;
const SMALLEST = 5;
/** Largeur maximale d'une colonne de date, en tailles de texte (150 pt à 12 pt). */
const COLUMN_EMS = 12.5;

// Caractères des codes 0x80 à 0x9F de Windows-1252 (\0 : code sans caractère). Écrits en dur :
// le TextDecoder « windows-1252 » de Node 24 décode cette plage comme Latin-1.
const WIN_ANSI_80 = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';
/** Caractère → code WinAnsi : ASCII imprimable, plage 0x80–0x9F ci-dessus, puis Latin-1 (0xA0–0xFF). */
const WIN_ANSI = new Map();
for (let code = 32; code < 127; code++) WIN_ANSI.set(String.fromCharCode(code), code);
[...WIN_ANSI_80].forEach((char, index) => char !== '\0' && WIN_ANSI.set(char, 0x80 + index));
for (let code = 0xa0; code < 256; code++) WIN_ANSI.set(String.fromCharCode(code), code);

/** Texte → octets WinAnsi, sous forme de chaîne binaire ; un caractère hors encodage devient « ? ». */
export function winAnsi(text = '') {
  let out = '';
  for (const char of String(text).normalize('NFC')) out += String.fromCharCode(WIN_ANSI.get(char) ?? 63);
  return out;
}

/** Largeur en points d'un texte déjà encodé, à la taille `size`. */
function textWidth(binary, size, bold = false) {
  const table = bold ? HELVETICA_BOLD : HELVETICA;
  let total = 0;
  for (let i = 0; i < binary.length; i++) total += table[binary.charCodeAt(i) - 32] ?? 0;
  return (total * size) / 1000;
}

/** Nombre écrit dans le PDF : deux décimales au plus. */
const num = (value) => String(Math.round(value * 100) / 100);
/** Chaîne littérale PDF : « \ », « ( » et « ) » sont échappés. */
const literal = (binary) => `(${binary.replace(/[\\()]/g, '\\$&')})`;
/** Mots d'un paragraphe, avec leur graisse. */
const paragraph = (text, bold = false) =>
  winAnsi(text)
    .split(' ')
    .filter(Boolean)
    .map((word) => ({ text: word, bold }));
/** Nom affiché : la partie qui distingue les homonymes (après le prénom) est en gras, comme « KEVIN W. ». */
function nameParagraph(name) {
  const [first, ...rest] = paragraph(name);
  return first ? [first, ...rest.map((word) => ({ ...word, bold: true }))] : [];
}

/** Largeur d'une ligne de mots, espaces compris. */
function lineWidth(words, size) {
  const spaces = Math.max(0, words.length - 1) * textWidth(' ', size);
  return words.reduce((sum, word) => sum + textWidth(word.text, size, word.bold), spaces);
}

/** Coupe un paragraphe en lignes de largeur `max` ; un mot plus large que `max` reste seul sur sa ligne. */
function wrap(words, max, size) {
  const lines = [];
  for (const word of words) {
    const line = lines.at(-1);
    if (line && lineWidth([...line, word], size) <= max) line.push(word);
    else lines.push([word]);
  }
  return lines;
}

/** Contenu du tableau en paragraphes, indépendant de la taille du texte. */
function prepare(grid) {
  return {
    title: grid.title ?? '',
    corner: paragraph(grid.year ?? '', true),
    headers: grid.columns.map((column) => [paragraph(column.weekday, true), paragraph(column.date, true)]),
    labels: grid.rows.map((row) => [paragraph(row.label, true)]),
    cells: grid.rows.map((row) => row.cells.map((names) => names.map(nameParagraph))),
  };
}

/** Largeur du plus long mot d'une liste de cases (chaque case : liste de paragraphes). */
function widestWord(cells, size) {
  const words = cells.flat(2);
  return Math.max(0, ...words.map((word) => textWidth(word.text, size, word.bold)));
}

/** Mise en page à la taille `size` : colonnes, lignes coupées, hauteurs, et si tout tient sur la page. */
function layout(content, page, size) {
  const lead = size * 1.17;
  const padX = size * 0.5;
  const padY = size * 0.6;
  const cornerSize = size * 1.5;
  const availW = page.width - 2 * MARGIN;
  const availH = page.height - 2 * MARGIN;
  const count = content.headers.length;
  const labelW = Math.max(widestWord(content.labels, size), lineWidth(content.corner, cornerSize)) + 2 * padX;
  // Un nom n'est jamais coupé (« M. » seul passerait pour une autre personne) : il doit tenir en entier.
  const widestName = Math.max(0, ...content.cells.flat(2).map((name) => lineWidth(name, size)));
  const neededW = Math.max(widestWord(content.headers, size), widestName) + 2 * padX;
  const columnW = count ? Math.max(neededW, Math.min(COLUMN_EMS * size, (availW - labelW) / count)) : 0;
  const lines = (cell, width) => cell.flatMap((words) => wrap(words, width - 2 * padX, size));
  const header = content.headers.map((cell) => lines(cell, columnW));
  const headerH = Math.max(cornerSize * 1.17, ...header.map((cell) => cell.length * lead)) + 2 * padY;
  const rows = content.labels.map((label, index) => {
    // Cases : un nom par ligne, sans coupure.
    const cells = content.cells[index];
    const labelLines = lines(label, labelW);
    const height = Math.max(2, labelLines.length, ...cells.map((cell) => cell.length)) * lead + 2 * padY;
    return { label: labelLines, cells, height };
  });
  // Titre : jusqu'à 1,25 fois la taille du texte, réduit s'il dépasse la largeur de la page.
  const titleBase = lineWidth(paragraph(content.title, true), 1);
  const titleSize = Math.min(size * 1.25, titleBase ? availW / titleBase : Infinity);
  const titleH = content.title ? titleSize * 1.17 + size : 0;
  const tableW = labelW + count * columnW;
  const tableH = headerH + rows.reduce((sum, row) => sum + row.height, 0);
  const fits = tableW <= availW + 0.01 && titleH + tableH <= availH + 0.01;
  return {
    size,
    lead,
    padX,
    padY,
    cornerSize,
    labelW,
    columnW,
    header,
    headerH,
    rows,
    titleSize,
    titleH,
    tableW,
    tableH,
    fits,
  };
}

/** Instructions d'une ligne de mots : les mots de même graisse sont regroupés. */
function drawLine(words, x, y, size) {
  const runs = [];
  words.forEach((word, index) => {
    const text = (index ? ' ' : '') + word.text;
    if (runs.at(-1)?.bold === word.bold) runs.at(-1).text += text;
    else runs.push({ text, bold: word.bold });
  });
  const shows = runs.map((run) => `/${run.bold ? 'F2' : 'F1'} ${num(size)} Tf ${literal(run.text)} Tj`);
  return `BT ${num(x)} ${num(y)} Td ${shows.join(' ')} ET`;
}

/** Lignes d'une case, alignées en haut à gauche ; `top` est la distance au haut du tableau. */
function drawCell(lines, left, top, plan) {
  return lines.map((words, index) =>
    drawLine(words, left + plan.padX, -(top + plan.padY + index * plan.lead + plan.size * 0.82), plan.size),
  );
}

/** Flux de contenu de la page : titre, puis tableau placé (et réduit si besoin) par une matrice `cm`. */
function draw(plan, page, content) {
  const out = ['0 g'];
  const availW = page.width - 2 * MARGIN;
  const availH = page.height - 2 * MARGIN;
  if (content.title) {
    const words = paragraph(content.title, true);
    const x = (page.width - lineWidth(words, plan.titleSize)) / 2;
    out.push(drawLine(words, x, page.height - MARGIN - plan.titleSize * 0.82, plan.titleSize));
  }
  const scale = Math.min(1, availW / (plan.tableW || 1), (availH - plan.titleH) / (plan.tableH || 1));
  const left = (page.width - plan.tableW * scale) / 2;
  out.push(`q ${num(scale)} 0 0 ${num(scale)} ${num(left)} ${num(page.height - MARGIN - plan.titleH)} cm`);
  // Fonds : en-tête orange, puis une ligne sur deux en gris (la première comprise).
  out.push(`${ORANGE} rg 0 ${num(-plan.headerH)} ${num(plan.tableW)} ${num(plan.headerH)} re f`);
  let top = plan.headerH;
  const tops = plan.rows.map((row) => {
    const at = top;
    top += row.height;
    return at;
  });
  plan.rows.forEach((row, index) => {
    if (index % 2 === 0)
      out.push(`${GREY} rg 0 ${num(-tops[index] - row.height)} ${num(plan.tableW)} ${num(row.height)} re f`);
  });
  // Bordures noires fines : contour, une ligne par rangée, une par colonne.
  out.push('0 G 0.6 w');
  out.push(`0 ${num(-plan.tableH)} ${num(plan.tableW)} ${num(plan.tableH)} re S`);
  for (const y of [plan.headerH, ...tops.slice(1)])
    out.push(`0 ${num(-y)} m ${num(plan.tableW)} ${num(-y)} l S`);
  plan.header.forEach((_, index) => {
    const x = plan.labelW + index * plan.columnW;
    out.push(`${num(x)} 0 m ${num(x)} ${num(-plan.tableH)} l S`);
  });
  // Textes : année dans la case d'angle, dates en en-tête, libellés et noms dans les rangées.
  out.push('0 g');
  const cornerY = -(plan.headerH / 2 + plan.cornerSize * 0.35);
  if (content.corner.length) out.push(drawLine(content.corner, plan.padX, cornerY, plan.cornerSize));
  plan.header.forEach((lines, index) =>
    out.push(...drawCell(lines, plan.labelW + index * plan.columnW, 0, plan)),
  );
  plan.rows.forEach((row, index) => {
    out.push(...drawCell(row.label, 0, tops[index], plan));
    row.cells.forEach((lines, column) =>
      out.push(...drawCell(lines, plan.labelW + column * plan.columnW, tops[index], plan)),
    );
  });
  out.push('Q');
  return out.join('\n');
}

/** Texte d'information (titre du document) en UTF-16BE hexadécimal : tous les caractères passent. */
function utf16(text) {
  // Unités UTF-16 une à une : un emoji donne sa paire de substitution, comme l'exige le format.
  const units = Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
  return `<FEFF${units.map((unit) => unit.toString(16).padStart(4, '0').toUpperCase()).join('')}>`;
}

/** Fichier PDF complet : objets numérotés, table `xref` aux décalages exacts, `trailer`. */
function pdfFile(page, stream, title) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] ` +
      '/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    `<< /Title ${utf16(title)} /Producer (Planning Serein) >>`,
  ];
  // Commentaire binaire en 2e ligne : signale aux outils que le fichier contient des octets > 127.
  let file = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = objects.map((body, index) => {
    const at = file.length;
    file += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(file, (char) => char.charCodeAt(0));
}

/**
 * PDF d'une page à partir du tableau de programmeGrid.
 * @param grid { year, title, columns: [{ weekday, date }], rows: [{ label, cells: [[nom…]…] }] }
 * @returns {Uint8Array} octets du fichier
 */
export function tablePdf(grid) {
  const landscape = grid.columns.length > 5;
  const page = landscape ? { width: A4.long, height: A4.short } : { width: A4.short, height: A4.long };
  const content = prepare(grid);
  let plan = layout(content, page, LARGEST);
  for (let size = LARGEST - 0.5; !plan.fits && size >= SMALLEST; size -= 0.5)
    plan = layout(content, page, size);
  return pdfFile(page, draw(plan, page, content), grid.title ?? '');
}

/** Déclenche le téléchargement du PDF dans le navigateur. */
export function downloadPdf(filename, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Libéré plus tard : certains navigateurs lisent encore l'adresse juste après le clic.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
