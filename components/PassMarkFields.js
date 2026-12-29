"use client";

import { useState } from "react";

// Fields of the category pass mark pop-up: pass mark (in marks or %) and levels (always in marks). Mounted only while the pop-up is open.
export default function PassMarkFields({ cat }) {
  const [unit, setUnit] = useState(cat?.pass_unit === "percent" ? "percent" : "marks");
  const [levels, setLevels] = useState(() => {
    const saved = JSON.parse(cat?.pass_levels || "[]");
    return (saved.length ? saved : [{ name: "", min: "" }]).map((l, key) => ({ ...l, key }));
  });
  const percent = unit === "percent";
  const add = () => setLevels((ls) => [...ls, { name: "", min: "", key: Math.max(-1, ...ls.map((l) => l.key)) + 1 }]);
  return (
    <div className="stack">
      <label>Pass mark type
        <select name="pass_unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="marks">Marks</option>
          <option value="percent">Percent (%)</option>
        </select>
      </label>
      <label>{percent ? "Percent needed to pass" : "Marks needed to pass"}
        <input name="pass_mark" type="number" min="1" max={percent ? 100 : 10000} step="1" defaultValue={cat?.pass_mark ?? ""} />
      </label>
      <div className="pass-levels">
        <strong>Levels <span className="muted">(optional, in marks)</span></strong>
        {levels.map((l) => (
          <div className="pass-level" key={l.key}>
            <input name="level_name" aria-label="Level name" maxLength={20} placeholder="e.g. A+" defaultValue={l.name} />
            <input name="level_min" aria-label="Level from marks" type="number" min="0" max={10000} step="1" placeholder="From 200" defaultValue={l.min} />
            <span className="muted">to</span>
            <input name="level_max" aria-label="Level to marks" type="number" min="0" max={10000} step="1" placeholder="To 250" defaultValue={l.max ?? ""} />
            <button type="button" className="sm" aria-label="Remove level" onClick={() => setLevels((ls) => ls.filter((x) => x.key !== l.key))}>✕</button>
          </div>
        ))}
        <button type="button" className="sm" onClick={add}>+ Add level</button>
      </div>
      <div className="muted">
        Applies to every set with its own questions in this category, not Google Forms. Leave the pass mark empty for 50%.
        {!percent && " A set whose total is below the pass mark also uses 50%."} Customers get the level whose range holds their marks. Marks on a shared edge (180–200 and 200–250) get the higher level. An empty “to” means up to the next level.
      </div>
    </div>
  );
}
