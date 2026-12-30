export interface OfflineDraft {
  id: string;
  service: string;
  litres: number | null;
  lat: number;
  lng: number;
  notes?: string;
  scheduledFor?: string;
  createdAt: string;
  status: 'saved_offline_not_dispatched';
}

const KEY = 'fr_offline_drafts';

export function getOfflineDrafts(): OfflineDraft[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOfflineDraft(draft: Omit<OfflineDraft, 'id' | 'createdAt' | 'status'>): OfflineDraft {
  const item: OfflineDraft = {
    ...draft,
    id: `DRAFT-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: 'saved_offline_not_dispatched',
  };
  const next = [item, ...getOfflineDrafts()];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return item;
}

export function clearOfflineDraft(id: string) {
  const next = getOfflineDrafts().filter((d) => d.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}
