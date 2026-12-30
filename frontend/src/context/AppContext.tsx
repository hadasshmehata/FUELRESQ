import { createContext, ReactNode, useContext, useState } from 'react';
import { LangCode, TRANSLATIONS, TranslationSet } from '../i18n/translations';
import { DEMO_VEHICLES } from '../data/demoData';
import { PortalRole, RoleSession } from '../components/auth/RoleAuthGate';

export interface VehicleItem {
  id: string;
  label: string;
  kind: string;
  fuel: string;
}

export interface ActiveRequest {
  id: string;
  service: string;
  provider: string;
  vehicle: string;
  eta: string;
  paymentMethod?: string;
}

interface AppContextValue {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: TranslationSet;
  showIntro: boolean;
  setShowIntro: (v: boolean) => void;
  sessions: Partial<Record<PortalRole, RoleSession>>;
  loginRole: (role: PortalRole, s: RoleSession) => void;
  logoutRole: (role: PortalRole) => void;
  vehicles: VehicleItem[];
  setVehicles: React.Dispatch<React.SetStateAction<VehicleItem[]>>;
  selectedVehicle: string;
  setSelectedVehicle: (id: string) => void;
  submittedRequest: ActiveRequest | null;
  setSubmittedRequest: (r: ActiveRequest | null) => void;
  customerSession: { email: string; name: string } | null;
  setCustomerSession: (s: { email: string; name: string } | null) => void;
  serviceHistory: ActiveRequest[];
  addServiceHistory: (r: ActiveRequest) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSessions(): Partial<Record<PortalRole, RoleSession>> {
  try {
    const raw = sessionStorage.getItem('fr_role_sessions');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => {
    try {
      const saved = localStorage.getItem('fr_lang') as LangCode | null;
      return saved && saved in TRANSLATIONS ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const setLang = (l: LangCode) => {
    setLangState(l);
    try {
      localStorage.setItem('fr_lang', l);
    } catch {
      // ignore storage errors
    }
  };
  const [showIntro, setShowIntro] = useState(true);
  const [sessions, setSessions] = useState<Partial<Record<PortalRole, RoleSession>>>(loadSessions);
  const [vehicles, setVehicles] = useState<VehicleItem[]>(DEMO_VEHICLES);
  const [selectedVehicle, setSelectedVehicle] = useState<string>(DEMO_VEHICLES[0].id);
  const [submittedRequest, setSubmittedRequest] = useState<ActiveRequest | null>(null);
  const [customerSession, setCustomerSession] = useState<{ email: string; name: string } | null>(null);
  const [serviceHistory, setServiceHistory] = useState<ActiveRequest[]>([
    {
      id: 'FRQ-DEMO-8390',
      service: 'PETROL · 5 L',
      provider: 'DEMO Fuel Point (not real)',
      vehicle: 'TS 09 EX 4821',
      eta: 'Completed',
    },
  ]);

  const addServiceHistory = (r: ActiveRequest) => {
    setServiceHistory((prev) => [r, ...prev]);
  };

  const loginRole = (role: PortalRole, s: RoleSession) => {
    setSessions((prev) => {
      const next = { ...prev, [role]: s };
      try {
        sessionStorage.setItem('fr_role_sessions', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const logoutRole = (role: PortalRole) => {
    setSessions((prev) => {
      const next = { ...prev };
      delete next[role];
      try {
        sessionStorage.setItem('fr_role_sessions', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        showIntro,
        setShowIntro,
        sessions,
        loginRole,
        logoutRole,
        vehicles,
        setVehicles,
        selectedVehicle,
        setSelectedVehicle,
        submittedRequest,
        setSubmittedRequest,
        customerSession,
        setCustomerSession,
        serviceHistory,
        addServiceHistory,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
