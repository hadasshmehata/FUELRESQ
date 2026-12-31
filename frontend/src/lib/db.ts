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
    if (error) {
      if (error.code === 'PGRST202') {
        console.error(error);
        throw new Error('Provider search is not set up yet. In an emergency, call 112.');
      }
      throw new Error(`Provider lookup failed: ${error.message}`);
    }
    return (Array.isArray(data) ? data : []).map((row) => ({
      id: row.id,
      name: row.name,
      distanceM: Math.round(row.distance_m),
      lat: row.provider_lat,
      lng: row.provider_lng,
      isDemo: row.is_demo,
    }));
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
  paymentMethod?: 'upi' | 'card' | 'cash';
  quoteAmountPaise?: number;
  quoteExpiresAt?: string;
  idempotencyKey?: string;
  scheduledFor?: string;
  notes?: string;
}): Promise<{ id: string; mode: 'supabase' | 'simulated' }> {
  const isUuid = (v?: string) => Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v));
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('requests')
      .insert({
        service: params.service,
        litres: params.litres,
        location: `POINT(${params.lng} ${params.lat})`,
        provider_id: params.providerId,
        vehicle_id: isUuid(params.vehicleId) ? params.vehicleId : null,
        payment_method: params.paymentMethod ?? 'upi',
        quote_amount_paise: params.quoteAmountPaise ?? null,
        quote_expires_at: params.quoteExpiresAt ?? null,
        idempotency_key: params.idempotencyKey ?? null,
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
  phone?: string;
  language: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sign in required to update profile.');
    const patch: { full_name: string; language: string; phone?: string } = {
      full_name: params.fullName,
      language: params.language,
    };
    if (params.phone !== undefined) {
      patch.phone = params.phone;
    }
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
    if (error) throw new Error(error.message);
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

export async function triggerSosRpc(
  lat: number | null,
  lng: number | null,
  locationNote?: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('sos_alerts').insert({
      location: lat !== null && lng !== null ? `POINT(${lng} ${lat})` : null,
      location_available: lat !== null && lng !== null,
      location_note: locationNote ?? null,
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

export async function confirmCodPaymentRpc(
  rid: string
): Promise<{ txRef: string; status: string; confirmedAt: string; simulated: boolean }> {
  if (isSupabaseConfigured && supabase) {
    if (rid.startsWith('FRQ-DEMO-')) {
      throw new Error('Cannot confirm real COD payment on a DEMO request ID.');
    }
    const { data, error } = await supabase.rpc('confirm_cod_payment', { rid }).single();
    if (error) throw new Error(error.message);
    const row = data as { tx_ref: string; status: string; confirmed_at: string };
    return { txRef: row.tx_ref, status: row.status, confirmedAt: row.confirmed_at, simulated: false };
  }
  return {
    txRef: `DEMO-COD-SIM-${Date.now().toString(36).toUpperCase()}`,
    status: 'simulated_paid',
    confirmedAt: new Date().toISOString(),
    simulated: true,
  };
}

export async function createJourneyShareRpc(rid?: string): Promise<{ id: string; token: string } | null> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sign in required to create a journey share link.');
    const { data, error } = await supabase
      .from('journey_shares')
      .insert({
        request_id: rid && !rid.startsWith('FRQ-DEMO-') ? rid : null,
      })
      .select('id, token')
      .single();
    if (error) throw new Error(error.message);
    return data as { id: string; token: string };
  }
  return null;
}

export async function fetchRequestStateRpc(rid: string): Promise<{
  id: string;
  status: string;
  service: string;
  payment_method: string;
  quote_amount_paise: number | null;
  updated_at?: string;
} | null> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { data, error } = await supabase
      .from('requests')
      .select('id, status, service, payment_method, quote_amount_paise')
      .eq('id', rid)
      .single();
    if (error) throw new Error(error.message);
    return data as {
      id: string;
      status: string;
      service: string;
      payment_method: string;
      quote_amount_paise: number | null;
    };
  }
  return null;
}

export async function submitRequestReviewRpc(rid: string, stars: number, body?: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('submit_request_review', {
      rid,
      stars,
      body: body ?? null,
    });
    if (error) throw new Error(error.message);
  }
}

