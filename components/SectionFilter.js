"use client";

import { createContext, useContext } from "react";

// The section picked in the question list header; null shows all of them. Questions without a section have the name "".
export const SectionContext = createContext(null);

// Shows its content only while its section, or "All", is picked.
export default function SectionFilter({ section, children }) {
  const picked = useContext(SectionContext);
  return picked === null || picked === section ? children : null;
}
