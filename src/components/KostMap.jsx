import { useEffect, useRef } from 'react'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { rupiah } from '../lib/supabaseClient'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
})

const kostPinIcon = L.divIcon({
    className: '',
    html: `<div style="background:#0f4c3a;color:#fff;width:30px;height:30px;border-radius:9999px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:14px;">🏠</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
})

export default function KostMap({
    center = [-2.5, 118.0],
    zoom = 5,
    markers = [],
    pickedPoint = null,
    onMapClick,
    heightClass = 'h-80',
}) {
    const containerRef = useRef(null)
    const mapRef = useRef(null)
    const layerRef = useRef(null)
    const onClickRef = useRef(onMapClick)
    onClickRef.current = onMapClick

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return

        const map = L.map(containerRef.current).setView(center, zoom)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
        }).addTo(map)

        layerRef.current = L.layerGroup().addTo(map)

        map.on('click', (e) => {
            if (onClickRef.current) onClickRef.current(e.latlng.lat, e.latlng.lng)
        })

        mapRef.current = map
        return () => {
            map.remove()
            mapRef.current = null
        }
    }, [])

    useEffect(() => {
        if (!mapRef.current || !layerRef.current) return
        const layer = layerRef.current
        layer.clearLayers()

        markers.forEach((m) => {
            if (m.latitude == null || m.longitude == null) return
            const ratingText = m.reviews > 0 ? `★ ${Number(m.rating).toFixed(1)} (${m.reviews})` : 'Baru'
            const popupHtml = `
        <div style="min-width:170px;font-family:sans-serif">
          <div style="font-weight:700;font-size:13px;color:#0f172a">${m.title}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px">${m.city} · ${ratingText}</div>
          <div style="font-weight:800;font-size:13px;color:#0f4c3a;margin-top:4px">${rupiah(m.price_monthly)}/bln</div>
          <a href="/kos/${m.id}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#0f4c3a;text-decoration:underline">Lihat detail →</a>
        </div>
      `
            L.marker([Number(m.latitude), Number(m.longitude)], { icon: kostPinIcon })
                .bindPopup(popupHtml)
                .addTo(layer)
        })

        if (pickedPoint?.lat != null && pickedPoint?.lng != null) {
            L.marker([pickedPoint.lat, pickedPoint.lng]).addTo(layer)
        }
    }, [markers, pickedPoint])

    useEffect(() => {
        if (!mapRef.current) return
        mapRef.current.setView(center, zoom, { animate: true })
    }, [center[0], center[1], zoom])

    return <div ref={containerRef} className={`w-full overflow-hidden rounded-xl border border-slate-200 z-0 ${heightClass}`} />
}