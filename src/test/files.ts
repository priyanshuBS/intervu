import { strToU8, zipSync } from "fflate";

/** Invented content for tests. Never put a real resume in this repository. */
export const SAMPLE_RESUME_LINES = [
  "Asha Verma",
  "asha@example.com | +91 00000 00000",
  "EXPERIENCE",
  "Backend Developer, Northwind Traders, Jan 2022 - Present",
  "- Reduced report load time from 9 seconds to 2 seconds by rewriting SQL queries",
  "- Built a REST API in Node.js used by 40 stores",
  "PROJECTS",
  "ShelfScan: barcode stock counter made with React and PostgreSQL",
  "EDUCATION",
  "B.Tech Computer Science, Example University, 2018 - 2022",
  "SKILLS",
  "TypeScript, Node.js, React, PostgreSQL, Docker, C++",
];

/** Builds a minimal valid PDF with one text line per entry, and an optional second column. */
export function makePdf(
  lines: string[],
  pages = 1,
  rightColumn: string[] = [],
): Uint8Array {
  const column = (texts: string[], x: number) => {
    const escaped = texts.map((line) => line.replace(/[\\()]/g, "\\$&"));
    return `BT /F1 11 Tf 14 TL ${x} 780 Td ${escaped.map((line) => `(${line}) Tj T*`).join(" ")} ET`;
  };
  const stream = `${column(lines, 50)} ${column(rightColumn, 330)}`;
  const pageIds = Array.from({ length: pages }, (_, i) => 5 + i);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ...pageIds.map(
      () =>
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>",
    ),
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return strToU8(pdf, true);
}

export function makeDocx(lines: string[]): Uint8Array {
  const escape = (line: string) =>
    line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = lines
    .map((line) => `<w:p><w:r><w:t>${escape(line)}</w:t></w:r></w:p>`)
    .join("");
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    "word/document.xml": strToU8(
      `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
    ),
  });
}
