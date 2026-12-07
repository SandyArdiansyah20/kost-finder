import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, rupiah } from '../lib/supabaseClient'
import { useAuth } from '../hooks/useAuth.jsx'
import { endDate, fmtDate } from '../lib/booking.js'
import { INVOICE_STATUS, MAINT_STATUS, stayInfo, isOverdue } from '../lib/hunian.js'

const TABS = [['tagihan', 'Tagihan'], ['peraturan', 'Peraturan kos'], ['keluhan', 'Keluhan']]
const STATE_LABEL = { upcoming: 'Belum mulai', active: 'Sedang berjalan', ended: 'Masa sewa selesai' }

export default function Hunian() {
  const { user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [invoices, setInvoices] = useState([])
  const [requests, setRequests] = useState([])
  const [tab, setTab] = useState('tagihan')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reporting, setReporting] = useState(null)
  const [note, setNote] = useState('')
  const [form, setForm] = useState({ title: '', description: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('bookings')
      .select('*, listings(id, title, city, address, house_rules, listing_images(image_url, position), profiles:owner_id(full_name, phone))')
      .eq('tenant_id', user.id).eq('status', 'confirmed')
      .order('start_date', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message)
        const rows = data ?? []
        setBookings(rows)
        setActiveId(rows[0]?.id ?? null)
        setLoading(false)
      })
  }, [user.id])

  const loadDetail = async (id) => {
    const [inv, req] = await Promise.all([
      supabase.from('invoices').select('*').eq('booking_id', id).order('seq'),
      supabase.from('maintenance_requests').select('*').eq('booking_id', id).order('created_at', { ascending: false }),
    ])
    setInvoices(inv.data ?? [])
    setRequests(req.data ?? [])
    if (inv.error || req.error) setError((inv.error || req.error).message)
  }
  useEffect(() => { if (activeId) loadDetail(activeId) }, [activeId])

  const booking = bookings.find((b) => b.id === activeId)
  const totals = useMemo(() => {
    const sum = (f) => invoices.filter(f).reduce((s, i) => s + i.amount, 0)
    return { paid: sum((i) => i.status === 'paid'), left: sum((i) => i.status !== 'paid') }
  }, [invoices])

  const report = async (invoiceId) => {
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.rpc('report_invoice_payment', { p_invoice_id: invoiceId, p_note: note || null })
    setBusy(false)
    if (error) return setError(error.message)
    setReporting(null); setNote('')
    setNotice('Laporan pembayaran terkirim. Pemilik akan memverifikasinya.')
    loadDetail(activeId)
  }

  const sendRequest = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.rpc('create_maintenance_request', {
      p_booking_id: activeId, p_title: form.title, p_description: form.description || null,
    })
    setBusy(false)
    if (error) return setError(error.message)
    setForm({ title: '', description: '' })
    setNotice('Keluhan terkirim ke pemilik.')
    loadDetail(activeId)
  }

  if (loading) return <p className="text-slate-500">Memuat…</p>

  if (!booking) return (
    <div className="rounded-2xl bg-white px-6 py-14 text-center ring-1 ring-slate-200/80">
      <p className="font-bold">Belum ada hunian aktif</p>
      <p className="mt-1 text-sm text-slate-600">Hunian muncul di sini setelah pemilik menerima bookingmu.</p>
      <div className="mt-4 flex justify-center gap-2">
        <Link to="/bookings" className="btn-ghost">Lihat booking saya</Link>
        <Link to="/" className="btn">Cari kos</Link>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  )

  const l = booking.listings
  const info = stayInfo(booking.start_date, booking.months)
  const cover = [...(l?.listing_images ?? [])].sort((a, b) => a.position - b.position)[0]?.image_url
  const phone = l?.profiles?.phone?.replace(/\D/g, '')
  const openCount = requests.filter((r) => r.status !== 'resolved').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Hunian saya</h1>
        {bookings.length > 1 && (
          <select className="input w-auto" value={activeId} onChange={(e) => setActiveId(e.target.value)} aria-label="Pilih hunian">
            {bookings.map((b) => <option key={b.id} value={b.id}>{b.listings?.title} ({fmtDate(b.start_date)})</option>)}
          </select>
        )}
      </div>

      <section className="flex flex-wrap gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
        {cover
          ? <img src={cover} alt="" className="h-28 w-36 rounded-xl object-cover" />
          : <div className="grid h-28 w-36 place-items-center rounded-xl bg-slate-200 text-xs text-slate-500">Tanpa foto</div>}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/kos/${l?.id}`} className="text-lg font-bold hover:underline">{l?.title}</Link>
            <span className="rounded bg-pine-soft px-2 py-0.5 text-xs font-semibold text-pine">{STATE_LABEL[info.state]}</span>
          </div>
          <p className="text-sm text-slate-600">{[l?.address, l?.city].filter(Boolean).join(', ')}</p>
          <p className="text-sm">{fmtDate(booking.start_date)} – {fmtDate(endDate(booking.start_date, booking.months))} ({booking.months} bulan)</p>
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={info.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progres masa sewa">
              <div className="h-full rounded-full bg-pine" style={{ width: `${info.pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {info.state === 'upcoming' && `Mulai ${info.daysToStart} hari lagi`}
              {info.state === 'active' && `Sisa ${info.daysLeft} hari dari ${info.total} hari`}
              {info.state === 'ended' && 'Masa sewa sudah berakhir'}
            </p>
          </div>
        </div>
        {phone && (
          <a className="btn-ghost self-start" target="_blank" rel="noreferrer"
            href={`https://wa.me/${phone}?text=${encodeURIComponent(`Halo ${l.profiles.full_name}, saya penghuni ${l.title}.`)}`}>
            WhatsApp pemilik
          </a>
        )}
      </section>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Bagian hunian">
        {TABS.map(([v, t]) => (
          <button key={v} type="button" className="chip" aria-pressed={tab === v} onClick={() => setTab(v)}>
            {t}{v === 'keluhan' && openCount > 0 ? ` (${openCount})` : ''}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded-xl bg-pine-soft p-3 text-sm text-pine">{notice}</p>}

      {tab === 'tagihan' && (
        <section className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80"><p className="text-sm text-slate-600">Sudah dibayar</p><p className="text-xl font-extrabold text-emerald-700">{rupiah(totals.paid)}</p></div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80"><p className="text-sm text-slate-600">Belum lunas</p><p className="text-xl font-extrabold text-pine">{rupiah(totals.left)}</p></div>
          </div>
          <p className="text-sm text-slate-600">Bayar langsung ke pemilik (transfer atau tunai), lalu tekan “Saya sudah bayar” agar pemilik memverifikasi.</p>
          {invoices.length === 0 && <p className="text-sm text-slate-500">Tagihan belum tersedia.</p>}
          {invoices.map((inv) => {
            const s = INVOICE_STATUS[inv.status]
            return (
              <div key={inv.id} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{inv.label}</p>
                    <p className="text-sm text-slate-600">Jatuh tempo {fmtDate(inv.due_date)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {isOverdue(inv) && <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Terlambat</span>}
                    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
                    <p className="font-extrabold text-pine">{rupiah(inv.amount)}</p>
                  </div>
                </div>
                {inv.tenant_note && <p className="rounded bg-mist p-2 text-sm">Catatanmu: {inv.tenant_note}</p>}
                {inv.status === 'unpaid' && reporting !== inv.id && (
                  <button className="btn-ghost" onClick={() => { setReporting(inv.id); setNote('') }}>Saya sudah bayar</button>
                )}
                {reporting === inv.id && (
                  <div className="space-y-2">
                    <input className="input" placeholder="Catatan, mis. transfer BCA tanggal 3 (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
                    <div className="flex gap-2">
                      <button className="btn" disabled={busy} onClick={() => report(inv.id)}>Kirim laporan</button>
                      <button className="btn-ghost" onClick={() => setReporting(null)}>Batal</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {tab === 'peraturan' && (
        <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
          {l?.house_rules
            ? <p className="whitespace-pre-line leading-relaxed">{l.house_rules}</p>
            : <p className="text-sm text-slate-500">Pemilik belum menambahkan peraturan kos.</p>}
        </section>
      )}

      {tab === 'keluhan' && (
        <section className="space-y-4">
          <form onSubmit={sendRequest} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
            <h2 className="font-bold">Laporkan masalah</h2>
            <input className="input" required minLength={3} maxLength={120} placeholder="Judul, mis. AC tidak dingin" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <textarea className="input" rows="3" maxLength={1000} placeholder="Ceritakan masalahnya (opsional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <button className="btn" disabled={busy}>Kirim keluhan</button>
          </form>
          {requests.length === 0 && <p className="text-sm text-slate-500">Belum ada keluhan.</p>}
          {requests.map((r) => (
            <div key={r.id} className="space-y-1 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold">{r.title}</p>
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${MAINT_STATUS[r.status].cls}`}>{MAINT_STATUS[r.status].label}</span>
              </div>
              {r.description && <p className="text-sm text-slate-700">{r.description}</p>}
              {r.owner_note && <p className="rounded bg-mist p-2 text-sm">Tanggapan pemilik: {r.owner_note}</p>}
              <p className="text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
