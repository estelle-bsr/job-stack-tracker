import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  formatMinutes,
  geoIsFresh,
  geoQuery,
  MAX_WALKING_MINUTES_SHOWN,
  PRECISION_LABEL,
  straightLineDistanceKm,
  transitLink,
} from '../lib/geo'
import { statusColor, statusColorStyle, statusLabel, type Application, type Geo } from '../lib/types'
import { useTravel, type TravelInfo } from '../lib/useTravel'

interface Props {
  apps: Application[]
  /** Saves the computed position of an offer. */
  onGeo: (id: string, geo: Geo | null) => void
  onEdit: (application: Application) => void
}

/** "Plan IGN" base map (Géoplateforme, free, no key). */
const TILE_URL =
  'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'
const TILE_ATTRIBUTION = '© IGN – Géoplateforme'
const TILE_MAX_ZOOM = 19
const FRANCE_CENTER: L.LatLngTuple = [46.6, 2.4]
const FRANCE_ZOOM = 6
const SINGLE_POINT_ZOOM = 12
const FOCUS_ZOOM = 13
const FIT_PADDING_PX = 40
/** Offers placed by city only are drawn as a dashed circle of this radius. */
const CITY_CIRCLE_RADIUS_M = 1500
const MARKER_RADIUS_PX = 9
const MARKER_BORDER_PX = 2
const MARKER_BORDER_COLOR = '#ffffff'
const CITY_CIRCLE_DASH = '6 6'
const CITY_CIRCLE_FILL_OPACITY = 0.12
const HOME_ICON_SIZE_PX = 28
/** Offers without a route are listed last, ordered by straight-line distance. */
const NO_ROUTE_SORT_OFFSET = 1_000_000

/**
 * Creates a DOM element with optional class and text (popups are built without HTML strings).
 * @param tag - Element name.
 * @param className - CSS class.
 * @param text - Text content.
 * @returns The element.
 */
function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag)
  if (className) created.className = className
  if (text) created.textContent = text
  return created
}

/**
 * Builds the popup of an offer marker.
 * @param application - The offer.
 * @param position - Its position.
 * @param home - Starting address position, if set.
 * @param travelInfo - Computed routes, if any.
 * @returns The popup content.
 */
function offerPopup(
  application: Application,
  position: Geo,
  home: Geo | null,
  travelInfo: TravelInfo | undefined,
): HTMLElement {
  const popup = element('div')
  popup.append(
    element('strong', undefined, application.company),
    element('div', undefined, application.position),
    element('div', 'muted-small', `${statusLabel(application.status)} · ${application.contract}`),
    element('div', undefined, `📍 ${position.label} (${PRECISION_LABEL[position.precision]})`),
  )
  if (home) {
    if (travelInfo?.car)
      popup.append(element('div', undefined, `🚗 ${formatMinutes(travelInfo.car.minutes)} (${travelInfo.car.km} km)`))
    if (travelInfo?.pedestrian && travelInfo.pedestrian.minutes <= MAX_WALKING_MINUTES_SHOWN) {
      popup.append(element('div', undefined, `🚶 ${formatMinutes(travelInfo.pedestrian.minutes)}`))
    }
    const transit = element('a', undefined, '🚆 Transports en commun ↗')
    transit.href = transitLink(home, position)
    transit.target = '_blank'
    transit.rel = 'noreferrer'
    popup.append(element('div'), transit)
  } else {
    popup.append(element('em', undefined, 'Indiquez votre adresse de départ pour voir le trajet.'))
  }
  const editButton = element('button', 'btn tiny', 'Voir la fiche')
  editButton.dataset.edit = application.id
  popup.append(element('div'), editButton)
  return popup
}

/**
 * Marker of the starting address.
 * @param home - Its position.
 * @returns The marker, with its popup.
 */
function homeMarker(home: Geo): L.Marker {
  const homePopup = element('div')
  homePopup.append(element('strong', undefined, 'Mon adresse de départ'), element('div', undefined, home.label))
  return L.marker([home.lat, home.lon], {
    icon: L.divIcon({
      className: 'home-pin',
      html: '🏠',
      iconSize: [HOME_ICON_SIZE_PX, HOME_ICON_SIZE_PX],
      iconAnchor: [HOME_ICON_SIZE_PX / 2, HOME_ICON_SIZE_PX / 2],
    }),
    title: 'Mon adresse de départ',
  }).bindPopup(homePopup)
}

