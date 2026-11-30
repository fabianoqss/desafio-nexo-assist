import { describe, expect, it } from 'vitest';
import { getConsoleActionAvailability } from '../../../src/features/console/console-actions.ts';

const currentAnalyst = { id: '22222222-2222-4222-8222-222222222222' };
const otherAnalystId = '33333333-3333-4333-8333-333333333333';

describe('getConsoleActionAvailability', () => {
  it('permite assumir e encerrar apenas quando está WAITING_ANALYST', () => {
    expect(getConsoleActionAvailability({ status: 'WAITING_ANALYST' }, currentAnalyst)).toEqual({
      canAssume: true,
      canReturn: false,
      canClose: true,
      canReply: false,
    });
  });

  it('permite devolver, encerrar e responder quando está WITH_ANALYST atribuída ao analista atual', () => {
    expect(
      getConsoleActionAvailability(
        { status: 'WITH_ANALYST', assignedAnalystId: currentAnalyst.id },
        currentAnalyst,
      ),
    ).toEqual({
      canAssume: false,
      canReturn: true,
      canClose: true,
      canReply: true,
    });
  });

  it('bloqueia devolver, encerrar e responder quando está WITH_ANALYST atribuída a outro analista', () => {
    expect(
      getConsoleActionAvailability(
        { status: 'WITH_ANALYST', assignedAnalystId: otherAnalystId },
        currentAnalyst,
      ),
    ).toEqual({
      canAssume: false,
      canReturn: false,
      canClose: false,
      canReply: false,
    });
  });

  it('permite apenas encerrar quando está WITH_AGENT', () => {
    expect(getConsoleActionAvailability({ status: 'WITH_AGENT' }, currentAnalyst)).toEqual({
      canAssume: false,
      canReturn: false,
      canClose: true,
      canReply: false,
    });
  });

  it('não permite nenhuma ação quando está CLOSED', () => {
    expect(
      getConsoleActionAvailability(
        { status: 'CLOSED', assignedAnalystId: currentAnalyst.id },
        currentAnalyst,
      ),
    ).toEqual({
      canAssume: false,
      canReturn: false,
      canClose: false,
      canReply: false,
    });
  });
});