export async function fetchProviderAssignedRequestsRpc(): Promise<
  Array<{
    id: string;
    service: string;
    litres: number | null;
    status: string;
    payment_method: string;
    quote_amount_paise: number | null;
    payment_status: string | null;
    tx_ref: string | null;
    created_at: string;
  }>
> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('provider_assigned_requests');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data : [];
  }
  return [];
}

export async function setDefaultVehicleRpc(vid: string): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(vid)) {
    const { error } = await supabase.rpc('set_default_vehicle', { vid });
    if (error) throw new Error(error.message);
  }
}

export async function getPublicJourneyShareRpc(
  shareToken: string
): Promise<{ active: boolean; expires_at: string } | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .rpc('get_public_journey_share', { share_token: shareToken })
      .single();
    if (error) throw new Error(error.message);
    return data as { active: boolean; expires_at: string };
  }
  return null;
}

export async function revokeJourneyShareRpc(shareId: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !shareId.startsWith('local-')) {
    const { error } = await supabase.rpc('revoke_journey_share', { share_id: shareId });
    if (error) throw new Error(error.message);
  }
}

export async function fetchCustomerMyRequestsRpc(): Promise<
  Array<{
    id: string;
    service: string;
    litres: number | null;
    status: string;
    payment_method: string;
    quote_amount_paise: number | null;
    quote_expires_at: string | null;
    vehicle_id: string | null;
    vehicle_registration: string | null;
    provider_name: string | null;
    payment_status: string | null;
    tx_ref: string | null;
    payment_amount_paise: number | null;
    payment_created_at: string | null;
    payment_confirmed_at: string | null;
    lat: number;
    lng: number;
    created_at: string;
  }>
> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('customer_my_requests');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data : [];
  }
  return [];
}

export async function getRequestPaymentRpc(rid: string): Promise<{
  payment_id: string;
  method: 'upi' | 'card' | 'cash';
  status: string;
  tx_ref: string;
  amount_paise: number;
  created_at: string;
  confirmed_at: string | null;
} | null> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { data, error } = await supabase.rpc('get_request_payment', { rid }).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as {
      payment_id: string;
      method: 'upi' | 'card' | 'cash';
      status: string;
      tx_ref: string;
      amount_paise: number;
      created_at: string;
      confirmed_at: string | null;
    } | null);
  }
  return null;
}

export async function rejectRequestRpc(rid: string): Promise<void> {
  if (isSupabaseConfigured && supabase && !rid.startsWith('FRQ-DEMO-')) {
    const { error } = await supabase.rpc('reject_request', { rid });
    if (error) throw new Error(error.message);
  }
}

export async function fetchTrustedContactsRpc(): Promise<Array<{ id: string; name: string; phone: string }>> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('trusted_contacts').select('id, name, phone');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data : [];
  }
  return [];
}

export async function addTrustedContactRpc(name: string, phone: string): Promise<{ id: string; name: string; phone: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('trusted_contacts')
      .insert({ name, phone })
      .select('id, name, phone')
      .single();
    if (error) throw new Error(error.message);
    return data as { id: string; name: string; phone: string };
  }
  return { id: `c-${Date.now()}`, name, phone };
}

export async function updateTrustedContactRpc(id: string, name: string, phone: string): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(id)) {
    const { error } = await supabase.from('trusted_contacts').update({ name, phone }).eq('id', id);
    if (error) throw new Error(error.message);
  }
}

export async function deleteTrustedContactRpc(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(id)) {
    const { error } = await supabase.from('trusted_contacts').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}

export async function fetchSafetyPrefsRpc(): Promise<{ live_share: boolean; auto_notify: boolean; solo_women_mode: boolean } | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('safety_preferences')
      .select('live_share, auto_notify, solo_women_mode')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as { live_share: boolean; auto_notify: boolean; solo_women_mode: boolean } | null;
  }
  return null;
}

