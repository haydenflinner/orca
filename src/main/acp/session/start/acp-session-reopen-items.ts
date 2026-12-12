import { agentJournalItemKey } from '../../../../shared/agent-session/journal/agent-session-journal-item-key'
import { AGENT_JOURNAL_THREAD_SCOPE } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { ProviderTimelineEvent } from '../../../native-chat/agent-session-timeline/provider-timeline-event'
import { createLegacyProviderTimelineIdentityScheme } from '../../../native-chat/agent-session-timeline/provider-timeline-identity'

export function acpSessionNotRestoredItem(lostKey: string): string {
  return `session-not-restored:${lostKey}`
}

const ACP_POISONED_SESSION_ITEM = 'poisoned-session'

export function acpPoisonedSessionItemId(
  agent: AgentType,
  sessionId: string,
  providerSessionId: string
): string {
  const identity = createLegacyProviderTimelineIdentityScheme({ agent, sessionId }).item({
    namespace: providerSessionId,
    key: { source: 'provider', value: ACP_POISONED_SESSION_ITEM },
    family: 'item',
    thread: providerSessionId
  })
  return agentJournalItemKey(identity)
}

export function acpPoisonedSessionRow(providerSessionId: string): ProviderTimelineEvent {
  return {
    type: 'item.update',
    item: ACP_POISONED_SESSION_ITEM,
    body: { kind: 'status', text: '', presentation: 'poisoned-session' },
    join: { thread: providerSessionId, scope: AGENT_JOURNAL_THREAD_SCOPE }
  }
}
