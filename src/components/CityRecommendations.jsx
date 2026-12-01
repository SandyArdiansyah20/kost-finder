import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import ListingCard from './ListingCard.jsx'
import KostMap from './KostMap.jsx'
import { fetchPopularCities, fetchRecommended } from '../lib/recommendations.js'

function cleanCityName(raw = '') {
  return raw
    .replace(/^(Kota|Kabupaten|Kab\.|City of)\s+/i, '')
    .trim()
}

export default function CityRecommendations({ onPickCity, isFav, onToggleFav }) {
  const [cities, setCities] = useState([])
  const [selectedCity, setSelectedCity] = useState('')
  const [items, setItems] = useState([])
  const [mapPins, setMapPins] = useState([])
  const [pickedPoint, setPickedPoint] = useState(null)
  const [mapView, setMapView] = useState({ center: [-2.5, 118.0], zoom: 5 })
  const [loadingCity, setLoadingCity] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [mapNote, setMapNote] = useState('')

  useEffect(() => {
    let cancelled = false
      ; (async () => {
        const [popular, { data: pinned }] = await Promise.all([
          fetchPopularCities(6),
          supabase
            .from('listings')
            .select('id, title, city, price_monthly, latitude, longitude')
            .in('status', ['published', 'full'])
            .not('latitude', 'is', null)
            .not('longitude', 'is', null),
        ])

        if (cancelled) return
        setCities(popular)
        setMapPins(pinned ?? [])
        if (popular.length > 0) {
          selectCity(popular[0].city, true)
        }
      })()
    return () => { cancelled = true }
  }, [])

  const selectCity = async (cityName, moveMap = true) => {
    if (!cityName) return
    setSelectedCity(cityName)
    setLoadingCity(true)
    setMapNote('')

    const recs = await fetchRecommended(cityName, 6)
    setItems(recs)
    setLoadingCity(false)

    if (moveMap) {
      const pinInCity = mapPins.find(
        (p) => p.city?.toLowerCase().includes(cityName.toLowerCase())
      )
      if (pinInCity) {
        setMapView({ center: [Number(pinInCity.latitude), Number(pinInCity.longitude)], zoom: 12 })
      } else {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(cityName + ', Indonesia')}`
          )
          const geo = await res.json()
          if (geo?.[0]) {
            setMapView({ center: [Number(geo[0].lat), Number(geo[0].lon)], zoom: 11 })
          }
        } catch {
          // abaikan jika gagal mencari pusat kota
        }
      }
    }
  }

  const handleMapClick = async (lat, lng) => {
    setPickedPoint({ lat, lng })
    setDetecting(true)
    setMapNote('')

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`
      )
      const data = await res.json()
      const addr = data?.address ?? {}
      const rawCity =
        addr.city ||
        addr.town ||
        addr.county ||
        addr.municipality ||
        addr.state_district ||
        addr.state ||
        ''

      const detected = cleanCityName(rawCity)
      if (detected) {
        await selectCity(detected, false)
      } else {
        setMapNote('Wilayah tidak terbaca. Coba klik di area daratan kota lain.')
      }
    } catch {
      setMapNote('Gagal membaca lokasi dari peta. Periksa koneksi internet Anda.')
    } finally {
      setDetecting(false)
    }
  }

  return (
    <section className="space-y-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Jelajahi & Rekomendasi Kos</h2>
          <p className="mt-1 text-sm text-slate-600">
            Klik area kota di peta atau pilih pin kos untuk melihat rekomendasi terbaik berdasarkan ulasan penghuni.
          </p>
        </div>

        {cities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {cities.map((c) => (
              <button
                key={c.city}
                type="button"
                onClick={() => selectCity(c.city, true)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${selectedCity.toLowerCase() === c.city.toLowerCase()
                    ? 'bg-pine text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                {c.city}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <KostMap
          center={mapView.center}
          zoom={mapView.zoom}
          markers={mapPins}
          pickedPoint={pickedPoint}
          onMapClick={handleMapClick}
          heightClass="h-80 sm:h-96"
        />
        {detecting && (
          <div className="absolute bottom-3 left-3 z-[400] rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-pine shadow">
            Membaca nama kota dari peta…
          </div>
        )}
      </div>

      {mapNote && <p className="text-xs font-medium text-amber-700">{mapNote}</p>}

      {selectedCity && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              Pilihan terbaik di <span className="text-pine">{selectedCity}</span>
            </h3>
            <button
              type="button"
              onClick={() => onPickCity(selectedCity)}
              className="text-sm font-semibold text-pine hover:underline"
            >
              Lihat semua di {selectedCity}
            </button>
          </div>

          {loadingCity ? (
            <p className="py-6 text-center text-sm text-slate-500">Memuat rekomendasi kos…</p>
          ) : items.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-600">
              Belum ada kos terdaftar di <strong>{selectedCity}</strong>. Coba klik wilayah kota lain di peta.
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
        </div>
      )}
    </section>
  )
}