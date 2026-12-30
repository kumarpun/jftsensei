import { query } from "./db";
import { JFT_SECTIONS } from "./sections";

// Section names offered when writing a question: the JFT-Basic ones always come first, then those added by admins, who can delete them.
export async function getSections() {
  const rows = await query("SELECT name FROM sections ORDER BY id");
  return [...new Set([...JFT_SECTIONS.map((s) => s.value), ...rows.map((r) => r.name)])];
}
