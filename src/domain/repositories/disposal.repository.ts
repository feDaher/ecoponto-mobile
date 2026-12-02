import type { AppError } from '@/core/errors';
import type { Result } from '@/core/result';

import type { DisposalRecord, DisposalStatus } from '../entities/disposal-record';
import type { WasteCategoryId } from '../value-objects/waste-category';

export type NewDisposal = {
  readonly collectionPointId: string;
  readonly category: WasteCategoryId;
  readonly weightKg: number;
};

export type DisposalDecision = Extract<DisposalStatus, 'confirmed' | 'cancelled'>;

/**
 * One line of the public ranking. LGPD minimization: no user id — the API
 * exposes only the first name, city and points. Ties share the position.
 */
export type RankingEntry = {
  readonly name: string;
  readonly city: string;
  readonly points: number;
  readonly position: number;
};

/** The signed-in citizen's own standing; `position` is null until they score. */
export type MyRanking = {
  readonly name: string;
  readonly points: number;
  readonly position: number | null;
};

/** RB09 — disposal records, points system and ranking. */
export interface DisposalRepository {
  register(data: NewDisposal, citizenId: string): Promise<Result<DisposalRecord, AppError>>;

  listByCitizen(citizenId: string): Promise<Result<DisposalRecord[], AppError>>;

  /** Used for the frequency multiplier in the scoring. */
  countLast30Days(citizenId: string): Promise<Result<number, AppError>>;

  getRanking(params?: { city?: string; limit?: number }): Promise<Result<RankingEntry[], AppError>>;

  getMyRanking(citizenId: string): Promise<Result<MyRanking, AppError>>;

  /** Confirmed points (RB09) — the source of truth for the citizen's balance. */
  getPointsBalance(citizenId: string): Promise<Result<number, AppError>>;

  /** Disposals made at the collector's points, newest first (RB09: they await confirmation). */
  listReceived(
    collectorId: string,
    status?: DisposalStatus,
  ): Promise<Result<DisposalRecord[], AppError>>;

  /**
   * RB09 — the collector confirms the material arrived (the citizen scores) or
   * cancels the record. Only `pending` disposals can be decided.
   */
  decide(
    disposalId: string,
    decision: DisposalDecision,
    collectorId: string,
  ): Promise<Result<DisposalRecord, AppError>>;
}
