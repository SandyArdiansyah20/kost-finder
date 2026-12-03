import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../hooks/useAuth.jsx'

const AVATAR_OPTIONS = [
    'https://api.dicebear.com/9.x/notionists/svg?seed=Felix&backgroundColor=e2e8f0',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Aneka&backgroundColor=d1fae5',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Milo&backgroundColor=fef3c7',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Sora&backgroundColor=dbeafe',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Nala&backgroundColor=fce7f3',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Bima&backgroundColor=e0e7ff',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Kiki&backgroundColor=ffedd5',
    'https://api.dicebear.com/9.x/notionists/svg?seed=Raka&backgroundColor=f1f5f9',
]

export default function Profile() {
    const { user, profile, refreshProfile } = useAuth()
    const [fullName, setFullName] = useState('')
    const [phone, setPhone] = useState('')
    const [avatarUrl, setAvatarUrl] = useState('')
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        if (profile) {
            setFullName(profile.full_name ?? '')
            setPhone(profile.phone ?? '')
            setAvatarUrl(profile.avatar_url ?? '')
        }
    }, [profile])

    const handleSave = async (e) => {
        e.preventDefault()
        setBusy(true)
        setMsg('')
        setError('')

        const { error: err } = await supabase
            .from('profiles')
            .update({
                full_name: fullName,
                phone,
                avatar_url: avatarUrl || null,
            })
            .eq('id', user.id)

        if (err) {
            setError(err.message)
        } else {
            await refreshProfile()
            setMsg('Profil dan avatar berhasil diperbarui.')
        }
        setBusy(false)
    }

    return (
        <div className="mx-auto max-w-lg rounded-xl bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-extrabold text-slate-900">Profil Saya</h1>
            <p className="mt-1 text-sm text-slate-500">Pilih avatar dan perbarui informasi akun Anda.</p>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
                <div>
                    <label className="block text-sm font-semibold text-slate-700">Avatar Profil</label>
                    <div className="mt-2 flex items-center gap-4">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-pine bg-slate-100 text-pine">
                            {avatarUrl ? (
                                <img src={avatarUrl} alt="Avatar terpilih" className="h-full w-full object-cover" />
                            ) : (
                                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                                </svg>
                            )}
                        </div>
                        <div className="text-xs text-slate-500">
                            Pilih salah satu karakter avatar di bawah ini, lalu klik <strong>Simpan Perubahan</strong>.
                        </div>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-8">
                        {AVATAR_OPTIONS.map((url, idx) => {
                            const selected = avatarUrl === url
                            return (
                                <button
                                    key={url}
                                    type="button"
                                    onClick={() => setAvatarUrl(url)}
                                    className={`overflow-hidden rounded-full border-2 transition hover:scale-105 ${selected ? 'border-pine ring-2 ring-pine/30' : 'border-slate-200'
                                        }`}
                                    title={`Avatar ${idx + 1}`}
                                >
                                    <img src={url} alt={`Avatar ${idx + 1}`} className="h-12 w-full object-cover" />
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold text-slate-700">Email</label>
                    <input className="input mt-1 bg-slate-100 text-slate-500" value={user?.email ?? ''} disabled />
                </div>

                <div>
                    <label className="block text-sm font-semibold text-slate-700">Peran Akun</label>
                    <input
                        className="input mt-1 bg-slate-100 capitalize text-slate-500"
                        value={profile?.role === 'owner' ? 'Pemilik Kos' : profile?.role === 'admin' ? 'Admin' : 'Pencari Kos'}
                        disabled
                    />
                </div>

                <div>
                    <label className="block text-sm font-semibold text-slate-700">Nama Lengkap</label>
                    <input
                        className="input mt-1"
                        placeholder="Nama lengkap"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                    />
                </div>

                <div>
                    <label className="block text-sm font-semibold text-slate-700">Nomor WhatsApp</label>
                    <input
                        className="input mt-1"
                        placeholder="Contoh: 6281234567890"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />
                </div>

                {error && <p className="text-sm text-red-600">{error}</p>}
                {msg && <p className="text-sm font-medium text-emerald-700">{msg}</p>}

                <button className="btn w-full" disabled={busy}>
                    {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
            </form>
        </div>
    )
}