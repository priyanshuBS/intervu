import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { makeDocx, makePdf, SAMPLE_RESUME_LINES } from "@/test/files";
import { extractResume } from "./extract-text";

const layoutOf = async (file: Uint8Array) => (await extractResume(file)).layout;

it("tells one column from two in a PDF", async () => {
  const short = SAMPLE_RESUME_LINES.map((line) => line.slice(0, 35));
  const right = short.map((_, index) => `Right column text ${index}`);
  expect((await layoutOf(makePdf(SAMPLE_RESUME_LINES))).columns).toBe(false);
  expect((await layoutOf(makePdf(short, 1, right))).columns).toBe(true);
});

it("does not take dates next to full lines for a column", async () => {
  const lines = Array.from({ length: 24 }, (_, index) =>
    index % 2
      ? "A long line of text that runs across most of the page ".repeat(2)
      : "Job",
  );
  const dates = lines.map((_, index) => (index % 2 ? "" : "Jan 2022 - Present"));
  expect((await layoutOf(makePdf(lines, 1, dates))).columns).toBe(false);
});

it("does not take a few dates on the right for a column", async () => {
  const short = SAMPLE_RESUME_LINES.map((line) => line.slice(0, 35));
  const dates = Array(4).fill("Jan 2022 - Present");
  expect((await layoutOf(makePdf(short, 1, dates))).columns).toBe(false);
});

it("finds tables, text boxes, columns and a header with contact details in Word files", async () => {
  expect(await layoutOf(makeDocx(SAMPLE_RESUME_LINES))).toEqual({
    columns: false,
    tables: 0,
    textBoxes: 0,
    contactInHeader: false,
  });

  const files = unzipSync(makeDocx(SAMPLE_RESUME_LINES));
  const document = strFromU8(files["word/document.xml"]).replace(
    "</w:body>",
    '<w:tbl></w:tbl><w:p><w:r><w:pict><w:txbxContent></w:txbxContent></w:pict></w:r></w:p><w:sectPr><w:cols w:num="2"/></w:sectPr></w:body>',
  );
  const changed = zipSync({
    ...files,
    "word/document.xml": strToU8(document),
    "word/header1.xml": strToU8("<w:hdr><w:t>asha@example.com</w:t></w:hdr>"),
  });
  expect(await layoutOf(changed)).toEqual({
    columns: true,
    tables: 1,
    textBoxes: 1,
    contactInHeader: true,
  });
});
