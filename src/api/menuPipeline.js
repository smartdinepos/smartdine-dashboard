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

export async function runMenuPipeline (
  restaurantId,
  stages = ['enrichment', 'categorization', 'guest-capacity']
) {
  const res = await api.post(`/restaurants/${restaurantId}/menu-items/pipeline/jobs`, {
    stages
  });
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
