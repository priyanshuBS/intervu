import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { makeDocx, makePdf, SAMPLE_RESUME_LINES } from "@/test/files";
import { extractResume } from "./extract-text";

describe("extractResume", () => {
  it("reads a PDF", async () => {
    const result = await extractResume(makePdf(SAMPLE_RESUME_LINES));
    expect(result).toMatchObject({ fileType: "pdf", pageCount: 1 });
    expect(result.text).toContain("Northwind Traders");
    expect(result.text.split("\n").length).toBeGreaterThan(8);
  });

  it("reads a DOCX and cleans its text", async () => {
    const lines = [...SAMPLE_RESUME_LINES, "Ef\uFB01cient\u200B   worker"];
    const result = await extractResume(makeDocx(lines));
    expect(result).toMatchObject({ fileType: "docx", pageCount: null });
    expect(result.text).toContain("Efficient worker");
  });

  it.each([
    ["an image-only PDF", () => makePdf([]), /scan or an image/],
    ["an almost empty DOCX", () => makeDocx(["Hello"]), /almost no text/],
    ["a PDF with too many pages", () => makePdf(SAMPLE_RESUME_LINES, 11), /11 pages/],
    [
      "a very long document",
      () => makeDocx(Array(400).fill("word ".repeat(20))),
      /too long/,
    ],
    ["a damaged PDF", () => strToU8("%PDF-1.7 broken"), /could not be opened/],
    ["plain text", () => strToU8("My resume"), /not a PDF or a Word/],
    [
      "a zip that is not a DOCX",
      () => zipSync({ "a.txt": strToU8("a") }),
      /not a PDF or a Word/,
    ],
    ["an old DOC", () => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), /old Word file/],
    [
      "a zip bomb",
      () =>
        zipSync({
          "word/document.xml": strToU8("<a/>"),
          "word/media/big.bin": new Uint8Array(41 * 1024 * 1024),
        }),
      /too large once opened/,
    ],
  ])("rejects %s", async (_, file, message) => {
    await expect(extractResume(file())).rejects.toThrow(message);
  });
});