/**
 * Marker of an offer: a dot in the status color, or a dashed circle when only the city is known.
 * @param position - Position of the offer.
 * @param color - Status color.
 * @returns The marker.
 */
function offerMarker(position: Geo, color: string): L.Layer {
  if (position.precision === 'city') {
    return L.circle([position.lat, position.lon], {
      radius: CITY_CIRCLE_RADIUS_M,
      color,
      weight: MARKER_BORDER_PX,
      dashArray: CITY_CIRCLE_DASH,
      fillOpacity: CITY_CIRCLE_FILL_OPACITY,
    })
  }
  return L.circleMarker([position.lat, position.lon], {
    radius: MARKER_RADIUS_PX,
    color: MARKER_BORDER_COLOR,
    weight: MARKER_BORDER_PX,
    fillColor: color,
    fillOpacity: 1,
  })
}

/**
 * Zooms the map so that every point is visible.
 * @param map - The map.
 * @param points - Positions shown.
 */
function fitToPoints(map: L.Map, points: L.LatLngTuple[]) {
  if (points.length === 1) map.setView(points[0], SINGLE_POINT_ZOOM)
  else if (points.length > 1) {
    map.fitBounds(L.latLngBounds(points), { padding: [FIT_PADDING_PX, FIT_PADDING_PX], maxZoom: FOCUS_ZOOM })
  }
}

/**
 * Creates the map once, and opens an application when "Voir la fiche" is clicked in a popup.
 * @param apps - All applications.
 * @param onEdit - Opens an application's form.
 * @returns The map container ref, the map and the layer holding the markers.
 */
function useLeafletMap(apps: Application[], onEdit: (application: Application) => void) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markerLayer = useRef<L.LayerGroup | null>(null)
  const onEditRef = useRef(onEdit)
  const applicationsRef = useRef(apps)
  useEffect(() => {
    onEditRef.current = onEdit
    applicationsRef.current = apps
  }, [onEdit, apps])

  useEffect(() => {
    const container = mapContainer.current
    if (!container || map.current) return
    const createdMap = L.map(container, { zoomControl: true }).setView(FRANCE_CENTER, FRANCE_ZOOM)
    L.tileLayer(TILE_URL, { maxZoom: TILE_MAX_ZOOM, attribution: TILE_ATTRIBUTION }).addTo(createdMap)
    markerLayer.current = L.layerGroup().addTo(createdMap)
    map.current = createdMap
    /**
     * Opens the application whose "Voir la fiche" button was clicked in a popup.
     * @param event - Click inside the map.
     */
    const openFromPopup = (event: MouseEvent) => {
      const id = (event.target as HTMLElement).closest<HTMLElement>('[data-edit]')?.dataset.edit
      const application = id ? applicationsRef.current.find((candidate) => candidate.id === id) : undefined
      if (application) onEditRef.current(application)
    }
    container.addEventListener('click', openFromPopup)
    return () => {
      container.removeEventListener('click', openFromPopup)
      createdMap.remove()
      map.current = null
    }
  }, [])

  return { mapContainer, map, markerLayer }
}

/**
 * Draws the starting address and the placed offers, and lets the list focus on one of them.
 * @param leaflet - The map, from useLeafletMap.
 * @param placed - Offers with a position.
 * @param travels - Routes by application id.
 * @param home - Starting address position, if set.
 * @returns A function that centers the map on an offer and opens its popup.
 */
