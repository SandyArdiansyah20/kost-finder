import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../hooks/useAuth.jsx'
import KostMap from '../../components/KostMap.jsx'
import { detectCityFromCoords } from '../../lib/geocode.js'

const EMPTY = {
  title: '',
  description: '',
  price_monthly: '',
  city: '',
  address: '',
  latitude: '',
  longitude: '',
  gender_type: 'campur',
  room_available: 1,
  status: 'draft',
}

export default function ListingForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [facilities, setFacilities] = useState([])
  const [selected, setSelected] = useState(new Set())
  const [files, setFiles] = useState([])
  const [existing, setExisting] = useState([])
  const [busy, setBusy] = useState(false)
  const [detectingCity, setDetectingCity] = useState(false)
  const [error, setError] = useState('')
  const [mapCenter, setMapCenter] = useState([-6.2, 106.816666])
  const [mapZoom, setMapZoom] = useState(11)

  useEffect(() => {
    supabase.from('facilities').select('*').order('id').then(({ data }) => setFacilities(data ?? []))
    if (editing) {
      supabase
        .from('listings')
        .select('*, listing_images(id, image_url, position), listing_facilities(facility_id)')
        .eq('id', id)
        .single()
        .then(({ data }) => {
          if (!data) return
          const { listing_images, listing_facilities, ...rest } = data
          setForm({ ...EMPTY, ...rest })
          setExisting(listing_images)
          setSelected(new Set(listing_facilities.map((f) => f.facility_id)))
          if (rest.latitude != null && rest.longitude != null && Number(rest.latitude) !== 0) {
            setMapCenter([Number(rest.latitude), Number(rest.longitude)])
            setMapZoom(15)
          }
        })
    }
  }, [id, editing])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const toggleFac = (fid) => {
    const n = new Set(selected)
    n.has(fid) ? n.delete(fid) : n.add(fid)
    setSelected(n)
  }

  const handleMapClick = async (lat, lng) => {
    setForm((prev) => ({
      ...prev,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    }))
    setMapCenter([lat, lng])
    setError('')
    setDetectingCity(true)

    try {
      const detected = await detectCityFromCoords(lat, lng)
      if (detected) {
        setForm((prev) => ({ ...prev, city: detected }))
      } else {
        setError('Wilayah kota tidak terbaca di titik ini. Silakan klik area daratan kota kos Anda.')
      }
    } catch {
      setError('Gagal mendeteksi nama kota dari peta. Periksa koneksi internet Anda.')
    } finally {
      setDetectingCity(false)
    }
  }

  const hasCoords =
    form.latitude !== '' &&
    form.latitude != null &&
    form.longitude !== '' &&
    form.longitude != null &&
    Number(form.latitude) !== 0 &&
    Number(form.longitude) !== 0

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (!hasCoords) {
      setError('Silakan klik lokasi kos Anda pada peta terlebih dahulu.')
      return
    }

    if (!form.city) {
      setError('Wilayah kota belum terdeteksi. Silakan klik ulang titik lokasi kos di peta.')
      return
    }

    setBusy(true)
    try {
      const payload = {
        title: form.title,
        description: form.description,
        price_monthly: Number(form.price_monthly),
        city: form.city,
        address: form.address,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        gender_type: form.gender_type,
        room_available: Number(form.room_available),
        status: form.status,
      }

      let listingId = id
      if (editing) {
        const { error } = await supabase.from('listings').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from('listings')
          .insert({ ...payload, owner_id: user.id })
          .select('id')
          .single()
        if (error) throw error
        listingId = data.id
      }

      await supabase.from('listing_facilities').delete().eq('listing_id', listingId)
      if (selected.size) {
        const { error } = await supabase
          .from('listing_facilities')
          .insert([...selected].map((facility_id) => ({ listing_id: listingId, facility_id })))
        if (error) throw error
      }

      let pos = existing.length
      for (const file of files) {
        const path = `${user.id}/${listingId}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`
        const { error: upErr } = await supabase.storage.from('listing-images').upload(path, file)
        if (upErr) throw upErr
        const { data: pub } = supabase.storage.from('listing-images').getPublicUrl(path)
        const { error } = await supabase
          .from('listing_images')
          .insert({ listing_id: listingId, image_url: pub.publicUrl, position: pos++ })
        if (error) throw error
      }

      navigate('/owner')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const removeImage = async (img) => {
    await supabase.from('listing_images').delete().eq('id', img.id)
    setExisting(existing.filter((i) => i.id !== img.id))
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4 rounded-xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-extrabold">{editing ? 'Ubah kos' : 'Tambah kos'}</h1>

      <input
        className="input"
        placeholder="Nama kos"
        required
        value={form.title}
        onChange={set('title')}
      />
      <textarea
        className="input"
        rows="4"
        placeholder="Deskripsi"
        value={form.description}
        onChange={set('description')}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          className="input"
          type="number"
          min="0"
          placeholder="Harga per bulan (Rp)"
          required
          value={form.price_monthly}
          onChange={set('price_monthly')}
        />
        <input
          className="input"
          type="number"
          min="0"
          placeholder="Jumlah kamar tersedia"
          value={form.room_available}
          onChange={set('room_available')}
        />

        {/* Dropdown Tipe Kos Rapi */}
        <div className="relative sm:col-span-2">
          <select
            aria-label="Tipe kos"
            className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-10 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none"
            value={form.gender_type}
            onChange={set('gender_type')}
          >
            <option value="putra">Putra</option>
            <option value="putri">Putri</option>
            <option value="campur">Campur</option>
          </select>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
          </svg>
        </div>
      </div>

      <input
        className="input"
        placeholder="Alamat lengkap"
        value={form.address}
        onChange={set('address')}
      />

      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">Titik Lokasi Kos di Peta</span>
          {hasCoords && (
            <button
              type="button"
              onClick={() => setForm({ ...form, latitude: '', longitude: '', city: '' })}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Hapus pin
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          Klik pada peta untuk menandai posisi persis kos Anda. Wilayah kota akan terdeteksi otomatis dari titik pin.
        </p>

        <KostMap
          center={mapCenter}
          zoom={mapZoom}
          pickedPoint={hasCoords ? { lat: Number(form.latitude), lng: Number(form.longitude) } : null}
          onMapClick={handleMapClick}
          heightClass="h-60"
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="input bg-white"
            type="number"
            step="any"
            placeholder="Latitude (otomatis dari peta)"
            value={form.latitude ?? ''}
            onChange={set('latitude')}
          />
          <input
            className="input bg-white"
            type="number"
            step="any"
            placeholder="Longitude (otomatis dari peta)"
            value={form.longitude ?? ''}
            onChange={set('longitude')}
          />
        </div>

        {detectingCity ? (
          <p className="text-xs text-slate-500">Mendeteksi wilayah kota dari titik peta…</p>
        ) : form.city ? (
          <p className="text-xs font-semibold text-pine">
            📍 Wilayah kota terdeteksi: {form.city}
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Fasilitas</legend>
        <div className="flex flex-wrap gap-3">
          {facilities.map((f) => (
            <label key={f.id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={selected.has(f.id)}
                onChange={() => toggleFac(f.id)}
              />{' '}
              {f.name}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Bagian Foto dengan Button Pilih Foto */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-slate-800">Foto</p>
        {existing.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {existing.map((im) => (
              <div key={im.id} className="relative">
                <img src={im.image_url} alt="" className="h-20 w-28 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(im)}
                  aria-label="Hapus foto"
                  className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-pine hover:bg-pine/5 hover:text-pine">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4 text-pine"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span>Pilih Foto</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles([...e.target.files])}
              className="sr-only"
            />
          </label>

          <span className="text-xs text-slate-500">
            {files.length > 0
              ? `${files.length} foto dipilih (${files.map((f) => f.name).join(', ')})`
              : 'Belum ada foto dipilih'}
          </span>
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="listing-status" className="block text-sm font-semibold text-slate-800">
          Status
        </label>
        <div className="relative">
          <select
            id="listing-status"
            className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-10 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-pine focus:ring-2 focus:ring-pine/15 focus:outline-none"
            value={form.status}
            onChange={set('status')}
          >
            <option value="draft">Draf (belum tayang)</option>
            <option value="published">Tayang</option>
            <option value="full">Penuh</option>
          </select>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 8l4 4 4-4" />
          </svg>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button className="btn" disabled={busy || detectingCity}>
          {busy ? 'Menyimpan…' : 'Simpan kos'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => navigate('/owner')}>
          Batal
        </button>
      </div>
    </form>
  )
}