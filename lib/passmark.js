import { query, schemaReady } from "@/lib/db";

// Pass mark and levels set per category. pass_unit says how pass_mark is read: "percent", or NULL for marks.
// pass_mark NULL means the default below. pass_levels is a JSON list [{ name, min, max }], highest min first; min and max are always in marks, and no max means up to the next level.
// Adds the columns on first use, like ensurePdfs; every query that names them must await this first.
let ready;
const addColumn = (ddl) =>
  query(`ALTER TABLE categories ADD COLUMN ${ddl}`).catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; });
export const ensurePassMark = () =>
  (ready ??= schemaReady("SELECT pass_mark, pass_unit, pass_levels FROM categories LIMIT 0")
    .then((ok) => ok || addColumn("pass_mark INT NULL")
      .then(() => addColumn("pass_unit VARCHAR(10) NULL"))
      .then(() => addColumn("pass_levels TEXT NULL")))
    .catch((e) => {
      ready = null;
      throw e;
    }));

// Columns for queries over `tests t`: the rules of the set's own category. Pass the resulting row as `rules` below.
export const PASS_RULES_SQL = ["pass_mark", "pass_unit", "pass_levels"]
  .map((col) => `(SELECT c.${col} FROM categories c WHERE c.id = t.category_id) AS ${col}`)
  .join(", ");

const DEFAULT_PASS_PERCENT = 50;
const MAX_MARKS = 10000;
const percentOf = (score, total) => (total > 0 ? Math.round((score / total) * 100) : 0);

// The category pass mark when it can be used for this total. Marks above the total could never be reached, so they are ignored (null).
const usablePassMark = (total, rules) =>
  rules.pass_mark > 0 && (rules.pass_unit === "percent" || rules.pass_mark <= total) ? Number(rules.pass_mark) : null;

// "200" or "80%"; null when the default applies.
export function passMarkLabel(total, rules) {
  const mark = usablePassMark(total, rules);
  return mark ? `${mark}${rules.pass_unit === "percent" ? "%" : ""}` : null;
}

export function isPassed(score, total, rules) {
  if (!(total > 0)) return false;
  const mark = usablePassMark(total, rules);
  if (mark && rules.pass_unit !== "percent") return score >= mark;
  return percentOf(score, total) >= (mark ?? DEFAULT_PASS_PERCENT);
}

// Name of the level whose range holds the score, or null. A score on the edge of two ranges gets the higher level.
export function levelOf(score, total, rules) {
  if (!rules.pass_levels || !(total > 0)) return null;
  const level = JSON.parse(rules.pass_levels).find((l) => score >= l.min);
  return level && score <= (level.max ?? Infinity) ? level.name : null;
}

// Reads the pass mark form. Returns { mark, unit, levels } ready to store, or { error }.
export function parsePassRules(formData) {
  const percent = formData.get("pass_unit") === "percent";
  const maxMark = percent ? 100 : MAX_MARKS;
  const whole = (raw, min, max) => /^\d+$/.test(raw) && Number(raw) >= min && Number(raw) <= max;
  const text = (v) => String(v || "").trim();
  const raw = text(formData.get("pass_mark"));
  if (raw && !whole(raw, 1, maxMark)) return { error: `Pass mark must be a whole number from 1 to ${maxMark}.` };
  const mins = formData.getAll("level_min").map(text);
  const maxs = formData.getAll("level_max").map(text);
  const levels = [];
  for (const [i, value] of formData.getAll("level_name").entries()) {
    const name = text(value);
    const min = mins[i] || "";
    const top = maxs[i] || "";
    if (!name && !min && !top) continue;
    if (!name || !min) return { error: "Each level needs a name and from marks." };
    if (name.length > 20) return { error: "Level name is too long (max 20)." };
    if (!whole(min, 0, MAX_MARKS) || (top && !whole(top, 0, MAX_MARKS))) return { error: `Level marks must be a whole number from 0 to ${MAX_MARKS}.` };
    if (top && Number(top) < Number(min)) return { error: `Level ${name}: "to" marks must not be below "from" marks.` };
    if (levels.some((l) => l.min === Number(min) || l.name.toLowerCase() === name.toLowerCase())) return { error: "Two levels have the same name or from marks." };
    levels.push({ name, min: Number(min), max: top ? Number(top) : null });
  }
  if (levels.length > 20) return { error: "Too many levels (max 20)." };
  levels.sort((a, b) => b.min - a.min);
  // Ranges may share an edge (180-200 and 200-250) but not overlap.
  const over = levels.findIndex((l, i) => i > 0 && l.max !== null && l.max > levels[i - 1].min);
  if (over > 0) return { error: `Levels ${levels[over].name} and ${levels[over - 1].name} overlap.` };
  return { mark: raw ? Number(raw) : null, unit: percent ? "percent" : null, levels: levels.length ? JSON.stringify(levels) : null };
}
