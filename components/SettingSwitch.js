"use client";

import { useActionState, useEffect, useState } from "react";

// One on/off button on the admin Settings page. A toast confirms the change, or says that it was not saved.
export default function SettingSwitch({ action, name, value, label }) {
  const [state, run, pending] = useActionState(action, null);
  const [dismissedAt, setDismissedAt] = useState(0);
  const toast = state && state.at !== dismissedAt ? state : null;

  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setDismissedAt(state.at), 3500);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <>
      <form action={run}>
        <input type="hidden" name={name} value={value} />
        <button className="btn primary" type="submit" disabled={pending}>{pending ? "Saving…" : label}</button>
      </form>
      {toast && (
        <div className={`toast ${toast.ok ? "ok" : "bad"}`} role={toast.ok ? "status" : "alert"}>
          <span className="toast-icon">{toast.ok ? "✓" : "!"}</span>
          {toast.message}
        </div>
      )}
    </>
  );
}
