import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRestaurant,
  deleteRestaurant,
  fetchRestaurants,
  updateRestaurant
} from '../api/restaurants';

export function useRestaurants (params) {
  return useQuery({
    queryKey: ['restaurants', params],
    queryFn: () => fetchRestaurants(params),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false
  });
}

export function useCreateRestaurant () {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createRestaurant(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
    }
  });
}

export function useUpdateRestaurant () {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ restaurantId, payload }) => updateRestaurant(restaurantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
    }
  });
}

export function useDeleteRestaurant () {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (restaurantId) => deleteRestaurant(restaurantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
    }
  });
}
