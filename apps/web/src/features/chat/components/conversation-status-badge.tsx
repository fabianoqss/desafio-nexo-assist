import type { ConversationResponse } from '@nexo/contracts';
import { CONVERSATION_STATUS_META } from '../chat-labels.ts';

interface ConversationStatusBadgeProps {
  status: ConversationResponse['status'];
}

export function ConversationStatusBadge({ status }: ConversationStatusBadgeProps) {
  const meta = CONVERSATION_STATUS_META[status];

  return (
    <div
      role="status"
      className={`flex shrink-0 items-center gap-[7px] rounded-full px-2.5 py-[5px] ${meta.containerClass}`}
    >
      <span aria-hidden className={`size-[7px] shrink-0 rounded-full ${meta.dotClass}`} />
      <span className={`text-[12.5px] font-semibold whitespace-nowrap ${meta.textClass}`}>
        {meta.label}
      </span>
    </div>
  );
}
