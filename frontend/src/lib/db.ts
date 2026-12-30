import { supabase, isSupabaseConfigured } from './supabase';
import { DEMO_PROVIDERS, DemoProvider } from '../data/demoData';

export interface DiscoveredProvider {
  id: string;
  name: string;
  distanceM: number;
  lat: number;
  lng: number;
  isDemo: boolean;
}

export async function fetchNearbyProviders(
  lat: number,
  lng: number,
  service: string
): Promise<DiscoveredProvider[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('nearby_providers_geo', {
      lat,
      lng,
      wanted: service,
      radius_m: 10000,
    });
    if (!error && Array.isArray(data)) {
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        distanceM: Math.round(row.distance_m),
        lat: row.provider_lat,
        lng: row.provider_lng,
        isDemo: row.is_demo,
      }));
    }
  }

  return DEMO_PROVIDERS.filter((p: DemoProvider) => p.services.includes(service)).map((p) => ({
    id: p.id,
    name: p.name,
    distanceM: Math.round(p.distanceKm * 1000),
    lat: 17.385,
    lng: 78.4867,
    isDemo: p.isDemo,
  }));
}

export async function submitServiceRequest(params: {
  service: 'petrol' | 'diesel' | 'breakdown' | 'tyre' | 'battery' | 'towing';
  litres: number | null;
  lat: number;
  lng: number;
  providerId: string;
  vehicleId?: string;
  scheduledFor?: string;
  notes?: string;
}): Promise<{ id: string; mode: 'supabase' | 'simulated' }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('requests')
      .insert({
        service: params.service,
        litres: params.litres,
        location: `POINT(${params.lng} ${params.lat})`,
        provider_id: params.providerId,
        vehicle_id: params.vehicleId || null,
        scheduled_for: params.scheduledFor || null,
        notes: params.notes || null,
      })
      .select('id')
      .single();
    if (error) {
      throw new Error(error.message);
    }
    return { id: data.id, mode: 'supabase' };
  }

  return { id: `FRQ-DEMO-${Date.now().toString().slice(-4)}`, mode: 'simulated' };
}

export async function cancelServiceRequest(requestId: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !requestId.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('cancel_request', { rid: requestId });
    if (error) throw new Error(error.message);
  }
}

export async function updateProfileRpc(params: {
  fullName: string;
  phone: string;
  language: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: params.fullName, phone: params.phone, language: params.language })
        .eq('id', user.id);
      if (error) throw new Error(error.message);
    }
  }
}

export async function setAvailabilityRpc(open: boolean): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('set_availability', { open });
    if (error) throw new Error(error.message);
  }
}

export async function acceptRequestRpc(rid: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('accept_request', { rid });
    if (error) throw new Error(error.message);
  }
}

export async function assignRequestRpc(rid: string, worker: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('assign_request', { rid, worker });
    if (error) throw new Error(error.message);
  }
}

export async function updateRequestStatusRpc(
  rid: string,
  next: 'en_route' | 'arrived' | 'completed'
): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('update_request_status', { rid, next });
    if (error) throw new Error(error.message);
  }
}

export async function adminSetVerifiedRpc(provider: string, ok: boolean): Promise<void> {
  if (isSupabaseConfigured && supabase && !provider.includes('...')) {
    const { error } = await supabase.rpc('admin_set_verified', { provider, ok });
    if (error) throw new Error(error.message);
  }
}

export async function adminReleaseRpc(rid: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('admin_release', { rid });
    if (error) throw new Error(error.message);
  }
}
