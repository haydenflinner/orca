import type { AcpDialect } from '../acp-dialects/acp-dialect'
import type { SessionConfigOption } from '../generated/acp-protocol.generated'

type SelectOption = Extract<SessionConfigOption, { type: 'select' }>

type SelectLookup = (category: string) => SelectOption | null
type IdSelectLookup = (id: string | undefined) => SelectOption | null

export function acpPermissionCategory(dialect: AcpDialect): string {
  return dialect.permissionConfig?.category ?? 'mode'
}

export function acpPermissionConfigId(dialect: AcpDialect, select: SelectLookup): string {
  return select(acpPermissionCategory(dialect))?.id ?? dialect.permissionConfig?.defaultId ?? 'mode'
}

export function acpHasPermissionConfigOption(
  dialect: AcpDialect,
  select: SelectLookup,
  idSelect: IdSelectLookup
): boolean {
  return (
    select(acpPermissionCategory(dialect)) !== null ||
    idSelect(dialect.permissionConfig?.defaultId) !== null
  )
}

export function acpReportedPermissionMode(
  dialect: AcpDialect,
  applied: ReadonlyMap<string, string>,
  values: Readonly<Partial<Record<string, string>>> | undefined,
  select: SelectLookup
): string | null {
  if (!values) {
    return applied.get('permissionMode') ?? null
  }
  const current = select(acpPermissionCategory(dialect))?.currentValue
  return current
    ? (Object.entries(values).find(([, value]) => value === current)?.[0] ?? null)
    : null
}
