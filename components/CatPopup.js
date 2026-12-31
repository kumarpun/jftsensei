"use client";

import { useEffect, useLayoutEffect } from "react";
import { loadView, saveView } from "@/lib/viewState";

const openCard = () => document.querySelector(".cat-wrap > .cat-card[open]");
const folderKey = (f) => f.dataset.dropFolder ?? null; // null: the PDFs folder
const groupKey = (g) => g.querySelector(".cat-wrap")?.dataset.catId;

// Remembers the open category, its folder and the open linked groups.
function saveList() {
  const wrap = openCard()?.parentElement;
  saveView("list", {
    cat: wrap?.dataset.catId ?? null,
    folders: wrap ? [...wrap.querySelectorAll("details.folder-card[open]")].map(folderKey) : [],
    groups: [...document.querySelectorAll("details.cat-group[open]")].map(groupKey),
    top: wrap?.scrollTop ?? 0,
  });
}

// A category already opened by the address (?cat=) wins over the remembered one.
function restoreList() {
  const saved = loadView("list");
  if (!saved) return;
  document.querySelectorAll("details.cat-group").forEach((g) => { if (saved.groups.includes(groupKey(g))) g.open = true; });
  const wrap = [...document.querySelectorAll(".cat-wrap")].find((w) => w.dataset.catId === saved.cat);
  const card = wrap?.querySelector(":scope > .cat-card");
  if (!card || (openCard() ?? card) !== card) return;
  card.open = true;
  wrap.querySelectorAll("details.folder-card").forEach((f) => { if (saved.folders.includes(folderKey(f))) f.open = true; });
  wrap.scrollTop = saved.top;
}

// An open category card (details.cat-card) is shown as a big pop-up by CSS. This closes it on its ✕ (.cat-close),
// Esc or a click outside it — unless another dialog (e.g. Add set) is open on top.
// However it closes, the folders opened inside it are collapsed, so the pop-up reopens with every folder closed.
// What is open is remembered, so it is still open after a reload.
export default function CatPopup() {
  useLayoutEffect(restoreList, []); // before the list is painted

  useEffect(() => {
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
      if (card.matches?.("details.cat-card, details.folder-card, details.cat-group")) saveList();
      if (!card.matches?.(".cat-wrap > .cat-card") || card.open) return;
      card.querySelectorAll("details.folder-card[open]").forEach((f) => { f.open = false; });
    };
    document.addEventListener("toggle", onToggle, true);
    window.addEventListener("pagehide", saveList); // for the scroll position
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener("pagehide", saveList);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, []);
  return null;
}
