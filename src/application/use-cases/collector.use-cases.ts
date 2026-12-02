import { ForbiddenError, UnauthenticatedError, type AppError } from '@/core/errors';
import { err, type Result } from '@/core/result';
import type { CollectionPoint } from '@/domain/entities/collection-point';
import type { DisposalRecord } from '@/domain/entities/disposal-record';
import type { User } from '@/domain/entities/user';
import type { CollectionPointRepository } from '@/domain/repositories/collection-point.repository';
import type {
  DisposalDecision,
  DisposalRepository,
} from '@/domain/repositories/disposal.repository';

import type { UseCase } from './use-case';

/** RB02 — the collector's panel is exclusive to the Collector/Cooperative role. */
function ensureCollector(user: User | null, action: string): AppError | null {
  if (!user) return new UnauthenticatedError(`Entre na sua conta de coletor para ${action}.`);
  if (!user.can('pickup:receive')) {
    return new ForbiddenError('Esta área é exclusiva de coletores e cooperativas.');
  }
  return null;
}

/**
 * RB09 — disposals registered by citizens at the collector's points that still
 * wait for confirmation. Until the collector confirms, nobody scores.
 */
export class ListPendingDisposalsUseCase implements UseCase<User | null, DisposalRecord[]> {
  constructor(private readonly disposals: DisposalRepository) {}

  execute(user: User | null): Promise<Result<DisposalRecord[], AppError>> {
    const denied = ensureCollector(user, 'ver os descartes recebidos');
    if (denied) return Promise.resolve(err(denied));
    return this.disposals.listReceived(user!.id, 'pending');
  }
}

export type DecideDisposalInput = {
  readonly user: User | null;
  readonly disposalId: string;
  readonly decision: DisposalDecision;
};

/**
 * RB09 — the collector confirms the material arrived (the citizen's points are
 * credited) or cancels a record that doesn't match what was delivered.
 */
export class DecideDisposalUseCase implements UseCase<DecideDisposalInput, DisposalRecord> {
  constructor(private readonly disposals: DisposalRepository) {}

  execute({
    user,
    disposalId,
    decision,
  }: DecideDisposalInput): Promise<Result<DisposalRecord, AppError>> {
    const denied = ensureCollector(user, 'confirmar descartes');
    if (denied) return Promise.resolve(err(denied));
    return this.disposals.decide(disposalId, decision, user!.id);
  }
}

/** The collector's own points, any status — RB03: pending ones are not on the map yet. */
export class ListMyCollectionPointsUseCase implements UseCase<User | null, CollectionPoint[]> {
  constructor(private readonly points: CollectionPointRepository) {}

  execute(user: User | null): Promise<Result<CollectionPoint[], AppError>> {
    if (!user) {
      return Promise.resolve(
        err(new UnauthenticatedError('Entre na sua conta de coletor para ver seus pontos.')),
      );
    }
    if (!user.can('point:edit-own')) {
      return Promise.resolve(
        err(new ForbiddenError('Esta área é exclusiva de coletores e cooperativas.')),
      );
    }
    return this.points.listByCollector(user.id);
  }
}
