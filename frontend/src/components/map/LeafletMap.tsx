import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export function LeafletMap({
  lat,
  lng,
  providerLat,
  providerLng,
  onSelectLocation,
  heightClass = 'h-64',
}: {
  lat: number;
  lng: number;
  providerLat?: number;
  providerLng?: number;
  onSelectLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    // Skip full Leaflet canvas initialization in jsdom test environment
    if (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom')) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const customerMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: '#22d3ee',
      fillColor: '#06b6d4',
      fillOpacity: 0.9,
      weight: 2,
    })
      .addTo(map)
      .bindPopup('Customer Location');

    if (providerLat !== undefined && providerLng !== undefined) {
      L.circleMarker([providerLat, providerLng], {
        radius: 8,
        color: '#3b82f6',
        fillColor: '#2563eb',
        fillOpacity: 0.9,
        weight: 2,
      })
        .addTo(map)
        .bindPopup('DEMO Provider (not real)');

      L.polyline(
        [
          [providerLat, providerLng],
          [lat, lng],
        ],
        { color: '#22d3ee', weight: 3, dashArray: '6 6' }
      ).addTo(map);
    }

    if (onSelectLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        customerMarker.setLatLng(e.latlng);
        onSelectLocation(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
    }

    mapRef.current = map;
    markerRef.current = customerMarker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      aria-label="OpenStreetMap interactive map"
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-white/10 bg-[#050A19]`}
    />
  );
}
