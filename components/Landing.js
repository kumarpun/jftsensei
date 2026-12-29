import Link from "next/link";
import BuyIcon from "@/components/BuyIcon";
import MdIcon from "@/components/MdIcon";
import { WHATSAPP_NUMBER } from "@/lib/customer";

// Public home page for signed-out visitors. Static on purpose: it never reads the database.

const FEATURES = [
  { icon: <BuyIcon name="layers" size={22} />, title: "Free sets to start", body: "Create an account and open the free sets straight away." },
  { icon: <BuyIcon name="chat" size={22} />, title: "Conversation practice", body: "Read a short everyday exchange and choose the best reply." },
  { icon: <BuyIcon name="book" size={22} />, title: "Kanji sets", body: "Review kanji a little at a time with short practice sets." },
  { icon: <BuyIcon name="timer" size={22} />, title: "Timed mock tests", body: "Work against the clock, get your score at once and look back at your answers in My results." },
  { icon: <BuyIcon name="doc" size={22} />, title: "PDFs open on the page", body: "Read learning material inside the site, with zoom. Nothing to download first." },
  { icon: <MdIcon name="calendar" size={22} />, title: "Form opening countdown", body: "See how long is left until the next exam form opens, so you can get ready in time." },
];

const JOBS = ["Care work (kaigo)", "Farming", "Hotels", "Building cleaning", "Warehouse work", "Driving"];

const SECTIONS = [
  { ja: "文字と語彙", en: "Script and Vocabulary", body: "Reading kana and kanji, and knowing everyday words." },
  { ja: "会話と表現", en: "Conversation and Expression", body: "Choosing the right phrase for the situation." },
  { ja: "聴解", en: "Listening Comprehension", body: "Following short talks and announcements." },
  { ja: "読解", en: "Reading Comprehension", body: "Understanding notices, messages and short texts." },
];

const STEPS = [
  { title: "Create your account", body: "Sign up with your email or continue with Google." },
  { title: "Start with free sets", body: "Open a set, answer the questions and see how you do." },
  { title: "Ask for more sets", body: "Request a package and our team will help you by email." },
  { title: "Practise from My packages", body: "Once we approve your request, your sets unlock there." },
];

const FAQ = [
  ["What can I open right away?", "The free sets, as soon as you create an account. Other sets come in packages, which our team approves first."],
  ["How do I get more sets?", "Request a package after you log in. WhatsApp opens with your request, and our team helps you from there. The package appears in My packages after we approve it."],
  ["Can I use it on my phone?", "Yes. The site works in the browser on a phone or a computer. An account can be signed in on one device at a time."],
  ["Are the materials in Nepali?", "Many of them include Nepali explanations, including interview questions with sample answers in Japanese and Nepali."],
  ["Are these official exam questions?", "No. They are our own practice questions. JFT Sensei is an independent study site and cannot guarantee an exam result."],
];

// Decorative phone showing what the free sets page and a question look like.
function PhoneMock() {
  const sets = [["mic", "Interview Questions", "PDF sets"], ["folder", "Kanji Free Set", "Practice sets"], ["folder", "JFT Conversation Set", "Practice sets"]];
  return (
    <div className="lp-stage" aria-hidden="true">
      <div className="lp-phone">
        <div className="lp-phone-head"><b>Free sets</b><span>Start practising today</span></div>
        <div className="lp-phone-body">
          {sets.map(([icon, name, sub]) => (
            <div className="lp-set" key={name}>
              <i><BuyIcon name={icon} size={18} /></i>
              <span><b>{name}</b><small>{sub}</small></span>
              <BuyIcon name="chevron" size={16} />
            </div>
          ))}
        </div>
      </div>
      <div className="lp-question">
        <div className="lp-question-top"><span>Conversation</span><span><BuyIcon name="timer" size={14} /> 00:34</span></div>
        <p lang="ja">A：すみません、駅はどこですか。<br />B：＿＿＿＿＿＿。</p>
        <div className="lp-opt lp-on" lang="ja"><i />まっすぐ行ってください。</div>
        <div className="lp-opt" lang="ja"><i />駅で食べました。</div>
        <div className="lp-opt" lang="ja"><i />電車は青いです。</div>
      </div>
    </div>
  );
}

