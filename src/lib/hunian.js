import { endDate, todayLocal } from './booking.js'

export const INVOICE_STATUS = {
  unpaid:  { label: 'Belum dibayar',        cls: 'bg-amber-100 text-amber-800' },
  waiting: { label: 'Menunggu verifikasi',  cls: 'bg-sky-100 text-sky-800' },
  paid:    { label: 'Lunas',                cls: 'bg-emerald-100 text-emerald-800' },
}

export const MAINT_STATUS = {
  open:        { label: 'Dilaporkan', cls: 'bg-amber-100 text-amber-800' },
  in_progress: { label: 'Dikerjakan', cls: 'bg-sky-100 text-sky-800' },
  resolved:    { label: 'Selesai',    cls: 'bg-emerald-100 text-emerald-800' },
}

const DAY = 86400000
const parse = (s) => new Date(`${s}T00:00:00`)

// Posisi hari ini dalam masa sewa
export function stayInfo(start, months) {
  const s = parse(start)
  const e = endDate(start, months)
  const today = parse(todayLocal())
  const total = Math.round((e - s) / DAY)
  const elapsed = Math.min(Math.max(Math.round((today - s) / DAY), 0), total)
  return {
    state: today < s ? 'upcoming' : today >= e ? 'ended' : 'active',
    total,
    elapsed,
    pct: total ? Math.round((elapsed / total) * 100) : 0,
    daysLeft: Math.max(Math.round((e - today) / DAY), 0),
    daysToStart: Math.max(Math.round((s - today) / DAY), 0),
  }
}

export const isOverdue = (inv) => inv.status === 'unpaid' && inv.due_date < todayLocal()
