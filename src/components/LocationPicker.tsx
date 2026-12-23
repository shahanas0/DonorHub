import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CheckCircle2, Crosshair, MapPin, AlertCircle } from 'lucide-react';
import type { LocationData } from '../types/donorhub.ts';

interface LocationPickerProps {
  value: LocationData;
  confirmed: boolean;
  onChange: (next: LocationData) => void;
  onConfirmChange: (confirmed: boolean) => void;
  compact?: boolean;
  viewportFit?: boolean;
  label?: string;
  autoDetect?: boolean;
}

const REGION_PRESETS: Array<{ label: string; data: LocationData }> = [
  {
    label: 'Outram / Central Metro',
    data: {
      country: 'Singapore',
      state: 'Central Region',
      district: 'Central Metro',
      city: 'Central',
      locality: 'Outram',
      address: '1 Hospital Drive, Outram',
      latitude: 1.2797,
      longitude: 103.8358,
    },
  },
  {
    label: 'Novena Medical Hub',
    data: {
      country: 'Singapore',
      state: 'Central Region',
      district: 'Central Metro',
      city: 'Central',
      locality: 'Novena',
      address: '11 Jalan Tan Tock Seng',
      latitude: 1.3215,
      longitude: 103.8458,
    },
  },
  {
    label: 'Bedok / East Corridor',
    data: {
      country: 'Singapore',
      state: 'East Region',
      district: 'East Medical Corridor',
      city: 'East',
      locality: 'Bedok',
      address: '214 Bedok North Street 1',
      latitude: 1.3266,
      longitude: 103.9324,
    },
  },
  {
    label: 'Jurong / Westwood',
    data: {
      country: 'Singapore',
      state: 'West Region',
      district: 'Westwood District',
      city: 'West',
      locality: 'Jurong East',
      address: '132 Jurong Gateway Road',
      latitude: 1.3341,
      longitude: 103.7397,
    },
  },
];

