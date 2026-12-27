import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { LinkWriteResult } from '../../../shared/contract/studio-design-systems'
import type { HandoffResult } from '../../../shared/contract/studio-handoffs'
import { sessionByAnyId, type Session } from '../../../shared/session'
import { receivesStudioFeedback } from '../../../shared/studio/session-target'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../../shared/studio/ids'
import type { StudioEntry } from '../../../shared/studio/model'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import {
  applyAllIds,
  applyDelivery,
  applyPlan,
  applyTally,
  outcomeOf,
  prototypeBar,
  type ApplyOutcome,
  type ApplyTally
} from '../studio/design-system-apply'
import { useBrowserTabsStore } from './browser-tabs'
import { useEnvironmentStore } from './environment'
import { useSessionsStore } from './sessions'
import { useStudioStore } from './studio'
import { useStudioDesignSystemTabStore } from './studio-design-system-tab'
import { useStudioDesignSystemsStore } from './studio-design-systems'
import { useStudioHandoffsStore } from './studio-handoffs'
import { useTerminalsStore } from './terminals'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

/** Die IDs entstehen einmal mit der Vorschau, nicht je Klick (S7): Ein zweiter Klick legt nichts an. */
const newId = (): string => studioId('ho', Date.now(), crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES)))

/** Warum Wählen, Ignorieren, Rückgängig oder ein Auftrag nicht ging, als Schlüssel des Katalogs. */
type ApplyProblem = 'changed' | 'gone' | 'other'
const problemOf = (reason: string): ApplyProblem => (reason === 'changed' || reason === 'gone' ? reason : 'other')

/**
 * Ein Prototyp und sein Designsystem (design-systems/09, D11, D17, D18, D27,
 * D28, D30, N5): die Leiste am Prototyp, „Übernehmen“ und „Auf alle
 * übernehmen (n)“ mit Vorschau und Ergebniszeile, „Ignorieren“ mit
 * „Rückgängig“ bis zum Verlassen des Tabs und „Wählen …“. Zugestellt wird über
 * die Studio-Warteschlange (`studioHandoffs.apply`); geschrieben wird nur im
 * Hauptprozess, immer gegen den gelesenen Stand der Datei.
 */
