import type { SubmissionRejectionFact } from '../../../shared/agent-session/failures/agent-session-failure'
import type { AgentJournalDispatchRejection } from '../../../shared/agent-session/failures/agent-session-failure-words'
import type { AgentJournalItemIdentity } from '../../../shared/agent-session/journal/agent-session-journal-identity'
import type { AcpDialect } from '../acp-dialects/acp-dialect'
import type { AcpAgentError } from '../transport/acp-errors'
import type { AcpStructuredConnection } from '../process/acp-structured-connection'
import type { AcpStructuredLane } from '../journal/acp-structured-lane'
import type { ContentBlock } from '../generated/acp-protocol.generated'

/** An admitted send awaiting the provider; `side` asks for the agent's read-only chain. */
export type AcpSend = {
  clientMessageId: string
  prompt: ContentBlock[]
  requestedAt: number
  side?: boolean
  /** Host-owned prompts (compaction) reject mid-turn joins: steers queue and cancel. */
  exclusive?: boolean
}

export type AcpDispatchSettlement = { clientMessageId: string } & (
  | { providerIdentity: AgentJournalItemIdentity }
  | ({ state: 'rejected' } & AgentJournalDispatchRejection)
  | { state: 'unknown'; reason: string }
)

export type AcpStructuredTurnsDeps = {
  connection: Pick<AcpStructuredConnection, 'prompt' | 'cancel' | 'requestExtension'>
  steeringSessionId?: string
  withdrawRequests: () => void
  /** Withdraw requests the agent abandoned when this prompt answered. */
  withdrawPromptRequests?: (clientMessageId: string) => void
  lane: AcpStructuredLane
  dialect?: AcpDialect
  agentName: string
  /** The agent takes concurrent prompts on a named side chain ("cognition.ai/chains"). */
  chains?: boolean
  /** The agent steers the running turn with a concurrent prompt ("cognition.ai/midTurnPrompts"). */
  midTurnPrompts?: boolean
  /** The agent's own command for /compact. */
  compactCommand?: string
  now: () => number
  settle: (settlement: AcpDispatchSettlement) => void
  /** Replace the child so the next send reopens the session. */
  sessionLost: (error: Error) => void
  /** The agent had no model for the prompt, which it may word like a sign-in failure. */
  modelRefusal?: (error: AcpAgentError) => SubmissionRejectionFact | undefined
  /** A lost session may be kept when a fresh session cannot have poisoned it. */
  keepSessionAfterLoss?: (error: Error) => boolean
  cancelGraceMs?: number
  onCancelTimeout?: (clientMessageId: string) => void
}
