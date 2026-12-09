import type { WorktreeAtRiskLocalFiles } from '../../../../shared/worktree/removal/at-risk-local-files'
import type { GitRuntimeOptions } from '../../command-runner/git-runtime-options'
import { createAbortError } from '../../command-runner/process-capture/abort-error'

/** Git-ignored files are intentionally not warned on during worktree removal or cleanup. */
export async function readWorktreeAtRiskLocalFiles(args: {
  worktreePath: string
  mainCheckoutPath: string | null
  gitOptions?: GitRuntimeOptions
  deadlineMs?: number
}): Promise<WorktreeAtRiskLocalFiles> {
  if (args.gitOptions?.signal?.aborted) {
    throw createAbortError()
  }
  return {
    count: 0,
    samplePaths: [],
    paths: [],
    complete: true
  }
}
