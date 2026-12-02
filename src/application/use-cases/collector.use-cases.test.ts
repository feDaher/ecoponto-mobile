import { userDtoSchema } from '@/infrastructure/dto/api.schemas';
import { userFromDto } from '@/infrastructure/mappers/user.mapper';
import { InMemoryDisposalRepository } from '@/infrastructure/repositories/in-memory/in-memory-disposal.repository';
import { DEMO_COLLECTOR, DEMO_USER } from '@/infrastructure/seed/demo-data';

import { DecideDisposalUseCase, ListPendingDisposalsUseCase } from './collector.use-cases';

jest.mock('@/infrastructure/repositories/in-memory/latency', () => ({
  simulateLatency: () => Promise.resolve(),
}));

const userOf = (dto: typeof DEMO_COLLECTOR) => {
  const user = userFromDto(userDtoSchema.parse(dto));
  if (!user.ok) throw user.error;
  return user.value;
};

describe('collector panel (RB09)', () => {
  it('lists the pending disposals at the collector points and credits them on confirmation', async () => {
    const disposals = new InMemoryDisposalRepository();
    const collector = userOf(DEMO_COLLECTOR);

    const pending = await new ListPendingDisposalsUseCase(disposals).execute(collector);
    if (!pending.ok) throw pending.error;
    expect(pending.value.map((record) => record.citizenName)).toEqual([
      'Beatriz Lima',
      'Marina Silva',
    ]);

    const before = await disposals.getPointsBalance('citizen-2');
    const decided = await new DecideDisposalUseCase(disposals).execute({
      user: collector,
      disposalId: 'd4',
      decision: 'confirmed',
    });
    if (!decided.ok) throw decided.error;

    expect(decided.value.status).toBe('confirmed');
    expect(decided.value.pointsEarned).toBeGreaterThan(0);
    const after = await disposals.getPointsBalance('citizen-2');
    expect(after.ok && before.ok && after.value - before.value).toBe(decided.value.pointsEarned);

    const again = await new DecideDisposalUseCase(disposals).execute({
      user: collector,
      disposalId: 'd4',
      decision: 'cancelled',
    });
    expect(again.ok).toBe(false);
  });

  it('keeps the panel to collectors', async () => {
    const result = await new ListPendingDisposalsUseCase(new InMemoryDisposalRepository()).execute(
      userOf(DEMO_USER),
    );

    expect(!result.ok && result.error.code).toBe('FORBIDDEN');
  });
});
