import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import KostMap from './KostMap.jsx'
import { detectCityFromCoords } from '../lib/geocode.js'

export default function CityMapModal({ open, onClose, currentCity, onSelectCity }) {
    const [mapPins, setMapPins] = useState([])
    const [pickedPoint, setPickedPoint] = useState(null)
    const [mapView, setMapView] = useState({ center: [-2.5, 118.0], zoom: 5 })
    const [detecting, setDetecting] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    useEffect(() => {
        if (!open) return
        let cancelled = false

            ; (async () => {
                const { data: pinned } = await supabase
                    .from('listings')
                    .select('id, title, city, price_monthly, latitude, longitude')
                    .in('status', ['published', 'full'])
                    .not('latitude', 'is', null)
                    .not('longitude', 'is', null)

                if (cancelled) return

                const validPins = (pinned ?? []).filter((p) => {
                    const lat = Number(p.latitude)
                    const lng = Number(p.longitude)
                    return lat !== 0 && lng !== 0 && lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141
                })

                setMapPins(validPins)

                if (currentCity) {
                    const pinInCity = validPins.find((p) =>
                        p.city?.toLowerCase().includes(currentCity.toLowerCase())
                    )
                    if (pinInCity) {
                        setMapView({
                            center: [Number(pinInCity.latitude), Number(pinInCity.longitude)],
                            zoom: 12,
                        })
                    }
                } else {
                    setMapView({ center: [-2.5, 118.0], zoom: 5 })
                }
            })()

        return () => {
            cancelled = true
        }
    }, [open, currentCity])

    useEffect(() => {
        if (!open) return
        const onKey = (e) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, onClose])

    if (!open) return null

    const handleMapClick = async (lat, lng) => {
        setPickedPoint({ lat, lng })
        setDetecting(true)
        setErrorMsg('')

        try {
            const detected = await detectCityFromCoords(lat, lng)
            if (detected) {
                onSelectCity(detected)
                onClose()
            } else {
                setErrorMsg('Nama kota tidak terbaca di titik ini. Silakan klik area daratan kota lain.')
            }
        } catch {
            setErrorMsg('Gagal membaca lokasi dari peta. Periksa koneksi internet Anda.')
        } finally {
            setDetecting(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-6"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="map-modal-title"
        >
            <div
                className="w-[95vw] max-w-6xl overflow-hidden rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 sm:p-7"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header Floating Card */}
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h3 id="map-modal-title" className="text-xl font-extrabold text-slate-900">
                            Pilih Kota di Peta
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                            Klik langsung pada area kota di peta untuk menampilkan daftar kos di daerah tersebut.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup peta"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    >
                        ✕
                    </button>
                </div>

                {/* Peta Interaktif Besar */}
                <div className="relative mt-4">
                    <KostMap
                        center={mapView.center}
                        zoom={mapView.zoom}
                        markers={mapPins}
                        pickedPoint={pickedPoint}
                        onMapClick={handleMapClick}
                        heightClass="h-[62vh] min-h-[420px] max-h-[680px]"
                    />

                    {detecting && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/75 backdrop-blur-[1px]">
                            <div className="rounded-xl bg-pine px-4 py-2 text-xs font-semibold text-white shadow-lg">
                                Membaca wilayah terpilih…
                            </div>
                        </div>
                    )}
                </div>

                {errorMsg && <p className="mt-2.5 text-xs font-medium text-red-600">{errorMsg}</p>}
            </div>
        </div>
    )
}