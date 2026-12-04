import api from './apiClient';

function normalizeId (doc) {
  const raw = doc?._id ?? doc?.id;
  if (!raw) return null;
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object') {
    if (typeof raw.$oid === 'string') return raw.$oid;
    if (typeof raw.toString === 'function') return raw.toString();
    if (raw._bsontype === 'ObjectID' && typeof raw.toHexString === 'function') return raw.toHexString();
  }
  return String(raw);
}

function normalizeRestaurant (r) {
  const _id = normalizeId(r);
  return {
    ...r,
    _id,
    id: _id,
    name: r.name ?? '',
    status: r.status ?? 'unknown',
    description: r.description ?? ''
  };
}

export async function fetchRestaurants (params = {}) {
  const res = await api.get('/restaurants', { params });
  // Accept either { data: { restaurants: [...] } } or raw array
  const list = Array.isArray(res.data?.data?.restaurants)
    ? res.data.data.restaurants
    : Array.isArray(res.data)
      ? res.data
      : [];

  return list.map(normalizeRestaurant);
}

export async function createRestaurant (payload) {
  const res = await api.post('/restaurants', payload);
  const created = res.data?.data?.restaurant ?? res.data?.data ?? res.data;
  return created ? normalizeRestaurant(created) : null;
}

export async function updateRestaurant (restaurantId, payload) {
  const res = await api.patch(`/restaurants/${restaurantId}`, payload);
  const updated = res.data?.data?.restaurant ?? res.data?.data ?? res.data;
  return updated ? normalizeRestaurant(updated) : null;
}

export async function deleteRestaurant (restaurantId) {
  await api.delete(`/restaurants/${restaurantId}`);
}
