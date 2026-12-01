import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPipelineJobs,
  fetchMenuSyncJobs,
  fetchRestaurantLayout,
  runMenuSync,
  runItemPipeline,
  fetchMenuItemDrafts,
  approveMenuItemDraft,
  discardMenuItemDraft,
  fetchCategoryPairingDrafts,
  approveCategoryPairingDraft,
  discardCategoryPairingDraft,
  fetchCategoryPairingJobs,
  runCategoryPairingJob
} from '../api/menuPipeline';

const ACTIVE_STATUSES = new Set(['queued', 'waiting', 'active', 'processing']);

export function isJobActive (job) {
  return ACTIVE_STATUSES.has(String(job?.status || '').toLowerCase());
}

export function getDraftId (draft) {
  return draft?._id || draft?.id || '';
}

export function usePipelineJobs (restaurantId) {
  return useQuery({
    queryKey: ['pipeline-jobs', restaurantId],
    queryFn: () => fetchPipelineJobs(restaurantId),
    enabled: !!restaurantId,
    refetchInterval: (query) => {
      const jobs = query.state.data;
      if (!Array.isArray(jobs) || jobs.length === 0) return false;
      return jobs.some(isJobActive) ? 4000 : false;
    },
    refetchOnWindowFocus: false
  });
}

export function useMenuSyncJobs (restaurantId) {
  return useQuery({
    queryKey: ['menu-sync-jobs', restaurantId],
    queryFn: () => fetchMenuSyncJobs(restaurantId),
    enabled: !!restaurantId,
    refetchInterval: (query) => {
      const jobs = query.state.data;
      if (!Array.isArray(jobs) || jobs.length === 0) return false;
      return jobs.some(isJobActive) ? 4000 : false;
    },
    refetchOnWindowFocus: false
  });
}

export function useRestaurantLayout (restaurantId, enabled = true) {
  return useQuery({
    queryKey: ['restaurant-layout', restaurantId],
    queryFn: () => fetchRestaurantLayout(restaurantId),
    enabled: !!restaurantId && enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false
  });
}

export function useRunMenuSync (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (areaPosIds) => runMenuSync(restaurantId, areaPosIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-sync-jobs', restaurantId] });
      qc.invalidateQueries({ queryKey: ['pipeline-jobs', restaurantId] });
    }
  });
}

export function useRunItemPipeline (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => runItemPipeline(restaurantId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipeline-jobs', restaurantId] });
      qc.invalidateQueries({ queryKey: ['menu-item-drafts', restaurantId] });
    }
  });
}

export function useMenuItemDrafts (restaurantId) {
  return useQuery({
    queryKey: ['menu-item-drafts', restaurantId],
    queryFn: () => fetchMenuItemDrafts(restaurantId),
    enabled: !!restaurantId,
    refetchOnWindowFocus: false
  });
}

export function useApproveMenuItemDraft (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draftId, body }) => approveMenuItemDraft(restaurantId, draftId, body),
    onSuccess: (_data, { draftId }) => {
      qc.setQueryData(['menu-item-drafts', restaurantId], (old) => {
        if (!Array.isArray(old)) return old;
        return old.filter((d) => String(getDraftId(d)) !== String(draftId));
      });
      qc.invalidateQueries({ queryKey: ['menu-items-all', restaurantId] });
    }
  });
}

export function useDiscardMenuItemDraft (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (draftId) => discardMenuItemDraft(restaurantId, draftId),
    onSuccess: (_data, draftId) => {
      qc.setQueryData(['menu-item-drafts', restaurantId], (old) => {
        if (!Array.isArray(old)) return old;
        return old.filter((d) => String(getDraftId(d)) !== String(draftId));
      });
    }
  });
}

// Category Pairing Drafts & Jobs
export function useCategoryPairingDrafts (restaurantId) {
  return useQuery({
    queryKey: ['category-pairing-drafts', restaurantId],
    queryFn: () => fetchCategoryPairingDrafts(restaurantId),
    enabled: !!restaurantId,
    refetchOnWindowFocus: false
  });
}

export function useCategoryPairingJobs (restaurantId, limit = 20) {
  return useQuery({
    queryKey: ['category-pairing-jobs', restaurantId, limit],
    queryFn: () => fetchCategoryPairingJobs(restaurantId, limit),
    enabled: !!restaurantId,
    refetchInterval: (query) => {
      const jobs = query.state.data;
      if (!Array.isArray(jobs) || jobs.length === 0) return false;
      return jobs.some(isJobActive) ? 4000 : false;
    },
    refetchOnWindowFocus: false
  });
}

export function useRunCategoryPairingJob (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (baseCategoryIds) => runCategoryPairingJob(restaurantId, baseCategoryIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['category-pairing-jobs', restaurantId] });
    }
  });
}

export function useApproveCategoryPairingDraft (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draftId, body }) => approveCategoryPairingDraft(restaurantId, draftId, body),
    onSuccess: (_data, { draftId }) => {
      qc.setQueryData(['category-pairing-drafts', restaurantId], (old) => {
        if (!Array.isArray(old)) return old;
        return old.filter((d) => String(getDraftId(d)) !== String(draftId));
      });
      qc.invalidateQueries({ queryKey: ['categories', restaurantId] });
    }
  });
}

export function useDiscardCategoryPairingDraft (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (draftId) => discardCategoryPairingDraft(restaurantId, draftId),
    onSuccess: (_data, draftId) => {
      qc.setQueryData(['category-pairing-drafts', restaurantId], (old) => {
        if (!Array.isArray(old)) return old;
        return old.filter((d) => String(getDraftId(d)) !== String(draftId));
      });
    }
  });
}
