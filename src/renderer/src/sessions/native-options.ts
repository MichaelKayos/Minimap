import { GLANCE_IMAGE_NAME } from '../../../shared/sessions/native-context'
import {
  askingProfile,
  permittedNativeProfiles,
  type NativeCapabilities
} from '../../../shared/sessions/native-provider'
import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { m } from '../composables/use-i18n'

/** Ein Eintrag in einem Menü der Optionen einer nativen Session. */
export type OptionItem = { key: string; label: string; detail?: string; disabled?: boolean }

/** Eine Gruppe im Optionsmenü; `pending`: der Eintrag, dessen Wahl in seiner Zeile auf die Bestätigung wartet. */
export type OptionGroup = {
  kind: 'selection' | 'effort' | 'access'
  title: string
  selected: string
  items: OptionItem[]
  locked: boolean
  hint: string | undefined
  pending?: string | undefined
}

type Options = NativeDraft['options']

/**
 * Der Zugriff, den das Menü als gewählt zeigt (infrastructure/27, aus `use-native-options.ts`): beim
 * Planen `plan`, sonst der laufenden Session (`active`) oder des Entwurfs; Freigabe mit Befehlen
 * heißt `shell`.
 */
export function accessOf(planning: boolean, active: Options | undefined, options: Options): string {
  if (planning) return 'plan'
  const current = active ?? options
  return current.profile === 'approval' && current.shell ? 'shell' : current.profile
}

/**
 * Die Einträge im Menü „Zugriff“: nur lesen, planen (gesperrt, wenn es nicht geht), Dateien
 * freigeben (gesperrt ohne Freigabe), dazu Befehle erst fragen, freier Arbeitsbereich und ohne
 * Rückfrage (`full`), wenn der Anbieter sie kann.
 */
export function permissionItems(state: {
  profiles: readonly string[]
  /** Freigaben gehen (`approval` erlaubt). */
  approval: boolean
  /** Auch Befehle lassen sich freigeben. */
  commands: boolean
  planAvailable: boolean
  /** Ein Plan ist schon vorgemerkt. */
  planReserved: boolean
  /** Der Anbieter ist Claude Code. */
  claude: boolean
}): OptionItem[] {
  const words = m().nativeOptions
  const plan = m().nativePlan
  const rows: OptionItem[] = [
    { key: 'read-only', label: words.profiles['read-only'] },
    {
      key: 'plan',
      label: plan.title,
      detail: state.planReserved ? plan.reserved : plan.explanation,
      disabled: !state.planAvailable
    },
    {
      key: 'approval',
      label: state.approval ? words.fileApproval : words.profiles.approval,
      disabled: !state.approval
    }
  ]
  if (state.commands) rows.push({ key: 'shell', label: words.askFirst, detail: words.askCommands })
  // Claudes Arbeitsordnerprofil ändert nur Dateien; das von Codex führt auch Befehle in der Sandbox aus.
  if (state.profiles.includes('workspace'))
    rows.push({
      key: 'workspace',
      label: words.profiles.workspace,
      detail: state.claude ? words.autoEditHint : words.workspaceHint
    })
  if (state.profiles.includes('full')) rows.push({ key: 'full', label: words.profiles.full, detail: words.bypassHint })
  return rows
}

/**
 * Ob die Wahl eines Profils erst nach einer Bestätigung an Ort und Stelle wirkt (cli-aufrufe/40, Q11): `full`. Hängt nur an der Kennung, nicht an der Abbildung je Anbieter; eine Abweichung nimmt sie nicht weg.
 */
export function confirmsProfile(key: string): key is 'full' {
  return key === 'full'
}

export function selectModel(model: NativeCapabilities['models'][number], previous: string | null) {
  const effort = previous && model.efforts.includes(previous) ? previous : model.defaultEffort
  return { model: model.id, effort, adjusted: previous !== null && previous !== effort }
}

export function canApprove(data: NativeCapabilities) {
  return permittedNativeProfiles(data).includes('approval')
}

function nextProfile(
  data: NativeCapabilities,
  previous?: NativeDraft['options']
): Pick<NativeDraft['options'], 'profile' | 'shell'> {
  if (previous?.profile !== 'approval') return { profile: 'read-only' }
  const asking = askingProfile(data)
  return previous.shell ? asking : { profile: asking.profile }
}
/** Was das Optionsmenü vom Gespräch braucht; vor dem Start (rechte Seitenleiste) gibt es nur den Anbieter. */
export type OptionsState = NativeSnapshot | { phase: 'draft'; providerId: NativeSnapshot['providerId'] }

/** Das Modell, mit dem die Session lief (G22): des laufenden Laufs, sonst des letzten; vor dem ersten Lauf keines. */
export function sessionModel(snapshot: OptionsState | undefined): string | undefined {
  if (!snapshot || snapshot.phase === 'draft') return undefined
  return snapshot.phase === 'active' ? snapshot.config.model : snapshot.lastRun?.config.model
}

/**
 * Ob das Modell der Session Werkzeuge kann, aus ihrer Laufkonfiguration (G37): des laufenden Laufs, sonst des letzten.
 * Vor dem ersten Lauf, und bei Anbietern ohne Angabe, `undefined`.
 */
export function sessionTools(snapshot: OptionsState | undefined): boolean | undefined {
  return sessionAbilities(snapshot)?.tools
}

/** Die Optionen eines neuen Chats: das erste Modell und die Vorgabe „Erst fragen“, soweit der Anbieter sie kann. */
export function firstOptions(data: NativeCapabilities): NativeDraft['options'] | undefined {
  const options = nextOptions(data)
  return options && { ...options, ...askingProfile(data) }
}

function sessionAbilities(snapshot: OptionsState | undefined) {
  if (!snapshot || snapshot.phase === 'draft') return undefined
  return (snapshot.phase === 'active' ? snapshot.config : snapshot.lastRun?.config)?.abilities
}

/** Ob das Modell der Session in der Cloud läuft: `true` aus der Laufkonfiguration, sonst unbekannt. */
const sessionCloud = (snapshot: OptionsState | undefined): true | undefined => sessionAbilities(snapshot)?.cloud

/** Was die Zeile unter dem Eingabefeld über das Modell sagt; vor dem ersten Lauf gilt die Wahl im Entwurf (`chosen`). */
export const modelFacts = (snapshot: OptionsState | undefined, chosen: string | undefined) => ({
  model: sessionModel(snapshot) ?? chosen,
  tools: sessionTools(snapshot),
  cloud: sessionCloud(snapshot)
})

export function nextOptions(data: NativeCapabilities, previous?: NativeDraft['options']) {
  const model = data.models.find((item) => item.id === previous?.model) ?? data.models[0]
  if (!model || !data.profiles.includes('read-only')) return
  const { effort } = selectModel(model, previous?.effort ?? null)
  return {
    model: model.id,
    effort,
    ...nextProfile(data, previous)
  } satisfies NativeDraft['options']
}

export function referenceLabel(reference: NativeDraft['references'][number]): string {
  switch (reference.kind) {
    case 'attachment':
      return reference.name
    case 'glance':
      return GLANCE_IMAGE_NAME
    case 'skill':
      return reference.id
    case 'file':
      return reference.entry
    case 'lines':
      return reference.entry + ':' + reference.from + '–' + reference.to
    case 'review-line':
      return reference.entry + ':' + reference.line
    case 'quote':
      return reference.text
  }
}
