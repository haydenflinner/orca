import type { AgentModelCatalogReadOperation } from '../../agent-model-catalog/agent-model-catalog-operation'
import type { StructuredAgentSessionMutationContext } from '../operations/structured-agent-session-mutation-context'
import { journalOpenReadRefusal } from '../../agent-session-journal/replay/journal-open-failure'
import { structuredAgentSessionCatalogScopeOwned } from './structured-agent-session-catalog-reads'
import { withinAgentModelCatalogRead } from '../../agent-model-catalog/agent-model-catalog-operation'

export type StructuredAgentSessionOptionsReadContext = Pick<
  StructuredAgentSessionMutationContext,
  'deps' | 'serialize' | 'openConversation' | 'conversation'
> &
  Partial<Pick<StructuredAgentSessionMutationContext, 'deliveryOrder'>>

export function readCurrentStructuredAgentSessionOptions(
  context: StructuredAgentSessionOptionsReadContext,
  sessionId: string,
  operation: AgentModelCatalogReadOperation | undefined,
  allowJoin: boolean
) {
  const { adapter } = context.deps
  return context.serialize(sessionId, async () => {
    const session = await context.openConversation(sessionId).catch((error: unknown) => {
      throw journalOpenReadRefusal(error, context.deps.logger, sessionId)
    })
    const child = session?.child
    if (child && child.phase !== 'starting' && !adapter.readOptions) {
      throw new Error('structured_agent_session_options_unsupported')
    }
    const pending =
      child && child.phase !== 'starting' && allowJoin
        ? context.deliveryOrder?.optionsReady(sessionId)
        : undefined
    if (pending) {
      return { kind: 'pending' as const, pending, records: undefined }
    }
    const observed =
      child && child.phase !== 'starting'
        ? await adapter.readOptions?.({ sessionId, fence: child.fence })
        : undefined
    const scope = () =>
      structuredAgentSessionCatalogScopeOwned(
        context.deps,
        {
          agent: context.deps.store.getConversation(sessionId)?.provider ?? '',
          sessionId
        },
        session ?? undefined
      )
    const records = context.deps.modelCatalog
      ? operation
        ? await withinAgentModelCatalogRead(operation, scope)
        : await scope()
      : undefined
    if (!child || child.phase === 'starting') {
      return { kind: 'rest' as const, records }
    }
    return {
      kind: 'live' as const,
      records,
      session,
      child,
      options: observed ?? null
    }
  })
}
