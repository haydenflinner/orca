import type { AcpDialect } from '../acp-dialects/acp-dialect'

/** A restored native option the host never wrote counts as matching when the current values say it does. */
export function acpMatchesNativeRestoredOption(args: {
  key: 'model' | 'effort'
  value: string
  resolvesConfig: boolean
  picked: ReadonlySet<string>
  unobservedCurrent: ReadonlySet<string>
  dialect: AcpDialect
  current: Readonly<Record<string, string | undefined>>
  concreteModelId: string | undefined
}): boolean {
  const { key, value, dialect, current } = args
  if (
    !value ||
    args.resolvesConfig ||
    args.picked.has(key) ||
    args.unobservedCurrent.has(key) ||
    (key === 'model' && dialect.requiresModelWrite)
  ) {
    return false
  }
  const native = (key === 'model' && dialect.chatModelIds?.get(value)) || value
  if (key !== 'model') {
    return current.effort === native
  }
  const concrete = args.unobservedCurrent.has('effort') ? current.model : args.concreteModelId
  return concrete !== undefined && (current.model === native || concrete === native)
}
