import { ConsoleConversationResponseSchema, ErrorCode } from '@nexo/contracts';
import { ConversationStatus, DraftKind, DraftStatus, MessageAuthor } from '@nexo/domain';
import { SEED_USERS } from '@nexo/seed-data';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createInMemoryConversationEventBus } from '../../../src/adapters/events/in-memory-conversation-event-bus.ts';
import type { Draft } from '../../../src/application/model/draft.ts';
import { assumeConversation } from '../../../src/application/use-cases/console/assume-conversation.ts';
import { closeConversation } from '../../../src/application/use-cases/console/close-conversation.ts';
import { getConsoleConversation } from '../../../src/application/use-cases/console/get-console-conversation.ts';
import { listConsoleConversations } from '../../../src/application/use-cases/console/list-console-conversations.ts';
import { postAnalystMessage } from '../../../src/application/use-cases/console/post-analyst-message.ts';
import { returnConversation } from '../../../src/application/use-cases/console/return-conversation.ts';
import { seedApi } from '../../../src/seed/seed.ts';
import { FixedClock } from '../../support/fixed-clock.ts';
import { InMemoryApiStore } from '../../support/in-memory-api-store.ts';
import { authFixture, testPassword } from '../../support/password-fixture.ts';
import { RecordingMetrics } from '../../support/recording-metrics.ts';

const [ana, bruno, carla, , , , gabriela, henrique] = SEED_USERS;

async function setup() {
  const unitOfWork = new InMemoryApiStore();
  const clock = new FixedClock();
  const metrics = new RecordingMetrics();
  const eventBus = createInMemoryConversationEventBus();
  await seedApi(unitOfWork, clock.now(), testPassword, authFixture.passwordHasher);
  const waiting = await unitOfWork.conversations.findOpenByEmployee(bruno.id);
  const withAgent = await unitOfWork.conversations.findOpenByEmployee(carla.id);
  if (!waiting || !withAgent) {
    throw new Error('Conversas do seed ausentes');
  }
  return { unitOfWork, clock, metrics, eventBus, waiting, withAgent };
}

