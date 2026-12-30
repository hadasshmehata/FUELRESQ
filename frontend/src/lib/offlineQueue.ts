export interface OfflineDraft {
  id: string;
  idempotencyKey: string;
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

export function saveOfflineDraft(draft: Omit<OfflineDraft, 'id' | 'idempotencyKey' | 'createdAt' | 'status'>): OfflineDraft {
  const existing = getOfflineDrafts();
  const duplicate = existing.find(
    (d) =>
      d.service === draft.service &&
      d.litres === draft.litres &&
      Math.abs(d.lat - draft.lat) < 0.0001 &&
      Math.abs(d.lng - draft.lng) < 0.0001
  );
  if (duplicate) return duplicate;

  const item: OfflineDraft = {
    ...draft,
    id: `DRAFT-${Date.now()}`,
    idempotencyKey: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    status: 'saved_offline_not_dispatched',
  };
  const next = [item, ...existing];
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
