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

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dp = toRad(lat2 - lat1);
  const dl = toRad(lng2 - lng1);
  const a =
    Math.sin(dp / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

  return DEMO_PROVIDERS.filter((p: DemoProvider) => p.services.includes(service))
    .map((p, idx) => {
      const pLat = idx === 0 ? 17.385 : 17.39;
      const pLng = idx === 0 ? 78.4867 : 78.49;
      const dist = haversineMeters(lat, lng, pLat, pLng);
      return {
        id: p.id,
        name: p.name,
        distanceM: Math.round(dist),
        lat: pLat,
        lng: pLng,
        isDemo: p.isDemo,
        radiusM: p.radiusKm * 1000,
      };
    })
    .filter((p) => p.distanceM <= p.radiusM)
    .map(({ radiusM: _r, ...rest }) => rest);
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

export async function triggerSosRpc(lat: number, lng: number): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('sos_alerts').insert({
      location: `POINT(${lng} ${lat})`,
    });
    if (error) throw new Error(error.message);
  }
}

export async function submitComplaintRpc(body: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('complaints').insert({ body });
    if (error) throw new Error(error.message);
  }
}

export async function sendChatMessageRpc(requestId: string, body: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !requestId.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.from('request_messages').insert({
      request_id: requestId,
      body,
    });
    if (error) throw new Error(error.message);
  }
}

export async function createSimulatedPaymentRpc(
  rid: string,
  payMethod: 'upi' | 'card' | 'cash',
  failSim = false
): Promise<{ txRef: string; status: string }> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { data, error } = await supabase
      .rpc('create_simulated_payment', { rid, pay_method: payMethod, fail_sim: failSim })
      .single();
    if (error) throw new Error(error.message);
    const row = data as { tx_ref: string; status: string };
    return { txRef: row.tx_ref, status: row.status };
  }
  if (failSim) {
    return {
      txRef: `SIM-${Date.now().toString(36).toUpperCase()}`,
      status: 'failed',
    };
  }
  if (payMethod === 'cash') {
    return {
      txRef: `COD-PENDING-${Date.now().toString(36).toUpperCase()}`,
      status: 'pending',
    };
  }
  return {
    txRef: `SIM-${Date.now().toString(36).toUpperCase()}`,
    status: 'succeeded',
  };
}

export async function confirmCodPaymentRpc(rid: string): Promise<{ txRef: string; status: string; confirmedAt: string }> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { data, error } = await supabase.rpc('confirm_cod_payment', { rid }).single();
    if (error) throw new Error(error.message);
    const row = data as { tx_ref: string; status: string; confirmed_at: string };
    return { txRef: row.tx_ref, status: row.status, confirmedAt: row.confirmed_at };
  }
  return {
    txRef: `COD-PAID-${Date.now().toString(36).toUpperCase()}`,
    status: 'paid',
    confirmedAt: new Date().toISOString(),
  };
}

export async function createJourneyShareRpc(rid?: string): Promise<{ id: string; token: string } | null> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
    const { data, error } = await supabase
      .from('journey_shares')
      .insert({
        customer_id: user.id,
        request_id: rid && !rid.startsWith('FRQ-DEMO-') ? rid : null,
        token,
      })
      .select('id, token')
      .single();
    if (error) throw new Error(error.message);
    return data as { id: string; token: string };
  }
  return null;
}

export async function revokeJourneyShareRpc(shareId: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !shareId.startsWith('local-')) {
    const { error } = await supabase.rpc('revoke_journey_share', { share_id: shareId });
    if (error) throw new Error(error.message);
  }
}

export async function requestAccountDeletionRpc(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('request_account_deletion');
    if (error) throw new Error(error.message);
  }
}