function useMarkers(
  leaflet: ReturnType<typeof useLeafletMap>,
  placed: Application[],
  travels: Record<string, TravelInfo>,
  home: Geo | null,
) {
  const { map, markerLayer } = leaflet
  const markers = useRef(new Map<string, L.Layer>())
  useEffect(() => {
    const currentMap = map.current
    const layer = markerLayer.current
    if (!currentMap || !layer) return
    layer.clearLayers()
    markers.current.clear()
    const points: L.LatLngTuple[] = []
    if (home) {
      homeMarker(home).addTo(layer)
      points.push([home.lat, home.lon])
    }
    for (const application of placed) {
      const position = application.geo as Geo
      const marker = offerMarker(position, statusColor(application.status))
      marker.bindPopup(offerPopup(application, position, home, travels[application.id])).addTo(layer)
      markers.current.set(application.id, marker)
      points.push([position.lat, position.lon])
    }
    fitToPoints(currentMap, points)
  }, [map, markerLayer, placed, travels, home])

  return useCallback(
    (application: Application) => {
      const marker = markers.current.get(application.id)
      if (!marker || !application.geo) return
      map.current?.setView([application.geo.lat, application.geo.lon], FOCUS_ZOOM)
      marker.openPopup()
    },
    [map],
  )
}

/**
 * Starting address form.
 * @param props - Current address, status message and setter.
 * @param props.address - Saved address.
 * @param props.status - Result of the last search.
 * @param props.onSubmit - Geocodes and saves an address.
 * @returns The form.
 */
function HomeAddressForm({
  address,
  status,
  onSubmit,
}: {
  address: string
  status: string
  onSubmit: (address: string) => void
}) {
  const [homeInput, setHomeInput] = useState(address)
  return (
    <form
      className="field"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(homeInput)
      }}
    >
      <span>
        Mon adresse de départ <span className="muted-small">(domicile, école…)</span>
      </span>
      <span className="key-row">
        <input
          value={homeInput}
          placeholder="ex. 5 place Bellecour, 69002 Lyon"
          onChange={(event) => setHomeInput(event.target.value)}
        />
        <button className="btn" type="submit">
          OK
        </button>
      </span>
      {status && <span className="hint">{status}</span>}
      <span className="muted-small">
        Enregistrée uniquement dans ce navigateur. Pour placer les adresses et calculer les trajets, elles sont envoyées
        au service public et gratuit de l'IGN.
      </span>
    </form>
  )
}

/**
 * @param hasHome - True if a starting address is set.
 * @param travelInfo - Routes to the offer, if computed.
 * @returns The car time, "—" when unavailable, "…" while computing, or nothing without a starting address.
 */
function carTimeLabel(hasHome: boolean, travelInfo: TravelInfo | undefined): string {
  if (!hasHome) return ''
  if (travelInfo?.car) return `🚗 ${formatMinutes(travelInfo.car.minutes)}`
  return travelInfo?.error ? '—' : '…'
}

/**
 * One offer of the side list; a click shows it on the map.
 * @param props - The offer, its routes and the focus action.
 * @param props.application - Placed offer.
 * @param props.travelInfo - Its routes, if computed.
 * @param props.hasHome - True if a starting address is set.
 * @param props.onFocus - Shows it on the map.
 * @returns The list item.
 */
function MapListItem({
  application,
  travelInfo,
  hasHome,
  onFocus,
}: {
  application: Application
  travelInfo: TravelInfo | undefined
  hasHome: boolean
  onFocus: () => void
}) {
  const position = application.geo as Geo
  return (
    <li>
      <button className="map-item" onClick={onFocus}>
        <span className="dot" style={statusColorStyle(application.status)} />
        <span className="map-item-main">
          <strong>{application.company}</strong> <span className="muted-small">{application.position}</span>
          <span className="muted-small">
            📍 {position.precision === 'city' ? `${position.label} (ville seulement)` : position.label}
          </span>
        </span>
        <span className="map-item-trip">
          {carTimeLabel(hasHome, travelInfo)}
          {travelInfo?.pedestrian && travelInfo.pedestrian.minutes <= MAX_WALKING_MINUTES_SHOWN ? (
            <small>🚶 {formatMinutes(travelInfo.pedestrian.minutes)}</small>
          ) : null}
        </span>
      </button>
    </li>
  )
}

/**
 * @param application - Offer that is not on the map.
 * @param notFound - Ids of offers whose address was not found.
 * @returns Why the offer is not on the map.
 */
function unplacedReason(application: Application, notFound: Set<string>): string {
  const query = geoQuery(application)
  if (!query) return 'aucune adresse ni ville (ou télétravail complet)'
  return notFound.has(application.id) ? `« ${query} » introuvable` : 'en cours…'
}

