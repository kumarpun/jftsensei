"use client";

import { useEffect } from "react";

// An open category card (details.cat-card) is shown as a big pop-up by CSS. This closes it on its ✕ (.cat-close),
// Esc or a click outside it — unless another dialog (e.g. Add set) is open on top.
// However it closes, the folders opened inside it are collapsed, so the pop-up reopens with every folder closed.
export default function CatPopup() {
  useEffect(() => {
    const openCard = () => document.querySelector(".cat-wrap > .cat-card[open]");
    const dialogOpen = () => document.querySelector(".modal-backdrop:not([hidden])");
    const onKey = (e) => {
      if (e.key !== "Escape" || dialogOpen()) return;
      const card = openCard();
      if (card) card.open = false;
    };
    const onClick = (e) => {
      const btn = e.target.closest?.(".cat-close");
      const card = btn?.parentElement.querySelector(":scope > .cat-card");
      if (card) card.open = false;
    };
    const onDown = (e) => {
      const card = openCard();
      if (!card || dialogOpen()) return;
      if (card.parentElement.contains(e.target) || e.target.closest?.(".modal-backdrop, .setmenu-list, .setmenu-shade")) return;
      e.preventDefault();
      e.stopPropagation();
      card.open = false;
    };
    // "toggle" does not bubble, so listen in the capture phase.
    const onToggle = (e) => {
      const card = e.target;
      if (!card.matches?.(".cat-wrap > .cat-card") || card.open) return;
      card.querySelectorAll("details.folder-card[open]").forEach((f) => { f.open = false; });
    };
    document.addEventListener("toggle", onToggle, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, []);
  return null;
}
