export type UserRole = 'customer' | 'supplier' | 'partner' | 'admin';

export interface DemoProvider {
  id: string;
  name: string;
  distanceKm: number;
  etaMin: string;
  services: string[];
  verified: boolean;
  available: boolean;
  radiusKm: number;
  isDemo: true;
}

export const DEMO_PROVIDERS: DemoProvider[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    name: 'DEMO Fuel Point (not real)',
    distanceKm: 1.4,
    etaMin: '14–20 min',
    services: ['petrol', 'diesel'],
    verified: true,
    available: true,
    radiusKm: 10,
    isDemo: true,
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    name: 'DEMO Roadside Garage (not real)',
    distanceKm: 2.1,
    etaMin: '18–26 min',
    services: ['breakdown', 'tyre', 'battery', 'towing'],
    verified: true,
    available: true,
    radiusKm: 10,
    isDemo: true,
  },
];

export const DEMO_VEHICLES = [
  { id: 'v1', label: 'TS 09 EX 4821', kind: 'Car · Petrol', fuel: 'petrol' },
  { id: 'v2', label: 'TS 07 JB 1904', kind: 'Two-Wheeler · Petrol', fuel: 'petrol' },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ml', label: 'മലയാളം (Malayalam)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
];

export const ADMIN_DEMAND_SERIES = [
  { hour: '06:00', fuel: 18, roadside: 9 },
  { hour: '09:00', fuel: 42, roadside: 21 },
  { hour: '12:00', fuel: 36, roadside: 17 },
  { hour: '15:00', fuel: 29, roadside: 24 },
  { hour: '18:00', fuel: 58, roadside: 31 },
  { hour: '21:00', fuel: 47, roadside: 19 },
];
