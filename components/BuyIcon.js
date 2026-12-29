import { MD } from "@/components/MdIcon";

// Line icons for the customer package cards, sets pages and popups (same set as the mobile app).
const PATHS = {
  book: <><path d="M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2z" /><path d="M12 6.5v13" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></>,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4M9.5 2.5h5" /></>,
  cart: <><circle cx="9" cy="20" r="1.4" /><circle cx="17.5" cy="20" r="1.4" /><path d="M2.5 3.5h3l2.6 11.5h10L21 7H6.4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  chat: <path d="M4 4.5h16v12H9l-5 4z" />,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  unlock: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7a4 4 0 0 1 7.8-1.2" /></>,
  folder: <g fill="currentColor" stroke="none">{MD.folderRound.map((d) => <path key={d} d={d} />)}</g>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  back: <path d="M20 12H4M11 5l-7 7 7 7" />,
  reload: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.4M20 4v5.4h-5.4" />,
  zoomIn: <><circle cx="10.5" cy="10.5" r="7" /><path d="m20.5 20.5-5-5M10.5 7.5v6M7.5 10.5h6" /></>,
  zoomOut: <><circle cx="10.5" cy="10.5" r="7" /><path d="m20.5 20.5-5-5M7.5 10.5h6" /></>,
  cloudOff: <path d="M3 3l18 18M8 7.2A6 6 0 0 1 17.6 10 4.3 4.3 0 0 1 21 16.6M17.5 18.5H7A4.5 4.5 0 0 1 5.6 9.7" />,
  open: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  doc: <><path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z" /><path d="M14 3v4.5h4.5M9 13h6M9 16.5h6" /></>,
  clipboard: <><rect x="5" y="4.5" width="14" height="16.5" rx="2" /><path d="M9 3h6v3.5H9zM9 11.5h6M9 15.5h4" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  hourglass: <path d="M6 3h12M6 21h12M7.5 3v3.5L12 12l4.5-5.5V3M7.5 21v-3.5L12 12l4.5 5.5V21" />,
  library: <><path d="M12 21c-2.5-2-5.5-3-9-3V8c3.5 0 6.5 1 9 3 2.5-2 5.5-3 9-3v10c-3.5 0-6.5 1-9 3z" /><circle cx="12" cy="5" r="2.5" /></>,
};

export default function BuyIcon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
  );
}
