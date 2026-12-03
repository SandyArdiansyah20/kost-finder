import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

// ====== UBAH DI SINI ======
// Kosongkan nilainya ('') untuk menyembunyikan baris kontak yang tidak dipakai.
const CONTACT = {
  email: 'halo@kostfinder.example',
  whatsapp: '6281234567890', // format internasional tanpa + atau spasi
  location: 'Jakarta, Indonesia',
}
// Contoh: [{ label: 'Instagram', href: 'https://instagram.com/akunmu' }]
const SOCIALS = []
// ==========================

const link = 'text-sm text-white/80 transition hover:text-white hover:underline'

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

  return (
    <footer className="mt-16 bg-pine-dark text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:pr-6">
          <Link to="/" className="flex items-center" aria-label="KostFinder, ke beranda">
          <img src="src/components/img/logo.png" alt="KostFinder" className="h-8 w-auto" />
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
          {SOCIALS.map((s) => (
            <li key={s.label}><a href={s.href} target="_blank" rel="noreferrer" className={link}>{s.label}</a></li>
          ))}
        </Column>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} KostFinder. Semua hak dilindungi.</p>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 self-start font-semibold text-white/90 hover:text-white sm:self-auto">
            Kembali ke atas
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 15 7-7 7 7" /></svg>
          </button>
        </div>
      </div>
    </footer>
  )
}
