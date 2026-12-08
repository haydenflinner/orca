import { isZcodeUsageCredentialCurrent } from '../providers/zcode/zcode-usage-credentials'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import {
  settleSiblingProviderResult,
  type SettledProviderResult
} from './service-sibling-provider-result'

export function resolveZcodeCycleState(options: {
  shouldApply: boolean
  configChanged: boolean
  settled: SettledProviderResult
  previous: ProviderRateLimits | null
  current: ProviderRateLimits | null
  applyStalePolicy: (
    fresh: ProviderRateLimits,
    previous: ProviderRateLimits | null
  ) => ProviderRateLimits
  onSettled: (reading: ProviderRateLimits) => void
}): ProviderRateLimits | null {
  if (!options.shouldApply) {
    return options.current
  }
  const settled = settleSiblingProviderResult('zcode', options.settled)
  // A plan-account switch mid-refresh reads as unavailable rather than as a new error streak.
  const zcode = isZcodeUsageCredentialCurrent(settled)
    ? settled
    : {
        ...settled,
        status: 'unavailable' as const,
        session: null,
        weekly: null,
        monthly: null,
        error: 'ZCode Coding Plan account changed during refresh'
      }
  options.onSettled(zcode)
  if (options.configChanged) {
    return zcode
  }
  const previousAccount = options.previous?.usageMetadata?.authProvenance
  const zcodeAccount = zcode.usageMetadata?.authProvenance
  const sameAccount =
    previousAccount !== undefined && zcodeAccount !== undefined && previousAccount === zcodeAccount
  return zcode.status === 'error' && !sameAccount
    ? zcode
    : options.applyStalePolicy(zcode, options.previous)
}
