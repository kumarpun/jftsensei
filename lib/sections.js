// The four JFT-Basic (Japan Foundation Test for Basic Japanese) sections.
export const JFT_SECTIONS = [
  { value: "Script and Vocabulary", label: "文字と語彙 (Script and Vocabulary)" },
  { value: "Conversation and Expression", label: "会話と表現 (Conversation and Expression)" },
  { value: "Listening Comprehension", label: "聴解 (Listening Comprehension)" },
  { value: "Reading Comprehension", label: "読解 (Reading Comprehension)" },
];

// tests.section_order holds the admin's order of the sections as a JSON array of names ("" is no section); null means never ordered.
const parseOrder = (json) => {
  try {
    const names = JSON.parse(json);
    return Array.isArray(names) ? names : [];
  } catch {
    return [];
  }
};

// Puts questions of the same section next to each other: first the sections in sectionOrder (a set's section_order), then the others in the order
// in which they first appear. Questions keep their order within a section.
// Questions of one passage (same passage_id) follow the first of them.
export function groupBySection(questions, sectionOrder) {
  const together = (rows, keyOf) => {
    const groups = new Map();
    for (const q of rows) {
      const key = keyOf(q);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(q);
    }
    return [...groups.values()].flat();
  };
  const order = parseOrder(sectionOrder);
  const place = (q) => { const i = order.indexOf(q.section || ""); return i < 0 ? order.length : i; };
  const sorted = [...questions].sort((a, b) => place(a) - place(b)); // stable
  return together(together(sorted, (q) => q.section || ""), (q) => (q.passage_id ? `p${q.passage_id}` : q));
}

// Letter of the n-th (from 0) question within one number: a, b, c…
export const subLetter = (n) => String.fromCharCode(97 + n);

// Splits ordered questions into numbered items: the questions of one passage form one item, any other question its own.
export function toItems(questions) {
  const items = [];
  for (const q of questions) {
    const last = items[items.length - 1];
    if (q.passage_id && last?.[0].passage_id === q.passage_id) last.push(q);
    else items.push([q]);
  }
  return items;
}
