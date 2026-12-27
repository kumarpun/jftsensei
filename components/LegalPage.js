import Link from "next/link";
import { legalUpdated } from "@/lib/legal";

// Public page for legal text: sections are [heading, body] pairs, line breaks in the body are kept.
export default function LegalPage({ title, sections }) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto" }}>
      <div className="card">
        <h1>{title}</h1>
        <p className="muted">JFT Sensei · {legalUpdated}</p>
        {sections.map(([heading, body]) => (
          <section key={heading} style={{ marginTop: 20 }}>
            <h3 style={{ margin: "0 0 6px" }}>{heading}</h3>
            <p style={{ margin: 0, whiteSpace: "pre-line", lineHeight: 1.6 }}>{body}</p>
          </section>
        ))}
      </div>
      <p className="muted" style={{ textAlign: "center" }}>
        <Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of use</Link> · <Link href="/delete-account">Delete account</Link>
      </p>
    </div>
  );
}
