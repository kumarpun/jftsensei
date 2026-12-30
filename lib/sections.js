// The four JFT-Basic (Japan Foundation Test for Basic Japanese) sections.
export const JFT_SECTIONS = [
  { value: "Script and Vocabulary", label: "文字と語彙 (Script and Vocabulary)" },
  { value: "Conversation and Expression", label: "会話と表現 (Conversation and Expression)" },
  { value: "Listening Comprehension", label: "聴解 (Listening Comprehension)" },
  { value: "Reading Comprehension", label: "読解 (Reading Comprehension)" },
];

// Puts questions of the same section next to each other. Sections keep the order in which they first appear, questions their order within one.
export function groupBySection(questions) {
  const groups = new Map();
  for (const q of questions) {
    const name = q.section || "";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(q);
  }
  return [...groups.values()].flat();
}