export const useStudioDesignSystemApplyStore = defineStore('studio-design-system-apply', () => {
  const tabs = useBrowserTabsStore()
  const studio = useStudioStore()
  const sessions = useSessionsStore()
  const designSystems = useStudioDesignSystemsStore()
  const tab = useStudioDesignSystemTabStore()
  const handoffs = useStudioHandoffsStore()
  const environment = useEnvironmentStore()
  /** Die offene Vorschau: das Designsystem, seine Prototypen und je einer die ID ihres Auftrags. */
  const preview = ref<{ system: string; ids: string[]; requests: Record<string, string> }>()
  /** Die Ergebniszeile nach dem Senden, je Designsystem. */
  const result = ref<{ system: string } & ApplyTally>()
  /** „Ignoriert · Rückgängig“ (D30): der Hash von vorher und der Stand nach dem Ignorieren. */
  const ignored = ref<{ prototype: string; designSystem: string; previous: string | null; version: string }>()
  /** Der Prototyp, für den „Designsystem wählen“ offen ist. */
  const choosing = ref<string>()
  const pending = ref(false)
  const problem = ref<ApplyProblem>()

  const editable = (id: string): Editable | undefined => {
    const entry = studio.prototypes.find((one) => one.id === id)
    return entry?.kind === 'editable' ? entry : undefined
  }
  const sessionOf = (entry: Editable | undefined): Session | undefined => {
    const target = entry?.session ? sessionByAnyId([...(sessions.sessions ?? [])], entry.session) : undefined
    return target && receivesStudioFeedback(target) ? target : undefined
  }
  const hashOf = (system: string | undefined) => designSystems.systems.find(({ id }) => id === system)?.guidanceHash
  const deliveryOf = (prototype: string, system: string | undefined) =>
    applyDelivery(handoffs.snapshot.handoffs, prototype, hashOf(system))

  /** Die Leiste am offenen Prototyp. */
  const bar = computed(() => {
    const open = tab.prototype
    if (!open) return undefined
    const { record, system, relation } = open
    return prototypeBar({
      ignored: ignored.value?.prototype === record.id,
      relation,
      // Einen Token-Block hat nur eine Datei (D11): eine Dev-URL wartet nie auf Tokens.
      tokensWaiting: record.source?.kind === 'file' && designSystems.snapshot.tokensWaiting.includes(record.id),
      delivery: deliveryOf(record.id, system?.id),
      hasSession: !!sessionOf(record)
    })
  })

  /** Die Zeilen von „Prototypen (n)“ mit dem Stand ihres Auftrags. */
  const rows = computed(() => tab.rows.map((row) => ({ ...row, delivery: deliveryOf(row.id, tab.system?.id) })))
  /** „Auf alle übernehmen (n)“ (D27): nur Prototypen mit Session. */
  const applyAll = computed(() => applyAllIds(rows.value))

  /** Je Prototyp der Vorschau Name, Session und was geschähe. */
  const previewRows = computed(() =>
    (preview.value?.ids ?? []).flatMap((id) => {
      const entry = editable(id)
      if (!entry) return []
      const session = sessionOf(entry)
      return [{ id, name: entry.name, session, plan: applyPlan(session) }]
    })
  )
  const sendable = computed(() => previewRows.value.filter(({ plan }) => plan !== 'skip').length)

  // Den Tab verlassen macht „Ignorieren“ endgültig (D30) und schließt die Vorschau.
  watch(
    () => tabs.activeId,
    () => {
      ignored.value = undefined
      preview.value = undefined
      problem.value = undefined
    }
  )

  /** „Übernehmen“ oder „Auf alle übernehmen (n)“: die Vorschau, noch nichts gesendet. */
  function openPreview(system: string, ids: readonly string[]): void {
    if (!ids.length) return
    problem.value = undefined
    preview.value = { system, ids: [...ids], requests: Object.fromEntries(ids.map((id) => [id, newId()])) }
  }

  function closePreview(): void {
    preview.value = undefined
  }

  /** Läuft schon eine Anfrage, geschieht nichts; gescheitert ist sie ein Grund, keine Ausnahme. */
  async function run<T extends LinkWriteResult | HandoffResult>(request: () => Promise<T>, what: string) {
    try {
      return await request()
    } catch (error) {
      reportError(what, error)
      return undefined
    }
  }

  /** Ein Auftrag der Vorschau: anlegen und zustellen; bei `resume` erst fortsetzen (`nextAccess`). */
  async function sendOne(id: string, request: string): Promise<ApplyOutcome> {
    const session = sessionOf(editable(id))
    if (!session) return 'skipped'
    const plan = applyPlan(session)
    const sent = await run(
      () => api.studioHandoffs.apply({ id: request, prototype: id, session: session.id }),
      'Übernehmen-Auftrag anlegen'
    )
    if (!sent || 'reason' in sent) return 'failed'
    if (plan !== 'resume') return outcomeOf(sent.state)
    await useTerminalsStore().resume(session.id)
    const delivered = await run(() => api.studioHandoffs.deliver({ id: request }), 'Übernehmen-Auftrag zustellen')
    return delivered && !('reason' in delivered) ? outcomeOf(delivered.state) : 'failed'
  }

  /** „n Aufträge senden“: Erst das stellt zu (D27); danach die Ergebniszeile, nur in derselben Umgebung. */
  async function confirm(): Promise<void> {
    const open = preview.value
    if (!open || pending.value) return
    pending.value = true
    const here = environment.staysHere()
    try {
      const outcomes: ApplyOutcome[] = []
      for (const id of open.ids) if (here()) outcomes.push(await sendOne(id, open.requests[id] ?? newId()))
      preview.value = undefined
      if (here()) result.value = { system: open.system, ...applyTally(outcomes) }
    } finally {
      pending.value = false
    }
  }

  /**
   * Eine Schreibanfrage an der Verknüpfung; `true`, wenn sie ging. Antwortet
   * sie nach einem Wechsel der Umgebung, zählt sie dort nicht: `undefined`.
   */
  async function write(request: () => Promise<LinkWriteResult>, what: string): Promise<LinkWriteResult | undefined> {
    if (pending.value) return undefined
    pending.value = true
    problem.value = undefined
    const here = environment.staysHere()
    try {
      const written = await run(request, what)
      if (!here()) return undefined
      if (written && 'reason' in written) problem.value = problemOf(written.reason)
      return written
    } finally {
      pending.value = false
    }
  }

  /** „Ignorieren“ (D17): setzt den Hash auf den aktuellen; bis zum Verlassen des Tabs „Rückgängig“ (D30). */
  async function ignore(id: string): Promise<void> {
    const entry = editable(id)
    const link = entry?.designSystem
    if (!entry || !link) return
    const request = { prototype: id, version: entry.version, designSystem: link.id }
    const written = await write(() => api.studioDesignSystems.ignore(request), 'Ignorieren')
    if (written && 'ok' in written)
      ignored.value = { prototype: id, designSystem: link.id, previous: link.guidanceHash, version: written.version }
  }

  /**
   * „Rückgängig“: der Hash von vorher, gegen den Stand nach dem Ignorieren.
   * Geändert inzwischen (`changed`), endet das Angebot; jeder andere Grund
   * lässt es stehen, für einen neuen Versuch.
   */
  async function undo(): Promise<void> {
    const before = ignored.value
    if (!before) return
    const { prototype, version, designSystem, previous } = before
    const request = { prototype, version, designSystem, guidanceHash: previous }
    const written = await write(() => api.studioDesignSystems.restoreHash(request), 'Hash zurücksetzen')
    if (written && ('ok' in written || written.reason === 'changed')) ignored.value = undefined
  }

  /** „Designsystem wählen“: verknüpfen, wechseln oder lösen; der Prototyp steht danach auf „geändert“ (D28). */
  async function choose(id: string, designSystem: string | null): Promise<boolean> {
    const entry = editable(id)
    if (!entry || (entry.designSystem?.id ?? null) === designSystem) return false
    const request = { prototype: id, version: entry.version, designSystem }
    const written = await write(() => api.studioDesignSystems.choose(request), 'Verknüpfung ändern')
    if (written && 'ok' in written) ignored.value = undefined
    return !!written && 'ok' in written
  }

  return {
    preview,
    result,
    ignored,
    choosing,
    pending,
    problem,
    bar,
    rows,
    applyAll,
    previewRows,
    sendable,
    openPreview,
    closePreview,
    confirm,
    ignore,
    undo,
    choose,
    /** „Zurückhalten“ an einem wartenden Auftrag (N5). */
    hold: (id: string) => handoffs.hold(id),
    /** Ohne Session: der Dialog „Neue Session“ für den Prototyp, wie überall im Studio. */
    newSession: (id: string) => studio.newSessionFor(id)
  }
})
