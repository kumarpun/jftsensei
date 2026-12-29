// Bikram Sambat (Nepali) date for the opening-date notice. Same table as the mobile app: BS 2083 and 2084 only.
const MONTHS = ["बैशाख", "जेठ", "असार", "श्रावण", "भदौ", "असोज", "कार्तिक", "मंसिर", "पौष", "माघ", "फागुन", "चैत"];
const LENGTHS = [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 29, 31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30];
const ANCHOR = Date.UTC(2026, 10, 17); // 17 Nov 2026 = 1 Mangsir 2083
const ANCHOR_DAY = LENGTHS.slice(0, 7).reduce((a, b) => a + b, 0);

// "2026-11-17" → "मंसिर ०१"; "" outside the table.
export function nepaliDate(date) {
  const [y, m, d] = date.split("-").map(Number);
  let day = ANCHOR_DAY + Math.round((Date.UTC(y, m - 1, d) - ANCHOR) / 86400000);
  if (day < 0) return "";
  for (let i = 0; i < LENGTHS.length; i++) {
    if (day < LENGTHS[i]) return `${MONTHS[i % 12]} ${String(day + 1).padStart(2, "0").replace(/\d/g, (n) => "०१२३४५६७८९"[n])}`;
    day -= LENGTHS[i];
  }
  return "";
}
