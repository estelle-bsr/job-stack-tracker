import type { Application, Geo } from './types'

/*
 * Mapping through the free public services of IGN (Géoplateforme), no key needed:
 * geocoding (address → position) and routing (car, walking). France only.
 * Only the offer's address or city, and the user's starting address, are sent to these services.
 */

const GEOCODE_URL = 'https://data.geopf.fr/geocodage/search'
const ROUTE_URL = 'https://data.geopf.fr/navigation/itineraire'
/** HTTP status returned by the IGN services when too many requests arrive at once. */
const TOO_MANY_REQUESTS = 429
const MAX_ROUTE_ATTEMPTS = 4
/** Pause before a new attempt: the delay the IGN announces (its Retry-After header is not readable from a web page). */
const RETRY_DELAY_MS = 4000
const TRANSIT_DIRECTIONS_URL = 'https://www.google.com/maps/dir/'

/** Below this geocoding score (0–1), the match is too uncertain to be shown. */
const MIN_GEOCODE_SCORE = 0.45
const ROUTE_CACHE_KEY = 'job-stack-tracker:routes'
const HOME_KEY = 'job-stack-tracker:home'
/** Coordinates are rounded to 5 decimals (about 1 m) in cache keys. */
const CACHE_COORDINATE_DECIMALS = 5
const EARTH_DIAMETER_KM = 12742
const MINUTES_PER_HOUR = 60
const REMOTE_ONLY = /^(t[ée]l[ée]travail|remote|full remote|à distance)$/i

/** Walking times above this are not worth displaying. */
export const MAX_WALKING_MINUTES_SHOWN = 90

type Coordinates = Pick<Geo, 'lat' | 'lon'>

/**
 * Chooses the text to geocode for an offer.
 * @param application - Offer with its address and location.
 * @returns The address if known, else the first city; empty for fully remote jobs.
 */
export function geoQuery(application: Pick<Application, 'address' | 'location'>): string {
  if (application.address.trim()) return application.address.trim()
  const city = application.location.replace(/\(.*?\)/g, '').trim()
  if (!city || REMOTE_ONLY.test(city)) return ''
  return city.split(/,| ou | \/ /)[0].trim()
}

/**
 * Tells whether the saved position still matches the offer's address.
 * @param application - The offer.
 * @returns True if it does not need to be geocoded again.
 */
export const geoIsFresh = (application: Application): boolean =>
  !!application.geo && application.geo.query === geoQuery(application)

interface GeocodeFeature {
  geometry: { coordinates: [longitude: number, latitude: number] }
  properties: { label: string; score: number; type: string }
}

/**
 * Finds the position of an address or a city.
 * @param query - Address or city (France).
 * @returns The position, or null if nothing reliable was found.
 * @throws Error if the service is unavailable.
 */
export async function geocode(query: string): Promise<Geo | null> {
  const response = await fetch(`${GEOCODE_URL}?${new URLSearchParams({ q: query, limit: '1' })}`)
  if (!response.ok) throw new Error(`Service d'adresses indisponible (erreur ${response.status}).`)
  const data = (await response.json()) as { features?: GeocodeFeature[] }
  const feature = data.features?.[0]
  if (!feature || feature.properties.score < MIN_GEOCODE_SCORE) return null
  const resultType = feature.properties.type
  return {
    lon: feature.geometry.coordinates[0],
    lat: feature.geometry.coordinates[1],
    label: feature.properties.label,
    precision: resultType === 'housenumber' ? 'address' : resultType === 'street' ? 'street' : 'city',
    query,
  }
}

export type TravelMode = 'car' | 'pedestrian'

export interface Travel {
  minutes: number
  km: number
}

/**
 * Fetches a URL, waiting and trying again while the service answers "too many requests".
 * @param url - Address to fetch.
 * @returns The last response received.
 */
async function fetchWithRetry(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url)
    if (response.status !== TOO_MANY_REQUESTS || attempt >= MAX_ROUTE_ATTEMPTS) return response
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
  }
}

/**
 * Builds the cache key of a route.
 * @param from - Start.
 * @param to - Destination.
 * @param mode - Travel mode.
 * @returns A stable key.
 */
function routeCacheKey(from: Coordinates, to: Coordinates, mode: TravelMode): string {
  /**
   * @param point - Coordinates.
   * @returns Rounded "lat,lon" text.
   */
  const format = (point: Coordinates) =>
    `${point.lat.toFixed(CACHE_COORDINATE_DECIMALS)},${point.lon.toFixed(CACHE_COORDINATE_DECIMALS)}`
  return `${mode}:${format(from)}>${format(to)}`
}

