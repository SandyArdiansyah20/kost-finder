import { useState } from 'react'
import CityMapModal from './CityMapModal.jsx'

export default function FilterBar({ filters, onChange, onSubmit }) {
  const [mapOpen, setMapOpen] = useState(false)

  const set = (k) => (e) => onChange({ ...filters, [k]: e.target.value })

  const handleSelectCity = (city) => {
    onChange({ ...filters, city })
    if (onSubmit) onSubmit()
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (onSubmit) onSubmit()
        }}
        className="rounded-2xl bg-white p-5 shadow-lg ring-1 ring-slate-200/80"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Kolom Kota */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Kota</label>
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="flex h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-left text-sm transition hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 text-amber-600"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
                </svg>
                <span
                  className={`truncate ${filters.city ? 'font-semibold text-slate-900' : 'text-slate-600'
                    }`}
                >
                  {filters.city || 'Pilih di Peta'}
                </span>
              </button>

              {filters.city && (
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, city: '' })}
                  aria-label="Hapus pilihan kota"
                  className="absolute right-2.5 grid h-6 w-6 place-items-center rounded-full text-xs text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Kolom Tipe (Dropdown Rapi) */}
          <div>
            <label htmlFor="filter-gender" className="mb-1.5 block text-xs font-bold text-slate-700">
              Tipe
            </label>
            <div className="relative">
              <select
                id="filter-gender"
                value={filters.gender}
                onChange={set('gender')}
                className={`h-11 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm transition hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none ${filters.gender ? 'font-semibold text-slate-900' : 'text-slate-700'
                  }`}
              >
                <option value="">Semua</option>
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
                <option value="campur">Campur</option>
              </select>

              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
              </svg>
            </div>
          </div>

          {/* Kolom Harga Minimum */}
          <div>
            <label htmlFor="filter-min" className="mb-1.5 block text-xs font-bold text-slate-700">
              Harga minimum
            </label>
            <input
              id="filter-min"
              type="number"
              min="0"
              placeholder="0"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 transition placeholder:text-slate-400 hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none"
              value={filters.min}
              onChange={set('min')}
            />
          </div>

          {/* Kolom Harga Maksimum */}
          <div>
            <label htmlFor="filter-max" className="mb-1.5 block text-xs font-bold text-slate-700">
              Harga maksimum
            </label>
            <input
              id="filter-max"
              type="number"
              min="0"
              placeholder="3000000"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 transition placeholder:text-slate-400 hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none"
              value={filters.max}
              onChange={set('max')}
            />
          </div>
        </div>
      </form>

      <CityMapModal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        currentCity={filters.city}
        onSelectCity={handleSelectCity}
      />
    </>
  )
}