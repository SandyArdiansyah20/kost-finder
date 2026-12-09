import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import logo2 from './img/logo2.png'

// ====== UBAH DI SINI ======
// Kosongkan nilainya ('') untuk menyembunyikan baris kontak yang tidak dipakai.
const CONTACT = {
  email: 'halo@kostfinder.example',
  whatsapp: '6281234567890', // format internasional tanpa + atau spasi
  location: 'Jakarta, Indonesia',
}

// Kosongkan href ('') jika akun sosial media belum tersedia.
const SOCIALS = [
  { name: 'Instagram', href: 'https://instagram.com/akunmu' },
  { name: 'Facebook', href: 'https://facebook.com/akunmu' },
  { name: 'Twitter', href: 'https://twitter.com/akunmu' },
  { name: 'LinkedIn', href: 'https://linkedin.com/in/akunmu' },
]
// ==========================

const link = 'text-sm text-white/80 transition hover:text-white hover:underline'

function SocialIcon({ name }) {
  switch (name) {
    case 'Instagram':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      )
    case 'Facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      )
    case 'Twitter':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
        </svg>
      )
    case 'LinkedIn':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      )
    default:
      return null
  }
}

function Column({ title, children }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-bold text-white">{title}</h2>
      <ul className="space-y-2">{children}</ul>
    </div>
  )
}

export default function Footer() {
  const { user, isOwner } = useAuth()
  const year = new Date().getFullYear()
  const activeSocials = SOCIALS.filter((s) => Boolean(s.href))

  return (
    <footer className="mt-16 bg-pine-dark text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:pr-6">
          <Link to="/" className="flex items-center" aria-label="KostFinder, ke beranda">
            <img src={logo2} alt="KostFinder" className="h-8 w-auto" />
          </Link>
          <p className="text-sm leading-relaxed text-white/80">
            Cari, bandingkan, dan booking kos dalam satu tempat. Harga jelas, foto lengkap, dan ulasan dari penghuni.
          </p>
        </div>

        <nav aria-label="Jelajahi">
          <Column title="Jelajahi">
            <li><Link to="/" className={link}>Cari kos</Link></li>
            <li><Link to="/tentang" className={link}>Tentang kami</Link></li>
            <li><Link to={isOwner ? '/owner/new' : '/register'} className={link}>Pasang kos kamu</Link></li>
          </Column>
        </nav>

        <nav aria-label="Akun">
          <Column title="Akun">
            {user ? (
              <>
                <li><Link to="/profile" className={link}>Profil</Link></li>
                <li><Link to="/favorites" className={link}>Favorit</Link></li>
                <li><Link to="/bookings" className={link}>Booking saya</Link></li>
                {isOwner && <li><Link to="/owner" className={link}>Kos saya</Link></li>}
                {isOwner && <li><Link to="/owner/bookings" className={link}>Booking masuk</Link></li>}
              </>
            ) : (
              <>
                <li><Link to="/login" className={link}>Masuk</Link></li>
                <li><Link to="/register" className={link}>Daftar</Link></li>
              </>
            )}
          </Column>
        </nav>

        <Column title="Hubungi kami">
          {CONTACT.email && <li><a href={`mailto:${CONTACT.email}`} className={link}>{CONTACT.email}</a></li>}
          {CONTACT.whatsapp && (
            <li><a href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noreferrer" className={link}>WhatsApp +{CONTACT.whatsapp}</a></li>
          )}
          {CONTACT.location && <li className="text-sm text-white/80">{CONTACT.location}</li>}

          {activeSocials.length > 0 && (
            <li className="pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {activeSocials.map((s) => (
                  <a
                    key={s.name}
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={s.name}
                    title={s.name}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/85 transition hover:bg-white/20 hover:text-white"
                  >
                    <SocialIcon name={s.name} />
                  </a>
                ))}
              </div>
            </li>
          )}
        </Column>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} KostFinder. Semua hak dilindungi.</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 self-start font-semibold text-white/90 hover:text-white sm:self-auto"
          >
            Kembali ke atas
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 15 7-7 7 7" /></svg>
          </button>
        </div>
      </div>
    </footer>
  )
}