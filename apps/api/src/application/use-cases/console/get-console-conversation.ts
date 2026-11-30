import { NotFoundError } from '@nexo/server-kit';
import type { Clock } from '../../ports/clock.ts';
import type { UnitOfWork } from '../../ports/unit-of-work.ts';
import {
  type ConsoleConversationDetail,
  readConsoleConversationDetail,
} from '../../views/console-conversation-view.ts';

interface GetConsoleConversationDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
}

export function getConsoleConversation(
  { unitOfWork, clock }: GetConsoleConversationDependencies,
  id: string,
): Promise<ConsoleConversationDetail> {
  return unitOfWork.run(async (store) => {
    const conversation = await store.conversations.findById(id);
    if (!conversation) {
      throw new NotFoundError('Conversa não encontrada');
    }
    return readConsoleConversationDetail(store, conversation, clock.now());
  });
}
