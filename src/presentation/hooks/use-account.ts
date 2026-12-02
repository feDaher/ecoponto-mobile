import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ProfileUpdate } from '@/application/ports/auth.gateway';
import { logger } from '@/core/logger';

import { useUseCases } from '../providers/container-provider';
import { useSessionStore } from '../stores/session.store';
import { unwrap } from './result';

/** RB01 — the user edits their own name, phone and city. */
export function useUpdateProfile() {
  const { updateProfile } = useUseCases();
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);

  return useMutation({
    mutationFn: async (data: ProfileUpdate) => unwrap(await updateProfile.execute({ user, data })),
    onSuccess: setUser,
  });
}

/**
 * LGPD — right to erasure. On success the session ends exactly as in sign-out:
 * nothing of the deleted account may stay in memory or in the cache.
 */
export function useDeleteAccount() {
  const { deleteAccount, unregisterPushToken } = useUseCases();
  const user = useSessionStore((state) => state.user);
  const clear = useSessionStore((state) => state.clear);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Before the account goes: afterwards the API no longer accepts the token.
      const removed = await unregisterPushToken.execute();
      if (!removed.ok) logger.warn('Falha ao remover push token', { code: removed.error.code });

      return unwrap(await deleteAccount.execute(user));
    },
    onSuccess: () => {
      clear();
      queryClient.clear();
    },
  });
}
