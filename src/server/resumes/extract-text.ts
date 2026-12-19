import { unzipSync } from "fflate";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { ResumeLayout } from "@/lib/ats";
import type { ResumeFileType } from "@/lib/resume";
import { readDocxLayout, readPdfLayout } from "./read-layout";

const MAX_PAGES = 10;
const MIN_CHARACTERS = 150;
/** About 4,500 tokens. A longer text would not fit in Groq's free per-minute limit. */
const MAX_CHARACTERS = 18_000;
const MAX_UNZIPPED_BYTES = 40 * 1024 * 1024;

/** A problem with the uploaded file. `message` is safe to display. */
export class ResumeFileError extends Error {}

export type ExtractedResume = {
  fileType: ResumeFileType;
  pageCount: number | null;
  text: string;
  layout: ResumeLayout;
};

const startsWith = (bytes: Uint8Array, signature: number[]) =>
  signature.every((byte, index) => bytes[index] === byte);

/** Looks at the content only: names and MIME types sent by the browser are not trusted. */
function detectFileType(bytes: Uint8Array): ResumeFileType {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // %PDF-
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) && isSafeWordDocument(bytes))
    return "docx";
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) {
    throw new ResumeFileError(
      "This is an old Word file or a password-protected one. Save it as a normal DOCX or PDF.",
    );
  }
  throw new ResumeFileError("This file is not a PDF or a Word (DOCX) document.");
}

/** Reads the zip index without unpacking it, to reject other zips and zip bombs. */
function isSafeWordDocument(bytes: Uint8Array): boolean {
  let hasDocument = false;
  let totalBytes = 0;
  try {
    unzipSync(bytes, {
      filter: (entry) => {
        hasDocument ||= entry.name === "word/document.xml";
        totalBytes += entry.originalSize;
        return false;
      },
    });
  } catch {
    return false;
  }
  if (totalBytes > MAX_UNZIPPED_BYTES) {
    throw new ResumeFileError(
      "This Word file is too large once opened. Save it as a PDF.",
    );
  }
  return hasDocument;
}

async function readPdf(bytes: Uint8Array) {
  const pdf = await getDocumentProxy(bytes);
  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new ResumeFileError(
        `This PDF has ${pdf.numPages} pages. Upload a resume with ${MAX_PAGES} pages or fewer.`,
      );
    }
    const { text } = await extractText(pdf, { mergePages: true });
    return { text, pageCount: pdf.numPages, layout: await readPdfLayout(pdf) };
  } finally {
    await pdf.cleanup();
  }
}

async function readDocx(bytes: Uint8Array) {
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  return { text: value, pageCount: null, layout: readDocxLayout(bytes) };
}

function cleanText(text: string): string {
  return (
    text
      .replace(/\r\n?/g, "\n")
      // Joined letters such as "ﬁ" would break keyword matching.
      .replace(/[\uFB00-\uFB06]/g, (ligature) => ligature.normalize("NFKD"))
      // Postgres cannot store null characters, and the others are invisible.
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u00AD\u200B\uFEFF]/g, "")
      .replace(/[^\S\n]+/g, " ")
      .replace(/ ?\n ?/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

export async function extractResume(bytes: Uint8Array): Promise<ExtractedResume> {
  const fileType = detectFileType(bytes);

  let result;
  try {
    result = await (fileType === "pdf" ? readPdf(bytes) : readDocx(bytes));
  } catch (error) {
    if (error instanceof ResumeFileError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new ResumeFileError(
        "This PDF is password-protected. Remove the password and try again.",
      );
    }
    throw new ResumeFileError(
      "This file could not be opened. It may be damaged. Export it again and retry.",
    );
  }

  const text = cleanText(result.text);
  if (text.replace(/\s/g, "").length < MIN_CHARACTERS) {
    throw new ResumeFileError(
      fileType === "pdf"
        ? "This PDF has little or no readable text. It is probably a scan or an image. Export it from Word or Google Docs instead, so the text can be selected."
        : "This document has almost no text in it.",
    );
  }
  if (text.length > MAX_CHARACTERS) {
    throw new ResumeFileError(
      "This document is too long for a resume. Shorten it to about six pages.",
    );
  }
  return { fileType, pageCount: result.pageCount, text, layout: result.layout };
}
