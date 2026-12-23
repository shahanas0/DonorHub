const EARTH_RADIUS_KM = 6371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function validateCoordinates(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  const parsedLat = typeof lat === 'number' ? lat : Number(lat);
  const parsedLng = typeof lng === 'number' ? lng : Number(lng);
  if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
    return null;
  }
  if (parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) {
    return null;
  }
  if (parsedLat === 0 && parsedLng === 0) {
    return null;
  }
  return { lat: parsedLat, lng: parsedLng };
}

/**
 * Generates an approximate zone coordinate (~400-700m offset) so exact donor
 * home coordinates are never exposed in discovery results or public maps.
 */
export function approximateDisplayCoords(
  lat: number,
  lng: number,
  seedId: number,
): { approximateLat: number; approximateLng: number } {
  const angle = ((seedId * 137.508) % 360) * (Math.PI / 180);
  const offsetDeg = 0.0045; // ~500m
  return {
    approximateLat: Math.round((lat + Math.sin(angle) * offsetDeg) * 10000) / 10000,
    approximateLng: Math.round((lng + Math.cos(angle) * offsetDeg) * 10000) / 10000,
  };
}

export interface LocationInput {
  country: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  address: string;
  latitude: number;
  longitude: number;
}

export function validateLocationPayload(body: Record<string, unknown>): {
  valid: true;
  data: LocationInput;
} | {
  valid: false;
  error: string;
} {
  const coords = validateCoordinates(body.latitude, body.longitude);
  if (!coords) {
    return {
      valid: false,
      error: 'Confirmed geographical coordinates (latitude & longitude) are required.',
    };
  }
  const country = String(body.country ?? '').trim();
  const state = String(body.state ?? '').trim();
  const district = String(body.district ?? '').trim();
  const city = String(body.city ?? '').trim();
  const locality = String(body.locality ?? '').trim();
  const address = String(body.address ?? '').trim();

  if (!country || !city || !locality || !address) {
    return {
      valid: false,
      error: 'Please confirm country, city, locality, and street/area address before submitting.',
    };
  }

  return {
    valid: true,
    data: {
      country: country.slice(0, 100),
      state: (state || city).slice(0, 100),
      district: (district || city).slice(0, 100),
      city: city.slice(0, 100),
      locality: locality.slice(0, 120),
      address: address.slice(0, 300),
      latitude: coords.lat,
      longitude: coords.lng,
    },
  };
}
