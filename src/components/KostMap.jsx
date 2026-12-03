import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import { rupiah } from '../lib/supabaseClient'

const MAP_STYLE = {
    version: 8,
    sources: {
        'google-roadmap': {
            type: 'raster',
            tiles: [
                'https://mt0.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
                'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
                'https://mt2.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
                'https://mt3.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
            ],
            tileSize: 256,
            attribution: '© Google Maps',
        },
    },
    layers: [
        {
            id: 'google-roadmap-layer',
            type: 'raster',
            source: 'google-roadmap',
            minzoom: 0,
            maxzoom: 20,
        },
    ],
}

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
    const markerObjsRef = useRef([])
    const onClickRef = useRef(onMapClick)
    onClickRef.current = onMapClick

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return

        const map = new maplibregl.Map({
            container: containerRef.current,
            style: MAP_STYLE,
            center: [center[1], center[0]], // MapLibre menggunakan urutan [lng, lat]
            zoom,
        })

        map.addControl(new maplibregl.NavigationControl(), 'top-right')

        map.on('click', (e) => {
            if (onClickRef.current) {
                onClickRef.current(e.lngLat.lat, e.lngLat.lng)
            }
        })

        mapRef.current = map
        return () => {
            map.remove()
            mapRef.current = null
        }
    }, [])

    useEffect(() => {
        const map = mapRef.current
        if (!map) return

        markerObjsRef.current.forEach((m) => m.remove())
        markerObjsRef.current = []

        markers.forEach((item) => {
            if (item.latitude == null || item.longitude == null) return

            const el = document.createElement('div')
            el.style.cssText =
                'background:#0f4c3a;color:#fff;width:30px;height:30px;border-radius:9999px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:14px;cursor:pointer;'
            el.textContent = '🏠'

            const ratingText =
                item.reviews > 0 ? `★ ${Number(item.rating).toFixed(1)} (${item.reviews})` : 'Baru'

            const popupHtml = `
        <div style="min-width:170px;font-family:sans-serif;padding:2px">
          <div style="font-weight:700;font-size:13px;color:#0f172a">${item.title}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px">${item.city} · ${ratingText}</div>
          <div style="font-weight:800;font-size:13px;color:#0f4c3a;margin-top:4px">${rupiah(item.price_monthly)}/bln</div>
          <a href="/kos/${item.id}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#0f4c3a;text-decoration:underline">Lihat detail →</a>
        </div>
      `

            const popup = new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml)

            const marker = new maplibregl.Marker({ element: el })
                .setLngLat([Number(item.longitude), Number(item.latitude)])
                .setPopup(popup)
                .addTo(map)

            markerObjsRef.current.push(marker)
        })

        if (pickedPoint?.lat != null && pickedPoint?.lng != null) {
            const pickedMarker = new maplibregl.Marker({ color: '#0f4c3a' })
                .setLngLat([Number(pickedPoint.lng), Number(pickedPoint.lat)])
                .addTo(map)

            markerObjsRef.current.push(pickedMarker)
        }
    }, [markers, pickedPoint])

    useEffect(() => {
        if (!mapRef.current) return
        mapRef.current.flyTo({
            center: [center[1], center[0]],
            zoom,
            essential: true,
        })
    }, [center[0], center[1], zoom])

    return (
        <div
            ref={containerRef}
            className={`relative z-0 w-full overflow-hidden rounded-xl border border-slate-200 ${heightClass}`}
        />
    )
}