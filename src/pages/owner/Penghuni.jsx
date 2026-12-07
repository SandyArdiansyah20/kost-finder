import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, rupiah } from '../../lib/supabaseClient'
import { useAuth } from '../../hooks/useAuth.jsx'
import { endDate, fmtDate } from '../../lib/booking.js'
import { INVOICE_STATUS, MAINT_STATUS, isOverdue } from '../../lib/hunian.js'

export default function Penghuni() {
  const { user } = useAuth()
  const [tab, setTab] = useState('tagihan')
  const [bookings, setBookings] = useState([])
  const [invoices, setInvoices] = useState([])
  const [requests, setRequests] = useState([])
  const [listings, setListings] = useState([])
  const [rules, setRules] = useState({})
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    const [b, l] = await Promise.all([
      supabase.from('bookings')
        .select('*, listings!inner(id, title, owner_id), profiles:tenant_id(full_name, phone)')
        .eq('listings.owner_id', user.id).eq('status', 'confirmed').order('start_date', { ascending: false }),
      supabase.from('listings').select('id, title, house_rules').eq('owner_id', user.id).order('created_at', { ascending: false }),
    ])
    if (b.error || l.error) setError((b.error || l.error).message)
    const bs = b.data ?? []
    let inv = [], req = []
    if (bs.length) {
      const ids = bs.map((x) => x.id)
      const [i, r] = await Promise.all([
        supabase.from('invoices').select('*').in('booking_id', ids).order('seq'),
        supabase.from('maintenance_requests').select('*').in('booking_id', ids).order('created_at', { ascending: false }),
      ])
      inv = i.data ?? []; req = r.data ?? []
    }
    setBookings(bs); setInvoices(inv); setRequests(req)
    setListings(l.data ?? [])
    setRules((prev) => ({ ...Object.fromEntries((l.data ?? []).map((x) => [x.id, x.house_rules ?? ''])), ...prev }))
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const run = async (promise, okMessage) => {
    setError(''); setNotice('')
    const { error } = await promise
    if (error) return setError(error.message)
    if (okMessage) setNotice(okMessage)
    load()
  }

  const setInvoice = (id, status) => run(supabase.rpc('set_invoice_status', { p_invoice_id: id, p_status: status }))
  const saveRequest = (r) => {
    const d = drafts[r.id] ?? {}
    return run(supabase.rpc('update_maintenance_request', {
      p_request_id: r.id, p_status: d.status ?? r.status, p_note: (d.note ?? r.owner_note ?? '') || null,
    }), 'Keluhan diperbarui.')
  }
  const saveRules = (id) => run(supabase.from('listings').update({ house_rules: rules[id] || null }).eq('id', id), 'Peraturan kos disimpan.')

  const byId = Object.fromEntries(bookings.map((b) => [b.id, b]))
  const waiting = invoices.filter((i) => i.status === 'waiting').length
  const openReq = requests.filter((r) => r.status !== 'resolved').length
  const TABS = [['tagihan', `Tagihan${waiting ? ` (${waiting})` : ''}`], ['keluhan', `Keluhan${openReq ? ` (${openReq})` : ''}`], ['peraturan', 'Peraturan kos']]

  if (loading) return <p className="text-slate-500">Memuat…</p>
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Kelola penghuni</h1>
        <Link to="/owner" className="btn-ghost">Kembali</Link>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Bagian">
        {TABS.map(([v, t]) => <button key={v} type="button" className="chip" aria-pressed={tab === v} onClick={() => setTab(v)}>{t}</button>)}
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded-xl bg-pine-soft p-3 text-sm text-pine">{notice}</p>}

      {tab === 'tagihan' && (
        <section className="space-y-4">
          {bookings.length === 0 && <p className="py-8 text-center text-slate-500">Belum ada penghuni. Penghuni muncul setelah kamu menerima booking.</p>}
          {bookings.map((b) => {
            const list = invoices.filter((i) => i.booking_id === b.id)
            return (
              <div key={b.id} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
                <div>
                  <p className="font-bold">{b.profiles?.full_name ?? 'Penyewa'} <span className="font-normal text-slate-500">di</span> {b.listings.title}</p>
                  <p className="text-sm text-slate-600">{fmtDate(b.start_date)} – {fmtDate(endDate(b.start_date, b.months))} ({b.months} bulan)</p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {list.map((inv) => {
                    const s = INVOICE_STATUS[inv.status]
                    return (
                      <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div>
                          <p className="text-sm font-semibold">{inv.label} <span className="font-normal text-slate-500">· {fmtDate(inv.due_date)}</span></p>
                          {inv.tenant_note && <p className="text-xs text-slate-600">Catatan penyewa: {inv.tenant_note}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {isOverdue(inv) && <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Terlambat</span>}
                          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
                          <span className="text-sm font-bold text-pine">{rupiah(inv.amount)}</span>
                          {inv.status === 'waiting' && (<>
                            <button className="btn" onClick={() => setInvoice(inv.id, 'paid')}>Terima</button>
                            <button className="btn-ghost text-red-600" onClick={() => setInvoice(inv.id, 'unpaid')}>Tolak</button>
                          </>)}
                          {inv.status === 'unpaid' && <button className="btn-ghost" onClick={() => setInvoice(inv.id, 'paid')}>Tandai lunas</button>}
                          {inv.status === 'paid' && <button className="btn-ghost" onClick={() => setInvoice(inv.id, 'unpaid')}>Batalkan lunas</button>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </section>
      )}

      {tab === 'keluhan' && (
        <section className="space-y-3">
          {requests.length === 0 && <p className="py-8 text-center text-slate-500">Belum ada keluhan dari penghuni.</p>}
          {requests.map((r) => {
            const b = byId[r.booking_id]
            const d = drafts[r.id] ?? {}
            return (
              <div key={r.id} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold">{r.title}</p>
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${MAINT_STATUS[r.status].cls}`}>{MAINT_STATUS[r.status].label}</span>
                </div>
                <p className="text-sm text-slate-600">{b?.profiles?.full_name} di {b?.listings?.title}</p>
                {r.description && <p className="text-sm">{r.description}</p>}
                <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
                  <select className="input" value={d.status ?? r.status} aria-label="Status keluhan"
                    onChange={(e) => setDrafts({ ...drafts, [r.id]: { ...d, status: e.target.value } })}>
                    {Object.entries(MAINT_STATUS).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}
                  </select>
                  <input className="input" placeholder="Tanggapan untuk penghuni (opsional)" aria-label="Tanggapan" value={d.note ?? r.owner_note ?? ''}
                    onChange={(e) => setDrafts({ ...drafts, [r.id]: { ...d, note: e.target.value } })} />
                  <button className="btn" onClick={() => saveRequest(r)}>Simpan</button>
                </div>
              </div>
            )
          })}
        </section>
      )}

      {tab === 'peraturan' && (
        <section className="space-y-4">
          <p className="text-sm text-slate-600">Peraturan ini tampil di halaman “Hunian saya” milik penghuni.</p>
          {listings.length === 0 && <p className="py-8 text-center text-slate-500">Belum ada kos.</p>}
          {listings.map((l) => (
            <div key={l.id} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <label htmlFor={`rules-${l.id}`} className="font-bold">{l.title}</label>
              <textarea id={`rules-${l.id}`} className="input" rows="5" maxLength={2000}
                placeholder={'Contoh:\n- Jam malam pukul 23.00\n- Tamu tidak boleh menginap\n- Dilarang merokok di dalam kamar'}
                value={rules[l.id] ?? ''} onChange={(e) => setRules({ ...rules, [l.id]: e.target.value })} />
              <button className="btn" onClick={() => saveRules(l.id)}>Simpan peraturan</button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
