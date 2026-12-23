import { useCallback, useEffect, useRef, useState } from 'react'
import { geocode, geoIsFresh, geoQuery, loadHome, saveHome, travel, type Home, type Travel } from './geo'
import type { Application, Geo } from './types'

/** Pause between two geocoding requests, to stay gentle with the public service. */
const GEOCODE_PAUSE_MS = 120
/** Offers whose routes are computed at the same time. */
const PARALLEL_ROUTE_WORKERS = 3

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

/**
 * Places offers on the map (one geocoding per address) and computes routes from the starting address.
 * @param applications - All applications.
 * @param onGeo - Called to save a new position (or null to clear it) for an application id.
 * @returns The starting address and its setter, routes by application id, pending geocodings and ids not found.
 */
export function useTravel(applications: Application[], onGeo: (id: string, geo: Geo | null) => void) {
  const [home, setHome] = useState<Home>(loadHome)
  const [homeStatus, setHomeStatus] = useState('')
  const [pendingGeocodes, setPendingGeocodes] = useState(0)
  const [travels, setTravels] = useState<Record<string, TravelInfo>>({})
  const failedQueries = useRef(new Set<string>())
  const [notFound, setNotFound] = useState<Set<string>>(new Set())

  // Geocodes offers whose address changed or was never placed.
  useEffect(() => {
    let active = true
    const toGeocode = applications.filter(
      (application) => !geoIsFresh(application) && !failedQueries.current.has(geoQuery(application)),
    )
    if (!toGeocode.length) return
    void (async () => {
      setPendingGeocodes(toGeocode.length)
      for (const application of toGeocode) {
        if (!active) return
        const query = geoQuery(application)
        if (!query) {
          if (application.geo) onGeo(application.id, null)
        } else {
          try {
            const position = await geocode(query)
            if (!active) return
            if (position) {
              onGeo(application.id, position)
            } else {
              failedQueries.current.add(query)
              setNotFound((ids) => new Set(ids).add(application.id))
            }
          } catch {
            failedQueries.current.add(query)
          }
          await wait(GEOCODE_PAUSE_MS)
        }
        setPendingGeocodes((count) => Math.max(0, count - 1))
      }
    })()
    return () => {
      active = false
    }
  }, [applications, onGeo])

  // Computes car and walking routes from the starting address.
  useEffect(() => {
    const start = home.geo
    if (!start) return
    let active = true
    const placed = applications.filter((application) => application.geo && geoIsFresh(application))

    /**
     * Computes and stores the car and walking routes to one offer.
     * @param application - Placed offer.
     */
    const computeRoutes = async (application: Application) => {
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
      if (active) setTravels((current) => ({ ...current, [application.id]: info }))
    }

    const queue = [...placed]
    /** Computes routes for queued offers, one at a time, until the queue is empty. */
    const runWorker = async () => {
      for (let next = queue.shift(); next && active; next = queue.shift()) await computeRoutes(next)
    }
    void Promise.all(Array.from({ length: PARALLEL_ROUTE_WORKERS }, runWorker))
    return () => {
      active = false
    }
  }, [applications, home.geo])

  /**
   * Geocodes and saves the starting address (an empty address clears it).
   * @param address - Address typed by the user.
   */
  const setHomeAddress = useCallback(async (address: string) => {
    const trimmed = address.trim()
    if (!trimmed) {
      const cleared = { address: '', geo: null }
      saveHome(cleared)
      setHome(cleared)
      setTravels({})
      setHomeStatus('')
      return
    }
    setHomeStatus('Recherche de l’adresse…')
    try {
      const position = await geocode(trimmed)
      if (!position) {
        setHomeStatus(
          'Adresse introuvable : vérifie-la (numéro, rue, code postal, ville). Seules les adresses en France sont prises en charge.',
        )
        return
      }
      const updated = { address: trimmed, geo: position }
      saveHome(updated)
      setHome(updated)
      setTravels({})
      setHomeStatus(`✓ ${position.label}`)
    } catch (error) {
      setHomeStatus((error as Error).message)
    }
  }, [])

  return { home, homeStatus, setHomeAddress, travels, geocoding: pendingGeocodes, notFound }
}