describe('consultas do console', () => {
  it('calcula o atraso do handoff em cada leitura e expõe apenas os dados públicos do funcionário', async () => {
    const deps = await setup();
    const query = { filter: 'FOR_YOU' } as const;
    const [before] = ConsoleConversationResponseSchema.array().parse(
      await listConsoleConversations(deps, gabriela, query),
    );
    expect(before).toMatchObject({
      id: deps.waiting.id,
      employee: { id: bruno.id, name: bruno.name, department: bruno.department },
      handoff: { overdue: false },
      lastMessagePreview: 'Conversa transferida para um analista.',
    });
    deps.clock.set(new Date('2026-12-09T14:00:00Z'));
    const [after] = await listConsoleConversations(deps, gabriela, query);
    expect(after?.employee).toEqual({
      id: bruno.id,
      name: bruno.name,
      department: bruno.department,
    });
    expect(after?.handoff?.overdue).toBe(true);
  });

  it('limita a lista a 100 conversas e usa uma prévia vazia sem mensagens', async () => {
    const deps = await setup();
    await deps.unitOfWork.run(async ({ users, conversations }) => {
      for (let index = 0; index < 101; index += 1) {
        const employeeId = randomUUID();
        await users.upsertMany([
          { ...ana, id: employeeId, email: `ana${String(index)}@example.com` },
        ]);
        await conversations.insert({
          id: randomUUID(),
          employeeId,
          status: ConversationStatus.WITH_AGENT,
          employeeMessageCount: 0,
          createdAt: deps.clock.now(),
          lastMessageAt: deps.clock.now(),
        });
      }
    });
    const result = await listConsoleConversations(deps, gabriela, { filter: 'WITH_AGENT' });
    expect(result).toHaveLength(100);
    expect(result.every(({ lastMessagePreview }) => lastMessagePreview === '')).toBe(true);
    expect(await listConsoleConversations(deps, gabriela, { filter: 'MINE' })).toEqual([]);
  });

  it('preserva a mensagem inteira no detalhe e evita cortar um par substituto na prévia', async () => {
    const deps = await setup();
    const preview = 'a'.repeat(119);
    const content = `${preview}🙂 resto da mensagem`;
    await deps.unitOfWork.messages.append({
      conversationId: deps.waiting.id,
      author: MessageAuthor.EMPLOYEE,
      authorId: bruno.id,
      content,
      createdAt: deps.clock.now(),
    });
    const detail = await getConsoleConversation(deps, deps.waiting.id);
    expect(detail.lastMessagePreview).toBe(preview);
    expect(detail.messages.at(-1)?.content).toBe(content);
    expect(detail.handoff?.summary).toBe('VPN caiu para o time comercial; INC-20320 crítico');
    await expect(getConsoleConversation(deps, randomUUID())).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});

describe('ações do analista', () => {
  it('atribui a conversa, grava a mensagem de sistema e observa a espera em segundos uma vez', async () => {
    const deps = await setup();
    const { waiting, unitOfWork, clock, metrics, eventBus } = deps;
    const published: Promise<unknown>[] = [];
    eventBus.subscribe({ conversationId: waiting.id }, (event) => {
      if (event.type === 'status') {
        published.push(unitOfWork.conversations.findById(event.conversationId));
      }
    });

    const view = await assumeConversation(deps, gabriela, waiting.id);
    await expect(assumeConversation(deps, henrique, waiting.id)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
    expect(view).toMatchObject({ status: 'WITH_ANALYST', assignedAnalystId: gabriela.id });
    expect(view.messages.at(-1)).toMatchObject({
      author: MessageAuthor.SYSTEM,
      content: 'Gabriela Torres assumiu a conversa.',
    });
    expect(await Promise.all(published)).toMatchObject([
      { status: 'WITH_ANALYST', assignedAnalystId: gabriela.id, assumedAt: clock.now() },
    ]);
    expect(metrics.calls.filter(({ method }) => method === 'observe')).toEqual([
      { method: 'observe', name: 'nexo_handoff_wait_seconds', value: 1_200 },
    ]);
  });

  it('só permite devolver a própria conversa e preserva o handoff e o instante da atribuição', async () => {
    const deps = await setup();
    const { waiting, unitOfWork, clock } = deps;
    await assumeConversation(deps, gabriela, waiting.id);
    await expect(returnConversation(deps, henrique, waiting.id)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });

    const returned = await returnConversation(deps, gabriela, waiting.id);
    expect(returned.status).toBe(ConversationStatus.WITH_AGENT);
    expect(returned).not.toHaveProperty('assignedAnalystId');
    expect(returned.messages.at(-1)).toMatchObject({
      author: MessageAuthor.SYSTEM,
      content: 'Conversa devolvida ao assistente.',
    });
    expect(await unitOfWork.conversations.findById(waiting.id)).toMatchObject({
      handoff: waiting.handoff,
      assumedAt: clock.now(),
    });
  });

  it('só permite fechar uma conversa atribuída a quem a assumiu', async () => {
    const deps = await setup();
    const { waiting, unitOfWork, clock } = deps;
    await assumeConversation(deps, gabriela, waiting.id);
    await expect(closeConversation(deps, henrique, waiting.id)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
    await closeConversation(deps, gabriela, waiting.id);
    expect(await unitOfWork.conversations.findById(waiting.id)).toMatchObject({
      status: 'CLOSED',
      closedAt: clock.now(),
      assignedAnalystId: gabriela.id,
    });
    await expect(closeConversation(deps, gabriela, waiting.id)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
  });

  it('cancela os rascunhos pendentes ao fechar e publica cada um antes do status', async () => {
    const deps = await setup();
    const { withAgent, unitOfWork, clock, metrics, eventBus } = deps;
    const draftFor = async (status: DraftStatus): Promise<Draft> => {
      const draft: Draft = {
        id: await unitOfWork.drafts.nextId(),
        conversationId: withAgent.id,
        status,
        payload: { kind: DraftKind.UPDATE, ticketId: 'INC-20320', message: 'Mais detalhes.' },
        createdAt: clock.now(),
        ...(status === DraftStatus.CONFIRMED
          ? { ticketId: 'INC-20320', decidedAt: clock.now() }
          : {}),
      };
      await unitOfWork.drafts.insert(draft);
      return draft;
    };
    const first = await draftFor(DraftStatus.PENDING);
    const second = await draftFor(DraftStatus.PENDING);
    const confirmed = await draftFor(DraftStatus.CONFIRMED);
    const events: string[] = [];
    eventBus.subscribe({ conversationId: withAgent.id }, (event) => {
      events.push(
        event.type === 'draft' ? `draft:${event.draft.id}:${event.draft.status}` : event.type,
      );
    });

    await closeConversation(deps, gabriela, withAgent.id);

    expect(await unitOfWork.drafts.findById(first.id)).toStrictEqual({
      ...first,
      status: DraftStatus.CANCELLED,
      decidedAt: clock.now(),
    });
    expect(await unitOfWork.drafts.findById(second.id)).toMatchObject({
      status: DraftStatus.CANCELLED,
    });
    expect(await unitOfWork.drafts.findById(confirmed.id)).toStrictEqual(confirmed);
    expect(events).toEqual([
      `draft:${first.id}:CANCELLED`,
      `draft:${second.id}:CANCELLED`,
      'status',
    ]);
    expect(metrics.calls.filter(({ name }) => name === 'nexo_drafts_total')).toEqual([
      {
        method: 'increment',
        name: 'nexo_drafts_total',
        labels: { kind: DraftKind.UPDATE, outcome: 'cancelled_on_close' },
      },
      {
        method: 'increment',
        name: 'nexo_drafts_total',
        labels: { kind: DraftKind.UPDATE, outcome: 'cancelled_on_close' },
      },
    ]);
  });

  it('mantém os rascunhos pendentes quando o fechamento é recusado', async () => {
    const deps = await setup();
    const { waiting, unitOfWork, clock } = deps;
    const draft: Draft = {
      id: await unitOfWork.drafts.nextId(),
      conversationId: waiting.id,
      status: DraftStatus.PENDING,
      payload: { kind: DraftKind.UPDATE, ticketId: 'INC-20320', message: 'Mais detalhes.' },
      createdAt: clock.now(),
    };
    await unitOfWork.drafts.insert(draft);
    await assumeConversation(deps, gabriela, waiting.id);

    await expect(closeConversation(deps, henrique, waiting.id)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
    expect(await unitOfWork.drafts.findById(draft.id)).toStrictEqual(draft);
  });

  it('fecha uma conversa com o assistente e mantém a data da última mensagem', async () => {
    const deps = await setup();
    const closed = await closeConversation(deps, gabriela, deps.withAgent.id);
    expect(closed.status).toBe(ConversationStatus.CLOSED);
    expect(closed.lastMessageAt).toBe(deps.withAgent.lastMessageAt.toISOString());
  });

  it('valida a atribuição antes de gravar uma mensagem e atualiza a prévia do console', async () => {
    const deps = await setup();
    const { waiting, clock, metrics } = deps;
    const request = { content: 'Estou verificando seu chamado.' };
    await expect(postAnalystMessage(deps, gabriela, waiting.id, request)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
    await assumeConversation(deps, gabriela, waiting.id);
    await expect(postAnalystMessage(deps, henrique, waiting.id, request)).rejects.toMatchObject({
      code: ErrorCode.CONVERSATION_STATE_CONFLICT,
    });
    clock.set(new Date('2026-12-09T12:01:00Z'));
    const message = await postAnalystMessage(deps, gabriela, waiting.id, request);
    expect(message).toMatchObject({
      author: MessageAuthor.ANALYST,
      authorId: gabriela.id,
      content: request.content,
      createdAt: '2026-12-09T12:01:00.000Z',
    });
    const [mine] = await listConsoleConversations(deps, gabriela, { filter: 'MINE' });
    expect(mine).toMatchObject({
      id: waiting.id,
      lastMessageAt: message.createdAt,
      lastMessagePreview: request.content,
    });
    expect(metrics.calls.filter(({ labels }) => labels?.author === MessageAuthor.ANALYST)).toEqual([
      { method: 'increment', name: 'nexo_messages_total', labels: { author: 'ANALYST' } },
    ]);
  });
});
