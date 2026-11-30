export interface DecisionRuleCheck {
  id: string;
  passed: boolean;
  label: string;
}

export interface MessageDecisionMeta {
  intent: string;
  action: string;
  confidence: number;
  confidenceReasons: string[];
  ruleChecks?: DecisionRuleCheck[];
  model?: string;
  latencyMs?: number;
}

export interface MessagePresentationMeta {
  steps?: string[];
  question?: string;
  quickReplies?: string[];
  selectedReply?: string;
  decision?: MessageDecisionMeta;
}
