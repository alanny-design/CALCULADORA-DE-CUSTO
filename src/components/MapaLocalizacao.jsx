import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const lojaIcon = new L.Icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [20, 33],
  iconAnchor: [10, 33],
  className: "opacity-75",
});

function CliqueNoMapa({ onSelecionar }) {
  useMapEvents({
    click(e) {
      onSelecionar(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recentralizar({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [map, lat, lng]);
  return null;
}

export default function MapaLocalizacao({ lat, lng, raioKm, onSelecionar, lojas = [] }) {
  const centro = useMemo(() => [lat, lng], [lat, lng]);

  return (
    <MapContainer
      center={centro}
      zoom={13}
      scrollWheelZoom
      style={{ height: "260px", width: "100%" }}
    >
      <Recentralizar lat={lat} lng={lng} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />
      <CliqueNoMapa onSelecionar={onSelecionar} />
      <Marker
        position={centro}
        draggable
        eventHandlers={{
          dragend: (e) => {
            const p = e.target.getLatLng();
            onSelecionar(p.lat, p.lng);
          },
        }}
      />
      <Circle center={centro} radius={raioKm * 1000} pathOptions={{ color: "#ff6b35", fillOpacity: 0.06 }} />
      {lojas.map((l) => (
        <Marker key={l.id} position={[l.lat, l.lng]} icon={lojaIcon} />
      ))}
    </MapContainer>
  );
}
