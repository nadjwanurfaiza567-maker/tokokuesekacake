import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Polygon, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

const TOBOALI_FALLBACK = [-3.0118, 106.4572];
const ZONE_COLORS = ['#b86d67', '#5f8c79', '#9c78a9', '#cb8f42', '#617eaa', '#c06e8a'];

function FitMap({ stores, zones, selectedLocation }) {
  const map = useMap();
  const points = useMemo(() => {
    const all = [];
    for (const store of stores) {
      const coords = store.location && store.location.coordinates;
      if (coords) all.push([coords[1], coords[0]]);
    }
    if (selectedLocation) all.push([selectedLocation.lat, selectedLocation.lng]);
    return all;
  }, [stores, selectedLocation]);

  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [35, 35], maxZoom: 14 });
    else if (points.length === 1) map.setView(points[0], 14);
  }, [map, points, zones]);

  return null;
}

function LocationPicker({ selectedLocation, onLocationSelect }) {
  useMapEvents({
    click(event) {
      if (onLocationSelect) onLocationSelect({ lat: event.latlng.lat, lng: event.latlng.lng });
    }
  });
  return selectedLocation ? (
    <CircleMarker center={[selectedLocation.lat, selectedLocation.lng]} radius={9} pathOptions={{ color: '#b86d67', fillColor: '#b86d67', fillOpacity: 0.9 }}>
      <Popup>Lokasi pengantaran pilihan</Popup>
    </CircleMarker>
  ) : null;
}

export default function MapView({ stores = [], zones = [], selectedLocation, onLocationSelect, allowedBounds, className = '' }) {
  const center = stores[0] && stores[0].location
    ? [stores[0].location.coordinates[1], stores[0].location.coordinates[0]]
    : TOBOALI_FALLBACK;
  return (
    <div className={`map-frame ${className}`}>
      <MapContainer center={center} zoom={13} scrollWheelZoom={false} maxBounds={allowedBounds} maxBoundsViscosity={allowedBounds ? 1 : undefined} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {stores.map((store) => store.location && (
          <CircleMarker
            key={store.id}
            center={[store.location.coordinates[1], store.location.coordinates[0]]}
            radius={10}
            pathOptions={{ color: '#573b32', fillColor: '#b86d67', fillOpacity: 1 }}
          >
            <Popup><strong>{store.name}</strong><br />{store.address}</Popup>
          </CircleMarker>
        ))}
        {zones.map((zone, index) => zone.area && (
          <Polygon
            key={zone.id}
            positions={zone.area.coordinates.map((ring) => ring.map(([lng, lat]) => [lat, lng]))}
            pathOptions={{
              color: ZONE_COLORS[index % ZONE_COLORS.length],
              fillColor: ZONE_COLORS[index % ZONE_COLORS.length],
              fillOpacity: 0.2
            }}
          >
            <Popup>{zone.name} · ongkir {Number(zone.deliveryFee).toLocaleString('id-ID')}</Popup>
          </Polygon>
        ))}
        <LocationPicker selectedLocation={selectedLocation} onLocationSelect={onLocationSelect} />
        <FitMap stores={stores} zones={zones} selectedLocation={selectedLocation} />
      </MapContainer>
    </div>
  );
}
