import { useQuery } from '@tanstack/react-query';

import type { DisposalSummary } from '@/application/use-cases/list-my-disposals.use-case';
import type { RankingView } from '@/application/use-cases/get-ranking.use-case';

import { useUseCases } from '../providers/container-provider';
import { useSessionStore } from '../stores/session.store';
import { queryKeys } from './query-keys';
import { unwrap } from './result';

/** RB09 — public ranking of correct disposal. */
export function useRanking(city?: string) {
  const { getRanking } = useUseCases();
  const user = useSessionStore((state) => state.user);

  return useQuery<RankingView>({
    // The citizen's own position depends on who is signed in.
    queryKey: [...queryKeys.ranking(city), user?.id ?? 'guest'],
    queryFn: async () => unwrap(await getRanking.execute({ city, user })),
  });
}

/** The authenticated citizen's history and progress. */
export function useMyDisposals() {
  const { listMyDisposals } = useUseCases();
  const user = useSessionStore((state) => state.user);

  return useQuery<DisposalSummary>({
    queryKey: queryKeys.disposals.mine(user?.id ?? ''),
    // Only citizens have a disposal history (the API answers 403 to the other roles).
    enabled: Boolean(user?.can('gamification:participate')),
    queryFn: async () => unwrap(await listMyDisposals.execute({ user })),
  });
}
