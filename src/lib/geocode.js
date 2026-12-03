export function cleanCityName(raw = '') {
    return raw
        .replace(/^(Kota|Kabupaten|Kab\.|City of)\s+/i, '')
        .trim()
}

export async function detectCityFromCoords(lat, lng) {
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

    return cleanCityName(rawCity)
}