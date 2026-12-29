// Links to the exam, form and PDF pages carry the page they were opened from, so their back arrow returns there.
export const withFrom = (path, from) => `${path}?from=${encodeURIComponent(from)}`;

// Only customer pages are accepted: `from` comes from the address bar.
export const backTo = (from) => (typeof from === "string" && /^\/customer(?=[/?]|$)/.test(from) ? from : "/customer");
