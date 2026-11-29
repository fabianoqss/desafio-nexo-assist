import { describe, expect, it, vi } from 'vitest';
import { createTicketServiceReadiness } from '../../../src/adapters/ticket-client/ticket-service-readiness.ts';

function respondingWith(status: number) {
  return vi.fn<typeof fetch>(() => Promise.resolve(new Response(null, { status })));
}

describe('prontidão do serviço de chamados', () => {
  it('fica pronta quando o /ready do serviço responde 200', async () => {
    const send = respondingWith(200);
    const checkReadiness = createTicketServiceReadiness({
      baseUrl: 'http://ticket-service:4001',
      fetch: send,
    });

    await expect(checkReadiness()).resolves.toBe(true);
    expect(send).toHaveBeenCalledWith(
      new URL('http://ticket-service:4001/ready'),
      expect.anything(),
    );
  });

  it('preserva o caminho da URL base', async () => {
    const send = respondingWith(200);
    const checkReadiness = createTicketServiceReadiness({
      baseUrl: 'http://gateway.test/tickets',
      fetch: send,
    });

    await checkReadiness();

    expect(send).toHaveBeenCalledWith(
      new URL('http://gateway.test/tickets/ready'),
      expect.anything(),
    );
  });

  it('não fica pronta quando o serviço responde 503', async () => {
    const checkReadiness = createTicketServiceReadiness({
      baseUrl: 'http://ticket-service:4001',
      fetch: respondingWith(503),
    });

    await expect(checkReadiness()).resolves.toBe(false);
  });

  it('não fica pronta quando a conexão falha', async () => {
    const checkReadiness = createTicketServiceReadiness({
      baseUrl: 'http://ticket-service:4001',
      fetch: () => Promise.reject(new TypeError('fetch failed')),
    });

    await expect(checkReadiness()).resolves.toBe(false);
  });

  it('desiste quando o serviço não responde dentro do prazo', async () => {
    const checkReadiness = createTicketServiceReadiness({
      baseUrl: 'http://ticket-service:4001',
      timeoutMs: 20,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error);
          });
        }),
    });

    await expect(checkReadiness()).resolves.toBe(false);
  });
});
