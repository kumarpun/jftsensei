"use client";

import { Children, useRef, useState, useTransition } from "react";
import { reorderPdfs } from "@/app/actions";

// List whose rows can be dragged by their grip (.pdf-grip) to change the PDF order.
// `ids` lists the PDF id of each child row, in the same order; the new order is saved with reorderPdfs.
// The list is a <tbody> of <tr>s unless `as` names another element (the category pop-ups use <div>s).
export default function PdfRows({ as: List = "tbody", className = "", ids, children }) {
  const rows = new Map(Children.toArray(children).map((c, i) => [ids[i], c]));
  const [order, setOrder] = useState(ids);
  const [drag, setDrag] = useState(null);
  const [target, setTarget] = useState(null); // { id, after }
  const [pending, start] = useTransition();
  const armed = useRef(false); // drag only when it starts on the grip, so titles stay clickable/selectable

  const reset = () => { armed.current = false; setDrag(null); setTarget(null); };
  const onStart = (e, id) => {
    e.stopPropagation(); // in a category pop-up, SortableFolders around this list would cancel the drag
    if (pending || !armed.current) return e.preventDefault();
    setDrag(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `pdf:${id}`);
  };
  const onOver = (e, id) => {
    if (drag === null) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > r.top + r.height / 2;
    if (target?.id !== id || target.after !== after) setTarget({ id, after });
  };
  const onDrop = (e) => {
    e.preventDefault();
    if (drag === null || !target || target.id === drag) return reset();
    const next = order.filter((id) => id !== drag);
    next.splice(next.indexOf(target.id) + (target.after ? 1 : 0), 0, drag);
    reset();
    if (next.join() === order.join()) return;
    setOrder(next);
    start(() => reorderPdfs(next));
  };

  // Dropping is handled on the list, so letting go in the gap between two rows (where the line shows) counts too.
  return (
    <List className={`${className}${pending ? " pdf-saving" : ""}`.trim() || undefined} onDragOver={(e) => { if (drag !== null) e.preventDefault(); }} onDrop={onDrop}>
      {order.map((id) => {
        const row = rows.get(id);
        if (!row) return null;
        const Row = row.type;
        const cls = [row.props.className, drag === id && "pdf-dragging", target?.id === id && target.id !== drag && (target.after ? "pdf-drop-after" : "pdf-drop-before")].filter(Boolean).join(" ");
        return (
          <Row key={id} className={cls || undefined} draggable onMouseDown={(e) => { armed.current = !!e.target.closest?.(".pdf-grip"); }} onDragStart={(e) => onStart(e, id)} onDragOver={(e) => onOver(e, id)} onDragEnd={reset}>
            {row.props.children}
          </Row>
        );
      })}
    </List>
  );
}
