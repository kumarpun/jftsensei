// Copies the pdf.js character maps, fonts and image decoders to public/pdfjs, where the PDF page loads them from.
// Runs before "npm run dev" and "npm run build", so the copies always match the installed pdfjs-dist.
import { cpSync, rmSync } from "node:fs";

const from = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const to = new URL("../public/pdfjs/", import.meta.url);

rmSync(to, { recursive: true, force: true });
for (const dir of ["cmaps", "standard_fonts", "wasm"]) cpSync(new URL(dir, from), new URL(dir, to), { recursive: true });
