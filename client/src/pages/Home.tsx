
import { Link } from 'react-router-dom'
import '../styles/Home.css'

export default function Home() {
  return (
    <main className="home-page">
      <nav className="home-nav">
        <div className="home-brand">
          <img src="/logo.png" alt="AEGIS logo" />
          <span>AEGIS</span>
        </div>

        <Link to="/signin" className="home-login">
          Sign in
        </Link>
      </nav>

      <section className="home-hero">
        <p className="home-eyebrow">SMART PRESCRIPTION MANAGEMENT</p>

        <h1>
          From prescription
          <br />
          to spreadsheet.
        </h1>

        <p className="home-subtitle">
          AEGIS simplifies prescription data extraction by
          converting prescription images into organized,
          structured spreadsheet records.
        </p>

        <Link to="/signin" className="home-cta">
          Get started with AEGIS →
        </Link>

        <div className="home-features">
          <article>
            <h3>01 — Upload</h3>
            <p>Upload prescription images for processing.</p>
          </article>

          <article>
            <h3>02 — Extract</h3>
            <p>Extract relevant prescription information using AI.</p>
          </article>

          <article>
            <h3>03 — Organize</h3>
            <p>Review and organize extracted information into spreadsheets.</p>
          </article>
        </div>
      </section>

      <footer className="home-footer">
        <span>© {new Date().getFullYear()} AEGIS</span>
        <div>
          <a href="/privacy.html">Privacy Policy</a>
          <a href="/terms.html">Terms of Service</a>
        </div>
      </footer>
    </main>
  )
}
