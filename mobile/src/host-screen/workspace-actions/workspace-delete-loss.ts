import type { WorktreeAtRiskLocalFiles } from '../../../../src/shared/worktree/removal/at-risk-local-files'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../src/shared/execution-host/execution-host'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { folderIdOfSelector } from '../../../../src/shared/workspace/identity/workspace-scope'
import { useHostQuery } from '../../query/host-query'
import {
  gitStatusSummaryQuery,
  serverGitStatusSummaryQuery
} from '../../source-control/changes/mobile-git-status-query'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'

type AtRiskLocalFiles = Pick<WorktreeAtRiskLocalFiles, 'count' | 'samplePaths' | 'complete'>

export type WorkspaceDeleteLoss =
  | { kind: 'none' }
  | { kind: 'checking' }
  | { kind: 'unchecked' }
  | { kind: 'known'; changeCount: number; ignoredFiles: AtRiskLocalFiles | null }

/** Uncommitted changes on the row's host; git-ignored files are not warned on. */
export function useWorkspaceDeleteLoss(args: {
  hostId: string
  /** The client that reaches the row's host, or null when it can't be reached. */
  rowClient: RpcClient | null
  routeHost: ExecutionHostId | undefined
  row: Pick<Worktree, 'worktreeId' | 'isMainWorktree'>
}): WorkspaceDeleteLoss {
  const { hostId, rowClient, routeHost, row } = args
  const enabled = folderIdOfSelector(row.worktreeId) === undefined && row.isMainWorktree !== true
  const host = { hostId, client: enabled ? rowClient : null }
  const target = { exec: routeHost ?? LOCAL_EXECUTION_HOST_ID, worktree: row.worktreeId }
  const status = useHostQuery(
    routeHost ? serverGitStatusSummaryQuery : gitStatusSummaryQuery,
    host,
    target,
    {}
  )
  if (!enabled) {
    return { kind: 'none' }
  }
  if (!rowClient) {
    return { kind: 'unchecked' }
  }
  if (status.isPending) {
    return { kind: 'checking' }
  }
  if (status.data?.kind !== 'ready' || status.data.status.readError) {
    return { kind: 'unchecked' }
  }
  return {
    kind: 'known',
    changeCount: status.data.status.entries.length,
    ignoredFiles: null
  }
}
