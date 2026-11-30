import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPipelineJobs,
  fetchMenuSyncJobs,
  runMenuPipeline,
  fetchMenuItemDrafts,
  approveMenuItemDraft,
  discardMenuItemDraft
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

export function useRunMenuPipeline (restaurantId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stages) => runMenuPipeline(restaurantId, stages),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipeline-jobs', restaurantId] });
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
