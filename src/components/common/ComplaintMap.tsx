import React, { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Complaint } from '../../types';

// Fix default Leaflet marker icon paths in Vite builds
const defaultIcon = L.divIcon({
  className: 'swachtta-map-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#13845B;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const recurringIcon = L.divIcon({
  className: 'swachtta-map-pin-recurring',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#E11D48;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(225,29,72,0.5);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

function ClickHandler({ onSelect }: { onSelect?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (onSelect) onSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  isRecurring?: boolean;
}

interface ComplaintMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  complaints?: Complaint[];
  markers?: MapMarkerItem[];
  selectable?: boolean;
  selectedPosition?: [number, number];
  onSelectPosition?: (lat: number, lng: number) => void;
}

export const ComplaintMap: React.FC<ComplaintMapProps> = ({
  center = [28.6139, 77.209],
  zoom = 13,
  heightClass = 'h-[260px] sm:h-[340px]',
  complaints,
  markers,
  selectable = false,
  selectedPosition,
  onSelectPosition,
}) => {
  const resolvedCenter = selectedPosition ?? center;
  const items: MapMarkerItem[] =
    markers ??
    (complaints ?? []).map((c) => ({
      id: c.id,
      lat: c.lat,
      lng: c.lng,
      title: `${c.code}: ${c.title}`,
      subtitle: `${c.area} • ${c.status}`,
    }));

  return (
    <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 relative z-0`}>
      <MapContainer
        center={resolvedCenter}
        zoom={zoom}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {selectable && selectedPosition && (
          <RecenterMap lat={selectedPosition[0]} lng={selectedPosition[1]} />
        )}
        {selectable && <ClickHandler onSelect={onSelectPosition} />}
        {selectable && selectedPosition && (
          <Marker position={selectedPosition} icon={defaultIcon}>
            <Popup>Selected complaint location</Popup>
          </Marker>
        )}
        {items.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            icon={m.isRecurring ? recurringIcon : defaultIcon}
          >
            <Popup>
              <div className="text-sm">
                <div className="font-semibold text-slate-900">{m.title}</div>
                {m.subtitle && <div className="text-slate-600 mt-0.5">{m.subtitle}</div>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
