// What is open on the admin pages, kept in this browser tab so a reload brings it back.
// Storage can be blocked or full; then it is just not remembered.
export function loadView(key) {
  try {
    return JSON.parse(sessionStorage.getItem(`view:${key}`));
  } catch {
    return null;
  }
}

export function saveView(key, value) {
  try {
    sessionStorage.setItem(`view:${key}`, JSON.stringify(value));
  } catch {}
}
