"use client";

import { Children, useState } from "react";

// Pill tabs over server-rendered variants (e.g. the 1/2/3 week copies of a linked category): one pill per child,
// only the picked child shows. All children stay mounted so their forms/menus keep state when switching.
export default function VariantTabs({ labels, initial = 0, children, itemClass = "variant-item" }) {
  const items = Children.toArray(children);
  const [sel, setSel] = useState(Math.min(Math.max(initial, 0), items.length - 1));
  return (
    <>
      <div className="variant-tabs" role="tablist">
        {labels.map((l, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === sel} className={`variant-tab${i === sel ? " on" : ""}`} onClick={() => setSel(i)}>{l}</button>
        ))}
      </div>
      {items.map((c, i) => <div key={i} className={itemClass} hidden={i !== sel}>{c}</div>)}
    </>
  );
}
