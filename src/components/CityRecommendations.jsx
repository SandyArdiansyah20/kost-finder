import { useEffect, useState } from 'react'
import ListingCard from './ListingCard.jsx'
import { fetchRecommended } from '../lib/recommendations.js'

export default function CityRecommendations({ city, onPickCity, isFav, onToggleFav }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Jangan tampilkan apa pun jika tombol "Pilih di Peta" belum dipakai
    if (!city) {
      setItems([])
      return
    }

    let cancelled = false
      ; (async () => {
        setLoading(true)
        const recs = await fetchRecommended(city, 3)
        if (!cancelled) {
          setItems(recs ?? [])
          setLoading(false)
        }
      })()

    return () => {
      cancelled = true
    }
  }, [city])

  // Sembunyikan section selama kota belum dipilih di peta
  if (!city) return null

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Pilihan terbaik di {city}</h2>
          <p className="text-sm text-slate-600">Diurutkan berdasarkan rating ulasan penghuni.</p>
        </div>

        {onPickCity && items.length > 0 && (
          <button
            type="button"
            onClick={() => onPickCity(city)}
            className="text-sm font-semibold text-pine hover:underline"
          >
            Lihat semua di {city} →
          </button>
        )}
      </div>

      {loading ? (
        <p className="py-6 text-sm text-slate-500">Memuat rekomendasi di {city}…</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Belum ada kos terdaftar di <span className="font-semibold text-slate-700">{city}</span>.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ listing, rating, reviews }) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              rating={rating}
              reviews={reviews}
              isFav={isFav(listing.id)}
              onToggleFav={onToggleFav}
            />
          ))}
        </div>
      )}
    </section>
  )
}