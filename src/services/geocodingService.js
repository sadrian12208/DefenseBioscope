/**
 * geocodingService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Real-time Global City & Location Geocoder for DefenseBioscope
 *
 * Provides dynamic search for ANY city, capital, base, or theater in the world.
 * Primary provider: Photon (OpenStreetMap global autocomplete API, zero API key)
 * Fallback provider: Nominatim (OpenStreetMap geocoding API)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const geoCache = new Map()

export async function searchGlobalCities(query, signal) {
  if (!query || query.trim().length < 2) return []

  const cleanQuery = query.trim()
  const cacheKey = cleanQuery.toLowerCase()

  if (geoCache.has(cacheKey)) {
    return geoCache.get(cacheKey)
  }

  // 1. Primary: Photon API (Fast, CORS-enabled, real-time autocomplete)
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(cleanQuery)}&limit=12&lang=en`
    const res = await fetch(url, { signal })
    if (res.ok) {
      const data = await res.json()
      const features = data.features || []

      // Rank cities/towns/states higher than shops or camp sites
      const getPlaceScore = (f) => {
        const props = f.properties || {}
        const osmVal = props.osm_value || ''
        const type = props.type || ''

        if (osmVal === 'city' || type === 'city') return 100
        if (osmVal === 'town' || type === 'town') return 90
        if (osmVal === 'state' || type === 'state') return 80
        if (osmVal === 'country' || type === 'country') return 75
        if (props.osm_key === 'boundary' || type === 'county') return 60
        if (type === 'locality' || type === 'district') return 40
        if (props.osm_key === 'shop' || props.osm_key === 'tourism' || type === 'house') return 10
        return 30
      }

      features.sort((a, b) => getPlaceScore(b) - getPlaceScore(a))

      const results = features
        .filter((f) => f.geometry && f.geometry.coordinates)
        .map((f) => {
          const props = f.properties || {}
          const name = props.name || cleanQuery
          const country = props.country || ''
          const state = props.state || props.city || ''
          const type = props.type || 'city'
          const [lng, lat] = f.geometry.coordinates

          // Appropriate zoom level based on location hierarchy
          let zoom = 10
          if (type === 'country') zoom = 5
          else if (type === 'state') zoom = 7
          else if (type === 'city') zoom = 10
          else zoom = 9

          return {
            name,
            country,
            state,
            lat,
            lng,
            type,
            zoom,
          }
        })

      if (results.length > 0) {
        // Deduplicate results
        const seen = new Set()
        const unique = []
        for (const item of results) {
          const key = `${item.name.toLowerCase()}-${item.country.toLowerCase()}`
          if (!seen.has(key)) {
            seen.add(key)
            unique.push(item)
          }
        }
        geoCache.set(cacheKey, unique)
        return unique
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') return []
    // Fallback to Nominatim on error
  }

  // 2. Fallback: Nominatim API
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanQuery)}&format=json&limit=6&addressdetails=1`
    const res = await fetch(url, {
      signal,
      headers: { 'User-Agent': 'WeaponMapApp/1.0' },
    })

    if (res.ok) {
      const data = await res.json()
      const results = (data || []).map((d) => {
        const address = d.address || {}
        const name = d.name || address.city || address.town || address.village || cleanQuery
        const country = address.country || ''
        const state = address.state || ''
        const type = d.type || 'city'
        const lat = parseFloat(d.lat)
        const lng = parseFloat(d.lon)

        let zoom = 9
        if (type === 'country' || d.class === 'boundary') zoom = 5
        else if (type === 'state' || type === 'administrative') zoom = 7
        else zoom = 10

        return {
          name,
          country,
          state,
          lat,
          lng,
          type,
          zoom,
        }
      })

      if (results.length > 0) {
        geoCache.set(cacheKey, results)
        return results
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') return []
  }

  return []
}

export default {
  searchGlobalCities,
}