export default function Landing() {
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}`;
  return (
    <div className="lp">
      <section className="lp-hero">
        <div className="lp-in lp-hero-in">
          <div>
            <h1>Get ready for <span className="lp-keep">JFT-Basic</span> and Premium mock test</h1>
            <p>Practice sets, kanji and interview PDFs for learners from Nepal, with Nepali explanations in many of the materials.</p>
            <div className="lp-cta">
              <Link href="/signup" className="lp-btn lp-btn-light">Start with free sets</Link>
              <Link href="/login" className="lp-btn lp-btn-line">Login</Link>
            </div>
            <ul className="lp-ticks">
              {["Free to join", "Phone and computer", "Japanese and Nepali"].map((t) => <li key={t}><MdIcon name="check" size={16} />{t}</li>)}
            </ul>
          </div>
          <PhoneMock />
        </div>
      </section>

      <section className="lp-sec" id="features">
        <div className="lp-in">
          <h2>Everything for your practice in one place</h2>
          <div className="lp-grid lp-grid-3">
            {FEATURES.map((f) => (
              <div className="lp-card" key={f.title}>
                <span className="lp-ico">{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec lp-tint" id="interview">
        <div className="lp-in lp-split">
          <div>
            <h2>Know what to say in the interview</h2>
            <p className="lp-lead">Interview question PDFs come with sample answers in Japanese and the meaning in Nepali, so you understand every line you practise.</p>
            <ul className="lp-chips">{JOBS.map((j) => <li key={j}>{j}</li>)}</ul>
          </div>
          <div className="lp-doc" aria-hidden="true">
            <div className="lp-doc-top"><BuyIcon name="mic" size={18} /> Interview question</div>
            <div className="lp-doc-row"><small>Question</small><b lang="ja">どうして日本で働きたいですか。</b><span lang="ne">तपाईं किन जापानमा काम गर्न चाहनुहुन्छ?</span></div>
            <div className="lp-doc-row"><small>Sample answer</small><b lang="ja">日本の介護の技術を学びたいからです。</b><span lang="ne">किनभने म जापानको हेरचाह गर्ने सीप सिक्न चाहन्छु।</span></div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="exam">
        <div className="lp-in">
          <h2>What JFT-Basic covers</h2>
          <p className="lp-lead">The exam has four sections. Knowing them helps you plan what to study.</p>
          <div className="lp-grid lp-grid-4">
            {SECTIONS.map((s) => (
              <div className="lp-exam" key={s.en}>
                <b lang="ja">{s.ja}</b>
                <h3>{s.en}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec lp-tint" id="how">
        <div className="lp-in">
          <h2>How it works</h2>
          <ol className="lp-grid lp-grid-4 lp-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}><span>{i + 1}</span><h3>{s.title}</h3><p>{s.body}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec" id="faq">
        <div className="lp-in lp-faq">
          <h2>Questions people ask</h2>
          <div>
            {FAQ.map(([q, a]) => (
              <details key={q}><summary>{q}<BuyIcon name="down" size={18} /></summary><p>{a}</p></details>
            ))}
          </div>
        </div>
      </section>

      <div className="lp-in">
        <section className="lp-end">
          <h2>Try a free set today</h2>
          <p>Create an account and start practising in a few minutes.</p>
          <div className="lp-cta">
            <Link href="/signup" className="lp-btn lp-btn-light">Create free account</Link>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-line">Ask on WhatsApp</a>
          </div>
        </section>
      </div>

      <footer className="lp-foot">
        <div className="lp-in">
          <div className="lp-foot-cols">
            <div className="lp-foot-brand">
              <Link href="/">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.jpg" alt="" />
                JFTSENSEI
              </Link>
              <p>JFT-Basic practice sets, kanji and interview PDFs for learners from Nepal.</p>
            </div>
            <nav aria-label="Explore">
              <h3>Explore</h3>
              <a href="#features">Features</a>
              <a href="#interview">Interview</a>
              <a href="#how">How it works</a>
              <a href="#faq">FAQ</a>
            </nav>
            <nav aria-label="Account">
              <h3>Account</h3>
              <Link href="/signup">Sign up</Link>
              <Link href="/login">Login</Link>
              <Link href="/forgot-password">Forgot password</Link>
              <Link href="/delete-account">Delete account</Link>
            </nav>
            <nav aria-label="Help and legal">
              <h3>Help and legal</h3>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp <span className="lp-keep">+977 9714393399</span></a>
              <Link href="/privacy">Privacy policy</Link>
              <Link href="/terms">Terms of use</Link>
            </nav>
          </div>
          <div className="lp-foot-end">
            <p>JFT Sensei is an independent study site. It is not affiliated with or endorsed by the Japan Foundation or any government body. Always check exam dates and rules at <a href="https://www.jpf.go.jp/jft-basic/e/" target="_blank" rel="noopener noreferrer">jpf.go.jp/jft-basic</a>.</p>
            <p>© {new Date().getFullYear()} JFT Sensei</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
