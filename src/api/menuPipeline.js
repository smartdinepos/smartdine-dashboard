import api from './apiClient';

export async function fetchPipelineJobs (restaurantId) {
  const res = await api.get(`/restaurants/${restaurantId}/menu-items/pipeline/jobs`);
  const payload = res.data?.data ?? res.data;
  if (Array.isArray(payload?.jobs)) return payload.jobs;
  if (Array.isArray(payload)) return payload;
  return [];
}

export async function fetchMenuSyncJobs (restaurantId) {
  const res = await api.get(`/restaurants/${restaurantId}/menus/sync/jobs`);
  const payload = res.data?.data ?? res.data;
  if (Array.isArray(payload?.jobs)) return payload.jobs;
  if (Array.isArray(payload)) return payload;
  return [];
}

export async function fetchRestaurantLayout (restaurantId) {
  const res = await api.get(`/restaurants/${restaurantId}/layout`);
  const payload = res.data?.data ?? res.data;
  return {
    areas: Array.isArray(payload?.areas) ? payload.areas : [],
    tables: Array.isArray(payload?.tables) ? payload.tables : []
  };
}

export async function runMenuSync (restaurantId, areaPosIds) {
  const res = await api.post(`/restaurants/${restaurantId}/menus/sync/jobs`, {
    areaPosIds
  });
  return res.data?.data ?? res.data;
}

export async function runItemPipeline (restaurantId, payload) {
  const res = await api.post(`/restaurants/${restaurantId}/menu-items/pipeline/jobs`, payload);
  return res.data?.data ?? res.data;
}

export async function fetchMenuItemDrafts (restaurantId) {
  const res = await api.get(`/restaurants/${restaurantId}/menu-items/drafts`);
  const payload = res.data?.data ?? res.data;
  if (Array.isArray(payload?.drafts)) return payload.drafts;
  if (Array.isArray(payload)) return payload;
  return [];
}

export async function approveMenuItemDraft (restaurantId, draftId, body) {
  const res = await api.post(
    `/restaurants/${restaurantId}/menu-items/drafts/${draftId}/approve`,
    body && Object.keys(body).length > 0 ? body : undefined
  );
  return res.data?.data ?? res.data;
}

export async function discardMenuItemDraft (restaurantId, draftId) {
  const res = await api.delete(`/restaurants/${restaurantId}/menu-items/drafts/${draftId}`);
  return res.data?.data ?? res.data;
}

// Category Pairing Drafts & Jobs
export async function fetchCategoryPairingDrafts (restaurantId) {
  const res = await api.get(`/restaurants/${restaurantId}/menu-categories/pairings/drafts`);
  const payload = res.data?.data ?? res.data;
  if (Array.isArray(payload?.drafts)) return payload.drafts;
  if (Array.isArray(payload)) return payload;
  return [];
}

export async function approveCategoryPairingDraft (restaurantId, draftId, body) {
  const res = await api.post(
    `/restaurants/${restaurantId}/menu-categories/pairings/drafts/${draftId}/approve`,
    body && Object.keys(body).length > 0 ? body : undefined
  );
  return res.data?.data ?? res.data;
}

export async function discardCategoryPairingDraft (restaurantId, draftId) {
  const res = await api.delete(
    `/restaurants/${restaurantId}/menu-categories/pairings/drafts/${draftId}`
  );
  return res.data?.data ?? res.data;
}

export async function fetchCategoryPairingJobs (restaurantId, limit = 20) {
  const res = await api.get(`/restaurants/${restaurantId}/menu-categories/pairing/jobs`, {
    params: { limit }
  });
  const payload = res.data?.data ?? res.data;
  if (Array.isArray(payload?.jobs)) return payload.jobs;
  if (Array.isArray(payload)) return payload;
  return [];
}

export async function runCategoryPairingJob (restaurantId, baseCategoryIds) {
  const res = await api.post(`/restaurants/${restaurantId}/menu-categories/pairing/jobs`, {
    baseCategoryIds
  });
  return res.data?.data ?? res.data;
}
