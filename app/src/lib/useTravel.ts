import { useCallback, useEffect, useRef, useState } from 'react'
import { geocode, geoIsFresh, geoQuery, loadHome, saveHome, travel, type Home, type Travel } from './geo'
import type { Application, Geo } from './types'

/** Pause between two geocoding requests, to stay gentle with the public service. */
const GEOCODE_PAUSE_MS = 120
/** Offers whose routes are computed at the same time. */
const PARALLEL_ROUTE_WORKERS = 3
const HOME_NOT_FOUND =
  'Adresse introuvable : vérifiez-la (numéro, rue, code postal, ville). Seules les adresses en France sont prises en charge.'

export interface TravelInfo {
  car?: Travel
  pedestrian?: Travel
  error?: string
}

/**
 * Waits for a while.
 * @param milliseconds - Duration.
 * @returns A promise resolved after the duration.
 */
const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/** What happened to one geocoded offer. */
interface GeocodeCallbacks {
  onGeo: (id: string, geo: Geo | null) => void
  onNotFound: (application: Application, query: string) => void
  onFailed: (query: string) => void
  onDone: () => void
}

/**
 * Geocodes offers one after the other, pausing between requests.
 * @param toGeocode - Offers to place.
 * @param isActive - Returns false once the result is no longer wanted.
 * @param callbacks - Receive each result.
 */
async function geocodeOffers(toGeocode: Application[], isActive: () => boolean, callbacks: GeocodeCallbacks) {
  for (const application of toGeocode) {
    if (!isActive()) return
    const query = geoQuery(application)
    if (!query) {
      if (application.geo) callbacks.onGeo(application.id, null)
    } else {
      try {
        const position = await geocode(query)
        if (!isActive()) return
        if (position) callbacks.onGeo(application.id, position)
        else callbacks.onNotFound(application, query)
      } catch {
        callbacks.onFailed(query)
      }
      await wait(GEOCODE_PAUSE_MS)
    }
    callbacks.onDone()
  }
}

/**
 * Places offers whose address changed or was never placed.
 * @param applications - All applications.
 * @param onGeo - Called to save a new position (or null to clear it) for an application id.
 * @returns The number of offers still to place, and the ids of offers not found.
 */
function useGeocoding(applications: Application[], onGeo: (id: string, geo: Geo | null) => void) {
  const [pendingGeocodes, setPendingGeocodes] = useState(0)
  const failedQueries = useRef(new Set<string>())
  const [notFound, setNotFound] = useState<Set<string>>(new Set())

  useEffect(() => {
    let active = true
    const toGeocode = applications.filter(
      (application) => !geoIsFresh(application) && !failedQueries.current.has(geoQuery(application)),
    )
    if (!toGeocode.length) return
    setPendingGeocodes(toGeocode.length)
    void geocodeOffers(toGeocode, () => active, {
      onGeo,
      onNotFound: (application, query) => {
        failedQueries.current.add(query)
        setNotFound((ids) => new Set(ids).add(application.id))
      },
      onFailed: (query) => failedQueries.current.add(query),
      onDone: () => setPendingGeocodes((count) => Math.max(0, count - 1)),
    })
    return () => {
      active = false
    }
  }, [applications, onGeo])

  return { pendingGeocodes, notFound }
}

/**
 * Computes the car and walking routes to one offer.
 * @param start - Starting point.
 * @param application - Placed offer.
 * @returns Both routes, or the error message.
 */
async function computeRoutes(start: Geo, application: Application): Promise<TravelInfo> {
  const destination = application.geo as Geo
  const info: TravelInfo = {}
  try {
    ;[info.car, info.pedestrian] = await Promise.all([
      travel(start, destination, 'car'),
      travel(start, destination, 'pedestrian'),
    ])
  } catch (error) {
    info.error = (error as Error).message
  }
  return info
}

/**
 * Computes the routes from the starting address to every placed offer, a few offers at a time.
 * @param applications - All applications.
 * @param start - Starting point, or null.
 * @returns Routes by application id, computed from this starting point.
 */
function useRoutes(applications: Application[], start: Geo | null): Record<string, TravelInfo> {
  // Routes are stored with their starting point, so a new address never shows old routes.
  const [routes, setRoutes] = useState<{ from: Geo | null; byId: Record<string, TravelInfo> }>({ from: null, byId: {} })

  useEffect(() => {
    if (!start) return
    let active = true
    const queue = applications.filter((application) => application.geo && geoIsFresh(application))
    /** Computes routes for queued offers, one at a time, until the queue is empty. */
    const runWorker = async () => {
      for (let next = queue.shift(); next && active; next = queue.shift()) {
        const application = next
        const info = await computeRoutes(start, application)
        if (!active) return
        setRoutes((current) => ({
          from: start,
          byId: { ...(current.from === start ? current.byId : {}), [application.id]: info },
        }))
      }
    }
    void Promise.all(Array.from({ length: PARALLEL_ROUTE_WORKERS }, runWorker))
    return () => {
      active = false
    }
  }, [applications, start])

  return start && routes.from === start ? routes.byId : {}
}

/**
 * Holds the starting address and geocodes it when it changes.
 * @returns The address, a status message and the setter.
 */
function useHome() {
  const [home, setHome] = useState<Home>(loadHome)
  const [homeStatus, setHomeStatus] = useState('')

  /**
   * Saves the starting address.
   * @param updated - New address.
   */
  const applyHome = useCallback((updated: Home) => {
    saveHome(updated)
    setHome(updated)
  }, [])

  /**
   * Geocodes and saves the starting address (an empty address clears it).
   * @param address - Address typed by the user.
   */
  const setHomeAddress = useCallback(
    async (address: string) => {
      const trimmed = address.trim()
      if (!trimmed) {
        applyHome({ address: '', geo: null })
        setHomeStatus('')
        return
      }
      setHomeStatus('Recherche de l’adresse…')
      try {
        const position = await geocode(trimmed)
        if (!position) {
          setHomeStatus(HOME_NOT_FOUND)
          return
        }
        applyHome({ address: trimmed, geo: position })
        setHomeStatus(`✓ ${position.label}`)
      } catch (error) {
        setHomeStatus((error as Error).message)
      }
    },
    [applyHome],
  )

  return { home, homeStatus, setHomeAddress }
}

/**
 * Places offers on the map (one geocoding per address) and computes routes from the starting address.
 * @param applications - All applications.
 * @param onGeo - Called to save a new position (or null to clear it) for an application id.
 * @returns The starting address and its setter, routes by application id, pending geocodings and ids not found.
 */
export function useTravel(applications: Application[], onGeo: (id: string, geo: Geo | null) => void) {
  const { pendingGeocodes, notFound } = useGeocoding(applications, onGeo)
  const { home, homeStatus, setHomeAddress } = useHome()
  const travels = useRoutes(applications, home.geo)
  return { home, homeStatus, setHomeAddress, travels, geocoding: pendingGeocodes, notFound }
}
