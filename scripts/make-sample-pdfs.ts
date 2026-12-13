/**
 * Generates the demo PDFs in supabase/seed-data/ from scripts/sample-content.ts.
 * The PDFs are committed, so you only need this to change the sample content.
 *   npm run sample-pdfs
 * Needs a Unicode TTF font for symbols like θ and μ (DejaVu Sans by default;
 * override with FONT_REGULAR / FONT_BOLD).
 */
import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { notesPages, NOTES_SUBTITLE, NOTES_TITLE, questionBank, QB_SUBTITLE, QB_TITLE, type Block } from "./sample-content";

const REGULAR = process.env.FONT_REGULAR ?? "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const BOLD = process.env.FONT_BOLD ?? "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
const OUT = path.resolve("supabase/seed-data");

function newDoc(file: string, title: string) {
  const doc = new PDFDocument({ size: "A4", margins: { top: 60, bottom: 60, left: 56, right: 56 }, info: { Title: title, Author: "Vidyankur Coaching Centre" } });
  doc.registerFont("R", REGULAR);
  doc.registerFont("B", BOLD);
  doc.pipe(fs.createWriteStream(path.join(OUT, file)));
  return doc;
}

function header(doc: PDFKit.PDFDocument, title: string, subtitle: string, page: number) {
  doc.font("B").fontSize(13).fillColor("#1b459a").text(title, { align: "left" });
  doc.font("R").fontSize(8.5).fillColor("#555").text(subtitle);
  doc.moveTo(56, doc.y + 4).lineTo(539, doc.y + 4).strokeColor("#c9d3e6").stroke();
  doc.moveDown(0.8);
  const y = doc.y;
  // Footer sits inside the bottom margin; lift the margin so pdfkit doesn't add a page.
  const bottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc.font("R").fontSize(8).fillColor("#777").text(`Page ${page}`, 56, 805, { width: 483, align: "right", lineBreak: false });
  doc.page.margins.bottom = bottom;
  doc.y = y;
  doc.x = 56;
}

function block(doc: PDFKit.PDFDocument, b: Block) {
  if ("h" in b) {
    doc.moveDown(0.4).font("B").fontSize(11.5).fillColor("#111").text(b.h).moveDown(0.25);
  } else if ("p" in b) {
    doc.font("R").fontSize(9.8).fillColor("#222").text(b.p, { align: "justify", lineGap: 1.5 }).moveDown(0.45);
  } else if ("li" in b) {
    for (const item of b.li) doc.font("R").fontSize(9.8).fillColor("#222").text(`•  ${item}`, { indent: 8, lineGap: 1.5 }).moveDown(0.2);
    doc.moveDown(0.3);
  } else {
    const top = doc.y;
    doc.font("B").fontSize(9).fillColor("#1b459a").text(b.title ?? "", 66, top + 6);
    doc.font("R").fontSize(10).fillColor("#111").text(b.box, 66, doc.y + 2, { width: 463, lineGap: 2 });
    const bottom = doc.y + 6;
    doc.rect(56, top, 483, bottom - top).strokeColor("#2f6fdf").lineWidth(0.8).stroke();
    doc.x = 56;
    doc.y = bottom + 8;
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const notes = newDoc("laws-of-motion-notes.pdf", NOTES_TITLE);
  notesPages.forEach((blocks, i) => {
    if (i > 0) notes.addPage();
    header(notes, NOTES_TITLE, NOTES_SUBTITLE, i + 1);
    blocks.forEach((b) => block(notes, b));
  });
  notes.end();

  const qb = newDoc("laws-of-motion-question-bank.pdf", QB_TITLE);
  let page = 1;
  header(qb, QB_TITLE, QB_SUBTITLE, page);
  questionBank.forEach((q, i) => {
    if (qb.y > 680) {
      qb.addPage();
      header(qb, QB_TITLE, QB_SUBTITLE, ++page);
    }
    qb.font("B").fontSize(9.8).fillColor("#111").text(`Q${i + 1}. [${q.difficulty}] ${q.q}`, { lineGap: 1.5 });
    qb.font("R").fontSize(8).fillColor("#666").text(`Source: ${q.source}`);
    q.options.forEach((o, j) => qb.font("R").fontSize(9.6).fillColor("#222").text(`(${"ABCD"[j]}) ${o}`, { indent: 14 }));
    qb.font("R").fontSize(9.4).fillColor("#0f5132").text(`Answer: (${q.answer})   Solution: ${q.solution}`, { indent: 14, lineGap: 1.2 });
    qb.moveDown(0.7);
  });
  qb.end();
  await new Promise((r) => setTimeout(r, 500));
  console.log(`Wrote PDFs to ${OUT}`);
}

main();
