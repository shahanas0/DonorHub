import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { DonorMatch, NearbyBloodBank } from '../types/donorhub.ts';

interface DonorMapProps {
  centerLat: number;
  centerLng: number;
  donors: DonorMatch[];
}

export const DonorMap: React.FC<DonorMapProps> = ({ centerLat, centerLng, donors }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const searchPin = L.circleMarker([centerLat, centerLng], {
      radius: 8,
      color: '#0F172A',
      weight: 2.5,
      fillColor: '#0F172A',
      fillOpacity: 0.9,
    }).bindPopup('<strong>Search Origin</strong><br/>Your confirmed location');
    searchPin.addTo(layer);

    const bounds = L.latLngBounds([[centerLat, centerLng]]);

    donors.forEach((d, idx) => {
      // Approximate zone circle (~500m radius) protecting exact donor address
      L.circle([d.approximateLat, d.approximateLng], {
        radius: 450,
        color: '#B91C1C',
        weight: 1,
        fillColor: '#DC2626',
        fillOpacity: 0.14,
      })
        .bindPopup(
          `<strong>#${idx + 1} ${d.displayName}</strong><br/>Blood Group: ${d.bloodGroup}<br/>Area: ${d.locality}, ${d.city}<br/>Approx. Distance: ${d.distanceKm} km`,
        )
        .addTo(layer);

      L.circleMarker([d.approximateLat, d.approximateLng], {
        radius: 5,
        color: '#991B1B',
        weight: 2,
        fillColor: '#DC2626',
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>#${idx + 1} ${d.displayName}</strong><br/>${d.bloodGroup} · ${d.distanceKm} km`,
        )
        .addTo(layer);

      bounds.extend([d.approximateLat, d.approximateLng]);
    });

    if (donors.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else {
      map.setView([centerLat, centerLng], 12);
    }
  }, [centerLat, centerLng, donors]);

  return (
    <div
      ref={containerRef}
      className="w-full h-64 sm:h-80 rounded-xl border border-slate-200 dark:border-[#2C2727] overflow-hidden bg-slate-100 dark:bg-[#171515]"
    />
  );
};

interface BloodBankMapProps {
  centerLat?: number;
  centerLng?: number;
  banks: NearbyBloodBank[];
}

export const BloodBankMap: React.FC<BloodBankMapProps> = ({ centerLat, centerLng, banks }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [centerLat ?? 1.312, centerLng ?? 103.842],
      zoom: 12,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = L.latLngBounds([]);

    if (centerLat !== undefined && centerLng !== undefined) {
      L.circleMarker([centerLat, centerLng], {
        radius: 8,
        color: '#0F172A',
        weight: 2.5,
        fillColor: '#0F172A',
        fillOpacity: 0.9,
      })
        .bindPopup('<strong>Your Location</strong>')
        .addTo(layer);
      bounds.extend([centerLat, centerLng]);
    }

    banks.forEach((b) => {
      L.circleMarker([b.latitude, b.longitude], {
        radius: 8,
        color: b.isVerified ? '#0F766E' : '#B45309',
        weight: 2.5,
        fillColor: b.isVerified ? '#14B8A6' : '#F59E0B',
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>${b.name}</strong><br/>Status: ${b.verificationStatus}<br/>Reported Units: ${b.totalReportedUnits}<br/>Hours: ${b.operatingHours}`,
        )
        .addTo(layer);
      bounds.extend([b.latitude, b.longitude]);
    });

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [centerLat, centerLng, banks]);

  return (
    <div
      ref={containerRef}
      className="w-full h-64 sm:h-80 rounded-xl border border-slate-200 dark:border-[#2C2727] overflow-hidden bg-slate-100 dark:bg-[#171515]"
    />
  );
};
