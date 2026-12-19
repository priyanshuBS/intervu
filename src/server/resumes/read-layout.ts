import { strFromU8, unzipSync } from "fflate";
import type { getDocumentProxy } from "unpdf";
import type { ResumeLayout } from "@/lib/ats";

type Pdf = Awaited<ReturnType<typeof getDocumentProxy>>;
type Piece = { x: number; end: number; y: number };

/** A space this wide, as a share of the page, separates columns and not words. */
const COLUMN_GAP = 0.03;
/** Bullet points start a little to the right of their column. */
const INDENT = 0.05;
const MIN_COLUMN_LINES = 8;
/** In a real second column, almost no line runs across the place where it starts. */
const MAX_CROSSING = 0.1;

/** Joins the words of each line, but not across a wide gap. */
function joinPieces(pieces: Piece[], pageWidth: number): Piece[] {
  const ordered = pieces.toSorted(
    (a, b) => Math.round(b.y / 3) - Math.round(a.y / 3) || a.x - b.x,
  );
  const joined: Piece[] = [];
  for (const piece of ordered) {
    const last = joined.at(-1);
    const isSameLine = last && Math.round(last.y / 3) === Math.round(piece.y / 3);
    if (last && isSameLine && piece.x - last.end < pageWidth * COLUMN_GAP) {
      last.end = Math.max(last.end, piece.end);
    } else {
      joined.push({ ...piece });
    }
  }
  return joined;
}

/**
 * Looks for many lines that start at the same place in the middle of the page, next to many
 * lines that end before it. The two sides do not need to be at the same height.
 */
function hasColumns(pieces: Piece[], pageWidth: number): boolean {
  const lines = joinPieces(pieces, pageWidth);
  return lines.some(({ x }) => {
    if (x < pageWidth * 0.2 || x > pageWidth * 0.75) return false;
    const column = lines.filter(
      (line) => line.x > x - 3 && line.x < x + pageWidth * INDENT,
    );
    if (column.length < MIN_COLUMN_LINES) return false;
    const heights = column.map((line) => line.y);
    const [bottom, top] = [Math.min(...heights), Math.max(...heights)];
    const beside = lines.filter(
      (line) => line.y >= bottom && line.y <= top && line.x < x - 3,
    );
    const crossing = beside.filter((line) => line.end > x);
    return (
      beside.length - crossing.length >= MIN_COLUMN_LINES &&
      crossing.length <= beside.length * MAX_CROSSING
    );
  });
}

export async function readPdfLayout(pdf: Pdf): Promise<ResumeLayout> {
  let columns = false;
  for (let number = 1; number <= pdf.numPages && !columns; number++) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const pieces = items.flatMap((item): Piece[] => {
      if (!("str" in item) || item.str.trim() === "") return [];
      const [, , , , x, y] = item.transform as number[];
      return [{ x, end: x + item.width, y }];
    });
    columns = hasColumns(pieces, page.getViewport({ scale: 1 }).width);
  }
  return { columns, tables: null, textBoxes: null, contactInHeader: null };
}

export function readDocxLayout(bytes: Uint8Array): ResumeLayout {
  const files = unzipSync(bytes, {
    filter: ({ name }) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(name),
  });
  const document = strFromU8(files["word/document.xml"]);
  const edges = Object.entries(files)
    .filter(([name]) => name !== "word/document.xml")
    .map(([, content]) => strFromU8(content).replace(/<[^>]+>/g, ""))
    .join("\n");
  const count = (pattern: RegExp) => document.match(pattern)?.length ?? 0;
  return {
    columns: /<w:cols\b[^>]*w:num="[2-9]"/.test(document),
    tables: count(/<w:tbl>/g),
    // Word saves every text box twice, once for old versions.
    textBoxes: count(/<wps:txbx\b/g) || count(/<w:txbxContent>/g),
    contactInHeader: /@[\w-]+\.\w|(?:\+?\d[\s().-]*){10,}/.test(edges),
  };
}
