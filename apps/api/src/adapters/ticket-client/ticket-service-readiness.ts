interface TicketServiceReadinessOptions {
  baseUrl: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export function createTicketServiceReadiness({
  baseUrl,
  timeoutMs = 1_000,
  fetch: send = globalThis.fetch,
}: TicketServiceReadinessOptions): () => Promise<boolean> {
  const readyUrl = new URL(baseUrl);
  readyUrl.pathname = `${readyUrl.pathname.replace(/\/$/, '')}/ready`;

  return async () => {
    try {
      const response = await send(readyUrl, { signal: AbortSignal.timeout(timeoutMs) });
      await response.body?.cancel();
      return response.ok;
    } catch {
      return false;
    }
  };
}
