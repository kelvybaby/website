// The globe orders places by longitude. The first photo is the cover.
export const sample = true;
export interface Place {
  city: string;
  country: string;
  lat: number;
  lon: number;
  photos: [number, ...number[]];
}
export const places: Place[] = [
  { city: 'San Francisco', country: 'USA', lat: 37.77, lon: -122.42, photos: [16, 15] },
  { city: 'New York', country: 'USA', lat: 40.71, lon: -74.01, photos: [13, 12, 25] },
  { city: 'Paris', country: 'France', lat: 48.86, lon: 2.35, photos: [7, 8, 9] },
  { city: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, photos: [28, 29] },
  { city: 'Bangkok', country: 'Thailand', lat: 13.76, lon: 100.5, photos: [31, 30] },
  { city: 'Hong Kong', country: 'China', lat: 22.32, lon: 114.17, photos: [32] },
  { city: 'Tokyo', country: 'Japan', lat: 35.68, lon: 139.69, photos: [1, 36, 3, 2] },
  { city: 'Seoul', country: 'South Korea', lat: 37.57, lon: 126.98, photos: [20] },
  { city: 'Singapore', country: 'Singapore', lat: 1.29, lon: 103.85, photos: [22, 23] },
  { city: 'Sydney', country: 'Australia', lat: -33.87, lon: 151.21, photos: [18, 17] },
];
export const startCity = 'Tokyo';
places.sort((a, b) => a.lon - b.lon);
export const count = places.length;
export const path = (id: number, preview = false) =>
  import.meta.env.BASE_URL + (preview ? 'thumbs/' : 'photos/') + id + '.webp';
export const nameOf = (p: Place) => (p.city === p.country ? p.city : p.city + ', ' + p.country);
