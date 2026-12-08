import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { supabase } from '../lib/supabaseClient'
import logo from './img/logo.png'



export default function Navbar() {
  const { user, profile, isOwner, signOut } = useAuth()
  const [openProfile, setOpenProfile] = useState(false)
  const [openMobile, setOpenMobile] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const profileRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setOpenMobile(false)
    setOpenProfile(false)
  }, [location.pathname])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setOpenProfile(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Hitung jumlah pesan belum dibaca & update otomatis secara realtime
  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0)
      return
    }

    const fetchUnread = async () => {
      const { count } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .neq('sender_id', user.id)
        .eq('is_read', false)

      setUnreadCount(count ?? 0)
    }

    fetchUnread()

    const channel = supabase
      .channel(`navbar-unread-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          fetchUnread()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id, location.pathname])

  const handleLogout = async () => {
    setOpenProfile(false)
    setOpenMobile(false)
    await signOut()
    navigate('/login')
  }

  const avatarContent = profile?.avatar_url ? (
    <img
      src={profile.avatar_url}
      alt={profile.full_name || 'Avatar profil'}
      className="h-full w-full object-cover"
    />
  ) : (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
    </svg>
  )

  const badge = unreadCount > 0 && (
    <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-pine px-1.5 text-[11px] font-bold text-white">
      {unreadCount > 99 ? '99+' : unreadCount}
    </span>
  )

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex shrink-0 items-center" aria-label="KostFinder, ke beranda">
            <img src={logo} alt="KostFinder" className="h-10 w-auto" />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-800 md:flex">
            <Link to="/tentang" className="transition hover:text-pine">
              Tentang Kami
            </Link>

            {user && !isOwner && (
              <>
                <Link to="/bookings" className="transition hover:text-pine">
                  Booking
                </Link>
                <Link to="/hunian" className="transition hover:text-pine">
                  Hunian Saya
                </Link>
                <Link to="/favorites" className="transition hover:text-pine">
                  Favorit
                </Link>
                <Link to="/pesan" className="flex items-center transition hover:text-pine">
                  Chat{badge}
                </Link>
              </>
            )}

            {user && isOwner && (
              <>
                <Link to="/owner" className="transition hover:text-pine">
                  Kost Saya
                </Link>
                <Link to="/owner/penghuni" className="transition hover:text-pine">
                  Penghuni
                </Link>
                <Link to="/owner/inquiries" className="flex items-center transition hover:text-pine">
                  Chat{badge}
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 text-sm">
          {user ? (
            <>
              <Link
                to="/profile"
                aria-label="Profil saya"
                className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-pine bg-slate-50 text-pine transition hover:bg-pine/5 md:hidden"
              >
                {avatarContent}
              </Link>

              <div className="relative hidden md:block" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setOpenProfile((prev) => !prev)}
                  aria-label="Menu profil"
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-pine bg-slate-50 text-pine transition hover:bg-pine/5"
                >
                  {avatarContent}
                </button>

                {openProfile && (
                  <div className="absolute right-0 mt-2 w-44 rounded-xl border border-slate-100 bg-white py-2 shadow-lg">
                    {profile?.full_name && (
                      <div className="truncate border-b border-slate-100 px-4 py-1.5 text-xs font-semibold text-slate-500">
                        {profile.full_name}
                      </div>
                    )}
                    <Link
                      to="/profile"
                      onClick={() => setOpenProfile(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Profil
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link to="/login" className="btn-ghost">Masuk</Link>
              <Link to="/register" className="btn">Daftar</Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpenMobile((prev) => !prev)}
            aria-label="Buka menu navigasi"
            aria-expanded={openMobile}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 md:hidden"
          >
            {openMobile ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {openMobile && (
        <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col space-y-1 text-sm font-medium text-slate-800">
            <Link to="/tentang" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
              Tentang Kami
            </Link>

            {user && !isOwner && (
              <>
                <Link to="/bookings" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Booking
                </Link>
                <Link to="/hunian" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Hunian Saya
                </Link>
                <Link to="/favorites" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Favorit
                </Link>
                <Link to="/pesan" className="flex items-center rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Chat{badge}
                </Link>
              </>
            )}

            {user && isOwner && (
              <>
                <Link to="/owner" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Kost Saya
                </Link>
                <Link to="/owner/penghuni" className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Penghuni
                </Link>
                <Link to="/owner/inquiries" className="flex items-center rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-pine">
                  Chat{badge}
                </Link>
              </>
            )}

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50"
              >
                Keluar
              </button>
            )}

            {!user && (
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                <Link to="/login" className="btn-ghost text-center">Masuk</Link>
                <Link to="/register" className="btn text-center">Daftar</Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}