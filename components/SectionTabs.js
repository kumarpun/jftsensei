"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { reorderSections } from "@/app/actions";

// The section buttons above a set's questions: click to show one section, drag to change the order of the sections, here and for customers.
// tabs: [{ section, name }] in their current order; shown: the section being shown (null is all).
export default function SectionTabs({ testId, tabs, shown, pick }) {
  const nav = useRef(null);
  const [saving, start] = useTransition();
  const [order, setOrder] = useOptimistic(tabs); // the dropped order, until the saved one arrives; undone if the save fails
  const [drag, setDrag] = useState(null); // { section, before }: the dragged one and the one it would land in front of (null is the end)

  // The first other tab whose middle is right of the pointer.
  const target = (x) => {
    const buttons = [...nav.current.querySelectorAll("[draggable]")];
    const i = order.findIndex((t, n) => {
      const r = buttons[n].getBoundingClientRect();
      return t.section !== drag.section && x < r.left + r.width / 2;
    });
    return i < 0 ? null : order[i].section;
  };

  const onDragOver = (e) => {
    if (!drag) return;
    e.preventDefault();
    const before = target(e.clientX);
    if (before !== drag.before) setDrag({ ...drag, before });
  };

  const onDrop = (e) => {
    if (!drag) return;
    e.preventDefault();
    const before = target(e.clientX);
    const next = order.filter((t) => t.section !== drag.section);
    next.splice(before === null ? next.length : next.findIndex((t) => t.section === before), 0, order.find((t) => t.section === drag.section));
    setDrag(null);
    if (next.every((t, i) => t === order[i])) return;
    start(async () => {
      setOrder(next);
      try {
        await reorderSections(testId, next.map((t) => t.section));
      } catch {
        alert("Could not save the new section order. Please try again.");
      }
    });
  };

  const others = drag ? order.filter((t) => t.section !== drag.section) : [];
  const mark = (section) => {
    if (!drag) return "";
    if (section === drag.section) return "tab-dragging";
    if (drag.before === undefined) return "";
    if (section === drag.before) return "tab-drop-before";
    return drag.before === null && section === others.at(-1).section ? "tab-drop-after" : "";
  };

  return (
    <nav ref={nav} className="q-jump" aria-label="Show section" aria-busy={saving} onDragOver={onDragOver} onDrop={onDrop}>
      <button type="button" className={`sm ${shown === null ? "primary" : ""}`} aria-pressed={shown === null} onClick={() => pick(null)}>All</button>
      {order.map((t) => (
        <button
          type="button"
          className={`sm ${shown === t.section ? "primary" : ""} ${mark(t.section)}`}
          aria-pressed={shown === t.section}
          key={t.section}
          title="Drag to change the order"
          draggable={!saving}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", t.name);
            setDrag({ section: t.section });
          }}
          onDragEnd={() => setDrag(null)}
          onClick={() => pick(t.section)}
        >
          <span className="tab-grip" aria-hidden="true">⠿</span> {t.name}
        </button>
      ))}
    </nav>
  );
}
