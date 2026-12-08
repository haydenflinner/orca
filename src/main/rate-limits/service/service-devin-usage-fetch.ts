import { readDevinCredentials } from '../providers/devin/devin-credentials'
import { fetchDevinRateLimits } from '../providers/devin/devin-usage-fetcher'
import type { ProviderRateLimits } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import {
  settleSiblingProviderFetch,
  settleSiblingProviderResult,
  type SettledProviderResult
} from './service-sibling-provider-result'

export type DevinUsageHost = {
  providerSignal: () => AbortSignal
  getCurrent: () => ProviderRateLimits | null
  setCurrent: (devin: ProviderRateLimits | null) => void
  setConfigured: (configured: boolean) => void
  withFetchingStatus: (prev: ProviderRateLimits | null) => ProviderRateLimits
  applyStalePolicy: (
    fresh: ProviderRateLimits,
    previous: ProviderRateLimits | null
  ) => ProviderRateLimits
  trackFailureStreak: (reading: ProviderRateLimits) => void
}

export type DevinUsageFetchTask = {
  promise: Promise<SettledProviderResult>
  abort: () => void
  resolve: (settled: SettledProviderResult) => ProviderRateLimits
}

// Credential probing runs concurrently so a cancel still lands before account attribution resolves.
export function startDevinUsageFetch(
  host: DevinUsageHost,
  signal: AbortSignal
): DevinUsageFetchTask {
  const previous = host.getCurrent()
  const beforeFetch = host.withFetchingStatus(previous)
  if (beforeFetch !== previous) {
    host.setCurrent(beforeFetch)
  }
  const cycle = new AbortController()
  const fetchSignal = AbortSignal.any([signal, host.providerSignal(), cycle.signal])
  const promise = settleSiblingProviderFetch(
    readDevinCredentials().then(async (credentialReadResult) => {
      host.setConfigured(credentialReadResult.status === 'ok')
      return fetchDevinRateLimits({ signal: fetchSignal, credentialReadResult })
    })
  )
  return {
    promise,
    abort: () => cycle.abort(),
    resolve: (settled) => {
      const devin = settleSiblingProviderResult('devin', settled)
      host.trackFailureStreak(devin)
      return host.applyStalePolicy(devin, previous)
    }
  }
}