export async function upsertSafetyPrefsRpc(prefs: {
  live_share: boolean;
  auto_notify: boolean;
  solo_women_mode: boolean;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sign in required to save safety preferences.');
    const { error } = await supabase
      .from('safety_preferences')
      .upsert({ owner_id: user.id, ...prefs, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
  }
}

export async function adminListCustomersRpc(): Promise<Array<{ id: string; full_name: string; role: string; phone: string | null; language: string }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_customers');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListProvidersRpc(): Promise<Array<{ id: string; name: string; verified: boolean; available: boolean; service_radius_m: number; is_demo: boolean }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_providers');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListRequestsRpc(): Promise<Array<{ id: string; service: string; litres: number | null; status: string; provider_name: string | null; payment_method: string; payment_status: string | null; tx_ref: string | null; quote_amount_paise: number | null; created_at: string }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_requests');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListComplaintsRpc(): Promise<Array<{ id: string; body: string; resolved: boolean }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_complaints');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminResolveComplaintRpc(cid: string, isResolved = true): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(cid)) {
    const { error } = await supabase.rpc('admin_resolve_complaint', { cid, is_resolved: isResolved });
    if (error) throw new Error(error.message);
  }
}

export async function adminListAuditLogsRpc(): Promise<Array<{ id: number; actor: string | null; action: string; created_at: string }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_audit_logs');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function providerStaffListRpc(): Promise<Array<{ user_id: string; full_name: string; role: string }>> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('provider_staff_list');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function updateProviderProfileRpc(pid: string, newName: string, newRadiusM: number): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(pid)) {
    const { error } = await supabase.rpc('update_provider_profile', {
      pid,
      new_name: newName,
      new_radius_m: newRadiusM,
    });
    if (error) throw new Error(error.message);
  }
}

export async function customerPaymentHistoryRpc(): Promise<
  Array<{
    payment_id: string;
    request_id: string;
    service: string;
    method: string;
    status: string;
    tx_ref: string;
    amount_paise: number;
    created_at: string;
    confirmed_at: string | null;
  }>
> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('customer_payment_history');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function listMyJourneySharesRpc(): Promise<
  Array<{ id: string; token: string; revoked: boolean; expires_at: string; created_at: string }>
> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('list_my_journey_shares');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListPartnersRpc(): Promise<
  Array<{ user_id: string; full_name: string; role: string; provider_id: string; provider_name: string; verified: boolean }>
> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_partners');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListPaymentsRpc(): Promise<
  Array<{
    payment_id: string;
    request_id: string;
    method: string;
    status: string;
    tx_ref: string;
    amount_paise: number;
    created_at: string;
    confirmed_at: string | null;
  }>
> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_payments');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminSetRoleRpc(targetUserId: string, newRole: string): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(targetUserId)) {
    const { error } = await supabase.rpc('admin_set_role', { target: targetUserId, new_role: newRole });
    if (error) throw new Error(error.message);
  }
}

export async function fetchProfileRpc(): Promise<{ full_name: string; phone: string | null; language: string } | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, phone, language')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as { full_name: string; phone: string | null; language: string } | null;
}

export async function fetchVehiclesRpc(): Promise<
  Array<{ id: string; registration: string; kind: string; fuel: string | null; is_default: boolean }>
> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('vehicles')
    .select('id, registration, kind, fuel, is_default')
    .order('is_default', { ascending: false });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function addVehicleRpc(
  registration: string,
  kind: 'two_wheeler' | 'car' | 'commercial',
  fuel: 'petrol' | 'diesel'
): Promise<{ id: string; registration: string; kind: string; fuel: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('vehicles')
      .insert({ registration, kind, fuel })
      .select('id, registration, kind, fuel')
      .single();
    if (error) throw new Error(error.message);
    return data as { id: string; registration: string; kind: string; fuel: string };
  }
  return { id: `v-${Date.now()}`, registration, kind, fuel };
}

export async function updateVehicleRpc(
  id: string,
  registration: string,
  kind: 'two_wheeler' | 'car' | 'commercial',
  fuel: 'petrol' | 'diesel'
): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(id)) {
    const { error } = await supabase
      .from('vehicles')
      .update({ registration, kind, fuel })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }
}

export async function deleteVehicleRpc(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(id)) {
    const { error } = await supabase.from('vehicles').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}

export async function fetchMyProviderIdRpc(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('provider_members')
    .select('provider_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return (data as { provider_id: string } | null)?.provider_id ?? null;
}

export async function requestAccountDeletionRpc(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('request_account_deletion');
    if (error) throw new Error(error.message);
  }
}
