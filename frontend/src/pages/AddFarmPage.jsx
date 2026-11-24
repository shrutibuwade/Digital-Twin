import { useState } from 'react'
import {
  CircleMarker,
  LayersControl,
  MapContainer,
  Polygon,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { hectaresToAcres, polygonAreaHectares } from '../utils/geo'

// Centre of Madhya Pradesh (starting view only)
const START_POSITION = [23.25, 77.4]
const START_ZOOM = 7
const MIN_CORNERS = 3

function ClickToAddCorner({ onAdd }) {
  useMapEvents({
    click(event) {
      onAdd([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

function FlyToPlace({ target }) {
  const map = useMap()
  if (target) {
    map.flyTo(target, 15)
  }
  return null
}

export default function AddFarmPage() {
  const [corners, setCorners] = useState([])
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState(null)
  const [searchMessage, setSearchMessage] = useState('')
    const [farmName, setFarmName] = useState('')
  const [saveMessage, setSaveMessage] = useState('')

  function addCorner(point) {
    setCorners((current) => [...current, point])
  }

  function undoCorner() {
    setCorners((current) => current.slice(0, -1))
  }

  function clearCorners() {
    setCorners([])
  }

  async function handleSearch(event) {
    event.preventDefault()
    if (!query.trim()) return
    setSearchMessage('Searching...')
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`
      const response = await fetch(url)
      const results = await response.json()
      if (results.length === 0) {
        setSearchMessage('Place not found. Try a nearby town name.')
        return
      }
      setTarget([parseFloat(results[0].lat), parseFloat(results[0].lon)])
      setSearchMessage(results[0].display_name)
    } catch {
      setSearchMessage('Search failed. Check your internet connection.')
    }
  }


    async function handleSave() {
    if (!farmName.trim()) {
      setSaveMessage('Please give your farm a name.')
      return
    }
    if (corners.length < MIN_CORNERS) {
      setSaveMessage('Draw at least 3 corners first.')
      return
    }
    setSaveMessage('Saving...')
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/farms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: farmName, corners }),
      })
      const data = await response.json()
      if (response.ok) {
        setSaveMessage(`Farm saved. Area calculated by the server: ${data.areaHectares} hectares.`)
        setCorners([])
        setFarmName('')
      } else {
        setSaveMessage(data.error || 'Could not save the farm')
      }
    } catch {
      setSaveMessage('Cannot reach the server. Is Java running?')
    }
  }

  const areaHectares = polygonAreaHectares(corners)
  const areaAcres = hectaresToAcres(areaHectares)

  return (
    <main className="min-h-screen p-6">
      <h1 className="mb-1 text-2xl font-bold text-leaf-900">Add a farm</h1>
      <p className="mb-4 text-soil-600">
        Search your village, zoom to your farm, then click on each corner of its boundary.
      </p>

      <form onSubmit={handleSearch} className="mb-3 flex items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search village, town or city"
          className="w-72 rounded border border-soil-600 p-2"
        />
        <button
          type="submit"
          className="rounded bg-leaf-600 px-3 py-2 text-sm font-semibold text-white hover:bg-leaf-700"
        >
          Search
        </button>
        <span className="text-sm text-soil-600">{searchMessage}</span>
      </form>

      <div className="mb-3 flex items-center gap-3">
        <button
          onClick={undoCorner}
          disabled={corners.length === 0}
          className="rounded bg-wheat-500 px-3 py-1 text-sm font-semibold text-soil-800 disabled:opacity-40"
        >
          Undo last corner
        </button>
        <button
          onClick={clearCorners}
          disabled={corners.length === 0}
          className="rounded bg-soil-100 px-3 py-1 text-sm font-semibold text-soil-800 disabled:opacity-40"
        >
          Clear
        </button>
        <span className="text-sm text-soil-600">
          Corners: {corners.length}
          {corners.length > 0 && corners.length < MIN_CORNERS && ` (need at least ${MIN_CORNERS})`}
        </span>
      </div>

            {corners.length >= MIN_CORNERS && (
        <p className="mb-3 rounded bg-leaf-100 p-2 text-sm font-semibold text-leaf-900">
          Area: {areaHectares.toFixed(2)} hectares ({areaAcres.toFixed(2)} acres)
        </p>
      )}

            <div className="mb-3 flex items-center gap-3">
        <input
          value={farmName}
          onChange={(e) => setFarmName(e.target.value)}
          placeholder="Farm name, e.g. North field"
          maxLength={100}
          className="w-72 rounded border border-soil-600 p-2"
        />
        <button
          onClick={handleSave}
          className="rounded bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700"
        >
          Save farm
        </button>
        <span className="text-sm text-soil-600">{saveMessage}</span>
      </div>

      <MapContainer
        center={START_POSITION}
        zoom={START_ZOOM}
        className="h-[70vh] w-full rounded-xl shadow"
      >
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Satellite photo">
            <TileLayer
              attribution="Imagery &copy; Esri, Maxar, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Road map">
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>
          <LayersControl.Overlay checked name="Place names">
            <TileLayer
              attribution="Labels &copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </LayersControl.Overlay>
        </LayersControl>

        <ClickToAddCorner onAdd={addCorner} />
        <FlyToPlace target={target} />

        {corners.length >= MIN_CORNERS && (
          <Polygon
            positions={corners}
            pathOptions={{ color: '#12703b', fillColor: '#22a85a', fillOpacity: 0.3 }}
          />
        )}
        {corners.length > 0 && corners.length < MIN_CORNERS && (
          <Polyline positions={corners} pathOptions={{ color: '#12703b' }} />
        )}
        {corners.map((corner, index) => (
          <CircleMarker
            key={index}
            center={corner}
            radius={5}
            pathOptions={{ color: '#d97706', fillColor: '#fbbf24', fillOpacity: 1 }}
          />
        ))}
      </MapContainer>
    </main>
  )
}