import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { WorktreeAtRiskLocalFiles } from '../../../../../../shared/worktree/removal/at-risk-local-files'

export type DeleteWorktreeLocalFilesState =
  | { status: 'checking' }
  | { status: 'unsupported' }
  | { status: 'complete'; files: WorktreeAtRiskLocalFiles }

const EMPTY_STATES: ReadonlyMap<string, DeleteWorktreeLocalFilesState> = new Map()

/** Git-ignored files are not warned on during worktree deletion, so skip the scan. */
export function useDeleteWorktreeAtRiskLocalFiles(_args: {
  isOpen: boolean
  deleteTargets: readonly Worktree[]
  repoMap: ReadonlyMap<string, Repo>
}): ReadonlyMap<string, DeleteWorktreeLocalFilesState> {
  return EMPTY_STATES
}
