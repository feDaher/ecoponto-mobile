import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CollectionPoint } from '@/domain/entities/collection-point';
import type { DisposalRecord } from '@/domain/entities/disposal-record';
import type { DisposalDecision } from '@/domain/repositories/disposal.repository';
import type { NewCollectionPoint } from '@/domain/repositories/collection-point.repository';

import { PermissionDeniedError } from '@/core/errors';

import { useContainer, useUseCases } from '../providers/container-provider';
import { useSessionStore } from '../stores/session.store';
import { queryKeys } from './query-keys';
import { unwrap } from './result';

/** RB09 — disposals at the collector's points waiting for confirmation. */
export function usePendingDisposals() {
  const { listPendingDisposals } = useUseCases();
  const user = useSessionStore((state) => state.user);

  return useQuery<DisposalRecord[]>({
    queryKey: queryKeys.collector.pending(user?.id ?? ''),
    enabled: Boolean(user?.can('pickup:receive')),
    queryFn: async () => unwrap(await listPendingDisposals.execute(user)),
  });
}

/** Confirm (the citizen scores) or cancel a received disposal. */
export function useDecideDisposal() {
  const { decideDisposal } = useUseCases();
  const user = useSessionStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { disposalId: string; decision: DisposalDecision }) =>
      unwrap(await decideDisposal.execute({ user, ...input })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collector.all });
      // A confirmation moves the ranking.
      queryClient.invalidateQueries({ queryKey: queryKeys.ranking() });
    },
  });
}

/** The collector's own points, any status (RB03: pending ones are not on the map). */
export function useMyCollectionPoints() {
  const { listMyCollectionPoints } = useUseCases();
  const user = useSessionStore((state) => state.user);

  return useQuery<CollectionPoint[]>({
    queryKey: queryKeys.collector.points(user?.id ?? ''),
    enabled: Boolean(user?.can('point:edit-own')),
    queryFn: async () => unwrap(await listMyCollectionPoints.execute(user)),
  });
}

/** RB04 — the device's position right now, asking for permission when needed. */
export function useCurrentPosition() {
  const { gateways } = useContainer();

  return useMutation({
    mutationFn: async () => {
      const status = await gateways.location.requestPermission();
      if (status !== 'granted') {
        throw new PermissionDeniedError('Permita o acesso à localização ou busque pelo endereço.');
      }
      return unwrap(await gateways.location.getCurrentPosition());
    },
  });
}

/** RB04 — turns the typed address (or CEP) into the point's coordinate. */
export function useGeocodeAddress() {
  const { geocodeAddress } = useUseCases();

  return useMutation({
    mutationFn: async (address: string) => unwrap(await geocodeAddress.execute({ address })),
  });
}

/** Accreditation of a new point (RB03: it is born pending, the admin publishes it). */
export function useRegisterCollectionPoint() {
  const { registerCollectionPoint } = useUseCases();
  const user = useSessionStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: NewCollectionPoint) =>
      unwrap(await registerCollectionPoint.execute({ user, data })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.collector.all }),
  });
}
