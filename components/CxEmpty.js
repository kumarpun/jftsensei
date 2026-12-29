// Empty page message with a round icon, as in the mobile app.
export default function CxEmpty({ icon, title, text, children }) {
  return (
    <div className="card empty cx-empty">
      <span className="cx-empty-ico">{icon}</span>
      <b>{title}</b>
      <span className="muted">{text}</span>
      {children}
    </div>
  );
}