export const LocationPicker: React.FC<LocationPickerProps> = ({
  value,
  confirmed,
  onChange,
  onConfirmChange,
  compact = false,
  viewportFit = false,
  label = 'Confirmed Geographical Location',
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  const [locating, setLocating] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string>('');
  const [geoError, setGeoError] = useState<string>('');

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat,
        )}&lon=${encodeURIComponent(lng)}`,
      );
      if (!resp.ok) throw new Error('Reverse geocode unavailable');
      const data = await resp.json();
      const addr = data.address || {};
      const locality =
        addr.suburb || addr.neighbourhood || addr.quarter || addr.village || addr.town || value.locality || '';
      const city = addr.city || addr.town || addr.municipality || addr.state_district || value.city || '';
      const district = addr.city_district || addr.county || addr.state_district || city || value.district || '';
      const state = addr.state || addr.region || city || value.state || '';
      const country = addr.country || value.country || '';
      const displayAddress = data.display_name ? String(data.display_name).slice(0, 240) : value.address;

      onChange({
        country,
        state,
        district,
        city,
        locality,
        address: displayAddress,
        latitude: Math.round(lat * 100000) / 100000,
        longitude: Math.round(lng * 100000) / 100000,
      });
      setGeoStatus('Address detected from OpenStreetMap. Please review and confirm below.');
    } catch {
      onChange({
        ...value,
        latitude: Math.round(lat * 100000) / 100000,
        longitude: Math.round(lng * 100000) / 100000,
      });
      setGeoStatus('Coordinates captured. Enter or verify your address fields and confirm below.');
    }
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialLat = value.latitude ?? 1.312;
    const initialLng = value.longitude ?? 103.842;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: value.latitude !== null ? 14 : 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      onConfirmChange(false);
      setGeoError('');
      void reverseGeocode(ev.latlng.lat, ev.latlng.lng);
    });

    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (value.latitude !== null && value.longitude !== null) {
      if (!markerRef.current) {
        markerRef.current = L.circleMarker([value.latitude, value.longitude], {
          radius: 9,
          color: '#991B1B',
          weight: 2.5,
          fillColor: '#DC2626',
          fillOpacity: 0.85,
        }).addTo(map);
      } else {
        markerRef.current.setLatLng([value.latitude, value.longitude]);
      }
      map.setView([value.latitude, value.longitude], Math.max(map.getZoom(), 13));
    }
  }, [value.latitude, value.longitude]);

  const handleBrowserGeolocation = () => {
    setGeoError('');
    setGeoStatus('');
    onConfirmChange(false);

    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable. Please click the map or enter your address manually.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void reverseGeocode(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. Click on the map or choose a quick area / enter your address manually.',
          );
        } else {
          setGeoError('Unable to detect GPS coordinates. Please select a point directly on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const applyPreset = (preset: LocationData) => {
    setGeoError('');
    setGeoStatus('Selected area coordinates loaded. Review details and confirm.');
    onChange(preset);
    onConfirmChange(false);
  };

  const canConfirm =
    value.latitude !== null &&
    value.longitude !== null &&
    value.country.trim().length > 0 &&
    value.city.trim().length > 0 &&
    value.locality.trim().length > 0 &&
    value.address.trim().length > 0;

  return (
    <div
      className={`border border-slate-200 dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] ${
        viewportFit ? 'p-3.5 sm:p-4 space-y-2.5' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4
            className={`${
              viewportFit ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
            } font-semibold text-slate-900 dark:text-[#F4EFEA] flex items-center gap-1.5`}
          >
            <MapPin className="w-4 h-4 text-red-700 dark:text-[#F87171] shrink-0" />
            <span>{label}</span>
          </h4>
          {!viewportFit && (
            <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
              Detect GPS location, click anywhere on the map, or enter address details manually.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleBrowserGeolocation}
          disabled={locating}
          className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-[#8B0D1A] text-white hover:bg-slate-800 dark:hover:bg-[#670626] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewportFit ? 'px-3 py-1.5' : 'px-3.5 py-2'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{locating ? 'Detecting...' : 'Detect My Location'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-500 dark:text-stone-400">Quick area:</span>
        {REGION_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => applyPreset(preset.data)}
            className={`rounded-md border border-slate-200 dark:border-[#302A2A] bg-slate-50 dark:bg-[#201C1C] text-slate-700 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-[#2A2424] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewportFit ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {geoError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <span>{geoError}</span>
        </div>
      )}

      {geoStatus && !geoError && (
        <div className="rounded-lg border border-slate-200 dark:border-[#2C2727] bg-slate-50 dark:bg-[#201C1C] px-3 py-1.5 text-[11px] text-slate-700 dark:text-stone-300 truncate">
          {geoStatus}
        </div>
      )}

      <div
        ref={mapContainerRef}
        className={`w-full rounded-lg border border-slate-200 dark:border-[#2C2727] overflow-hidden ${
          viewportFit ? 'h-28 sm:h-32 xl:h-36' : compact ? 'h-44 sm:h-48' : 'h-52 sm:h-60'
        }`}
      />

      <div className={`grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 ${viewportFit ? 'gap-2' : 'gap-3'}`}>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            Country *
          </label>
          <input
            type="text"
            value={value.country}
            onChange={(e) => {
              onConfirmChange(false);
              onChange({ ...value, country: e.target.value });
            }}
            placeholder="e.g. Singapore"
            className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
              viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
            }`}
          />
        </div>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            State / Region
          </label>
          <input
            type="text"
            value={value.state}
            onChange={(e) => {
              onConfirmChange(false);
              onChange({ ...value, state: e.target.value });
            }}
            placeholder="e.g. Central Region"
            className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
              viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
            }`}
          />
        </div>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            District
          </label>
          <input
            type="text"
            value={value.district}
            onChange={(e) => {
              onConfirmChange(false);
              onChange({ ...value, district: e.target.value });
            }}
            placeholder="e.g. Central Metro"
            className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
              viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
            }`}
          />
        </div>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            City *
          </label>
          <input
            type="text"
            value={value.city}
            onChange={(e) => {
              onConfirmChange(false);
              onChange({ ...value, city: e.target.value });
            }}
            placeholder="e.g. Central"
            className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
              viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
            }`}
          />
        </div>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            Locality / Area *
          </label>
          <input
            type="text"
            value={value.locality}
            onChange={(e) => {
              onConfirmChange(false);
              onChange({ ...value, locality: e.target.value });
            }}
            placeholder="e.g. Tiong Bahru"
            className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
              viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
            }`}
          />
        </div>
        <div>
          <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
            Coordinates
          </label>
          <div
            className={`w-full rounded-lg border border-slate-200 dark:border-[#2C2727] bg-slate-50 dark:bg-[#201C1C] font-mono tabular-nums text-slate-700 dark:text-stone-300 truncate ${
              viewportFit ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
            }`}
          >
            {value.latitude !== null && value.longitude !== null
              ? `${value.latitude.toFixed(4)}, ${value.longitude.toFixed(4)}`
              : 'Click map or GPS'}
          </div>
        </div>
      </div>

      <div>
        <label className={`block font-medium text-slate-700 dark:text-stone-300 ${viewportFit ? 'text-[11px] mb-0.5' : 'text-xs mb-1'}`}>
          Street / Facility Address *
        </label>
        <input
          type="text"
          value={value.address}
          onChange={(e) => {
            onConfirmChange(false);
            onChange({ ...value, address: e.target.value });
          }}
          placeholder="Street address or landmark (kept private for donors)"
          className={`w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 dark:focus:border-[#EF4444] ${
            viewportFit ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        />
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-[#282323] ${viewportFit ? 'pt-1.5' : 'pt-2'}`}>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-stone-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={!canConfirm}
            onChange={(e) => onConfirmChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 dark:border-[#403838] text-red-700 focus:ring-red-700"
          />
          <span>
            I confirm this map pin &amp; address represent my location
            {!canConfirm && ' (fill required fields & coordinates first)'}
          </span>
        </label>

        {confirmed && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Confirmed</span>
          </span>
        )}
      </div>
    </div>
  );
};