/**
 * Reads the route cache.
 * @returns Routes already computed, by cache key.
 */
function readRouteCache(): Record<string, Travel> {
  try {
    return JSON.parse(localStorage.getItem(ROUTE_CACHE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

/**
 * Computes travel time and distance (cached in the browser: one request per route).
 * @param from - Start.
 * @param to - Destination.
 * @param mode - 'car' or 'pedestrian'.
 * @returns Duration in minutes and distance in km (one decimal).
 * @throws Error if the service is unavailable or finds no route.
 */
export async function travel(from: Coordinates, to: Coordinates, mode: TravelMode): Promise<Travel> {
  const cacheKey = routeCacheKey(from, to, mode)
  const cached = readRouteCache()[cacheKey]
  if (cached) return cached
  const params = new URLSearchParams({
    resource: 'bdtopo-osrm',
    start: `${from.lon},${from.lat}`,
    end: `${to.lon},${to.lat}`,
    profile: mode,
    optimization: 'fastest',
    getSteps: 'false',
    getBbox: 'false',
    timeUnit: 'minute',
    distanceUnit: 'kilometer',
  })
  const response = await fetchWithRetry(`${ROUTE_URL}?${params}`)
  if (!response.ok) throw new Error(`Calcul d'itinéraire indisponible (erreur ${response.status}).`)
  const data = (await response.json()) as { duration?: number; distance?: number }
  if (typeof data.duration !== 'number' || typeof data.distance !== 'number') throw new Error('Itinéraire introuvable.')
  const result = { minutes: Math.round(data.duration), km: roundToTenth(data.distance) }
  localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify({ ...readRouteCache(), [cacheKey]: result }))
  return result
}

/**
 * @param value - Any number.
 * @returns The number rounded to one decimal.
 */
const roundToTenth = (value: number): number => Math.round(value * 10) / 10

/**
 * Straight-line distance between two points (haversine formula).
 * @param from - First point.
 * @param to - Second point.
 * @returns Distance in km, one decimal.
 */
export function straightLineDistanceKm(from: Coordinates, to: Coordinates): number {
  const toRadians = Math.PI / 180
  const latitudeDelta = (to.lat - from.lat) * toRadians
  const longitudeDelta = (to.lon - from.lon) * toRadians
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(from.lat * toRadians) * Math.cos(to.lat * toRadians) * Math.sin(longitudeDelta / 2) ** 2
  return roundToTenth(EARTH_DIAMETER_KM * Math.asin(Math.sqrt(haversine)))
}

/**
 * Formats a duration.
 * @param minutes - Duration in minutes.
 * @returns "42 min" or "1 h 05".
 */
export function formatMinutes(minutes: number): string {
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min`
  return `${Math.floor(minutes / MINUTES_PER_HOUR)} h ${String(minutes % MINUTES_PER_HOUR).padStart(2, '0')}`
}

/**
 * Link to public transport directions (Google Maps): no free keyless service computes them.
 * @param from - Start.
 * @param to - Destination.
 * @returns The directions URL.
 */
export function transitLink(from: Coordinates, to: Coordinates): string {
  const params = new URLSearchParams({
    api: '1',
    origin: `${from.lat},${from.lon}`,
    destination: `${to.lat},${to.lon}`,
    travelmode: 'transit',
  })
  return `${TRANSIT_DIRECTIONS_URL}?${params}`
}

export const PRECISION_LABEL: Record<Geo['precision'], string> = {
  address: 'adresse exacte',
  street: 'rue (sans numéro)',
  city: 'ville seulement (position approximative)',
}

/* ---------- Starting address ---------- */

export interface Home {
  address: string
  geo: Geo | null
}

/**
 * Reads the user's starting address.
 * @returns The saved address and position, or empty values.
 */
export function loadHome(): Home {
  try {
    const stored = JSON.parse(localStorage.getItem(HOME_KEY) ?? '{}')
    return { address: typeof stored.address === 'string' ? stored.address : '', geo: stored.geo ?? null }
  } catch {
    return { address: '', geo: null }
  }
}

/**
 * Saves the user's starting address.
 * @param home - Address and position.
 */
export function saveHome(home: Home): void {
  localStorage.setItem(HOME_KEY, JSON.stringify(home))
}