/**
 * Offers that are not on the map, and why.
 * @param props - The offers, the ids not found and the edit action.
 * @param props.unplaced - Offers without a position.
 * @param props.notFound - Ids of offers whose address was not found.
 * @param props.onEdit - Opens an offer's form.
 * @returns The folded list, or nothing.
 */
function UnplacedList({
  unplaced,
  notFound,
  onEdit,
}: {
  unplaced: Application[]
  notFound: Set<string>
  onEdit: Props['onEdit']
}) {
  if (!unplaced.length) return null
  return (
    <details className="explain">
      <summary>Pas sur la carte ({unplaced.length})</summary>
      <p className="muted-small">
        Une offre n'est placée que si l'annonce indique une adresse ou une ville — rien n'est deviné. Ajoutez l'adresse
        dans la fiche si vous la connaissez.
      </p>
      <ul className="map-missing">
        {unplaced.map((application) => (
          <li key={application.id}>
            <button className="link-btn" onClick={() => onEdit(application)}>
              {application.company} — {application.position}
            </button>{' '}
            <span className="muted-small">{unplacedReason(application, notFound)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/**
 * Sorts placed offers by car travel time; offers without a route come last, nearest first.
 * @param placed - Offers with a position.
 * @param travels - Routes by application id.
 * @param home - Starting address position, if set.
 * @returns A sorted copy.
 */
function sortByTravelTime(placed: Application[], travels: Record<string, TravelInfo>, home: Geo | null): Application[] {
  /**
   * @param application - Placed offer.
   * @returns Car travel time, or a large value plus the distance when no route is known yet.
   */
  const sortValue = (application: Application) =>
    travels[application.id]?.car?.minutes ??
    NO_ROUTE_SORT_OFFSET + (home ? straightLineDistanceKm(home, application.geo as Geo) : 0)
  return [...placed].sort((first, second) => sortValue(first) - sortValue(second))
}

/**
 * The map and its legend.
 * @param props - Where Leaflet draws the map.
 * @param props.containerRef - Element the map is drawn in.
 * @returns The map panel.
 */
function MapPanel({ containerRef }: { containerRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="panel map-panel">
      <div ref={containerRef} className="map" />
      <p className="muted-small map-legend">
        ● position exacte · ◌ cercle pointillé : seule la ville est connue · couleur = statut · temps de trajet calculés
        par l'IGN (voiture, à pied) ; transports en commun via Google Maps.
      </p>
    </div>
  )
}

/**
 * Map page: offers placed from their address, routes from the starting address.
 * @param props - Applications and actions.
 * @returns The side list and the map.
 */
export default function MapView({ apps, onGeo, onEdit }: Props) {
  const { home, homeStatus, setHomeAddress, travels, geocoding, notFound } = useTravel(apps, onGeo)
  const placed = useMemo(() => apps.filter((application) => application.geo && geoIsFresh(application)), [apps])
  const sorted = useMemo(() => sortByTravelTime(placed, travels, home.geo), [placed, travels, home.geo])
  const leaflet = useLeafletMap(apps, onEdit)
  const focusOn = useMarkers(leaflet, placed, travels, home.geo)

  return (
    <div className="map-layout">
      <aside className="panel map-side">
        <HomeAddressForm
          address={home.address}
          status={homeStatus}
          onSubmit={(address) => void setHomeAddress(address)}
        />
        {geocoding > 0 && <p className="hint">Placement des offres sur la carte… ({geocoding})</p>}
        <h3>Offres sur la carte ({placed.length})</h3>
        <ul className="map-list">
          {sorted.map((application) => (
            <MapListItem
              key={application.id}
              application={application}
              travelInfo={travels[application.id]}
              hasHome={!!home.geo}
              onFocus={() => focusOn(application)}
            />
          ))}
        </ul>
        <UnplacedList
          unplaced={apps.filter((application) => !placed.includes(application))}
          notFound={notFound}
          onEdit={onEdit}
        />
      </aside>
      <MapPanel containerRef={leaflet.mapContainer} />
    </div>
  )
}
