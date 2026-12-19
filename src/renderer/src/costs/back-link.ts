/**
 * Der Zurück-Link einer Kostenseite (kosten/06, 07): Er führt dorthin, woher man
 * kam (der vorige Eintrag im Verlauf), und nennt es; ohne Verlauf eine Ebene
 * hinauf: von einer Seite aus kosten/07 zu ihrem Umfang darüber
 * (`parentScope`), von der Übersicht zu den Sessions.
 */
import type { CostData } from '../../../shared/costs/cost-data'
import { m } from '../composables/use-i18n'
import type { CostScope } from '../frame/pages'
import type { View } from '../frame/view-history'
import { parentScope, scopeTitle } from './scope'

type Names = Pick<CostData, 'names' | 'assignment' | 'sessions'>

const LABELS: Partial<Record<View['kind'], (view: View, data: Names | undefined) => string>> = {
  grid: () => m().sessionDialogs.lists.grid,
  worktree: () => m().sessionDialogs.lists.grid,
  features: () => m().workflow.features.title,
  board: () => m().workflow.features.title,
  costs: (view, data) => scopeTitle(data, view.kind === 'costs' ? view.scope : undefined)
}

interface BackLink {
  label: string
  /** `true`: Zurück im Verlauf; sonst eine Ebene hinauf. */
  history: boolean
  /** Ohne Verlauf auf einer Seite aus kosten/07: die Kostenseite darüber (`scope` fehlt bei der Übersicht). */
  up?: { scope?: CostScope }
}

export function costsBackLink(
  previous: View | undefined,
  here?: { data?: Names | undefined; scope?: CostScope | undefined }
): BackLink {
  const { data, scope } = here ?? {}
  if (previous) return { label: LABELS[previous.kind]?.(previous, data) ?? m().costs.page.back, history: true }
  if (!scope) return { label: m().sessionDialogs.lists.grid, history: false }
  const parent = data ? parentScope(data, scope) : undefined
  return { label: scopeTitle(data, parent), history: false, up: parent ? { scope: parent } : {} }
}
