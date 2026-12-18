/**
 * Die Prüfschritte im Prüftab (design-studio/20, Konzept §8): Ausschnitt,
 * Erwartung und Aufnahme („Nur beobachten“), Route derselben Herkunft und Klick
 * („Lesen und testen“). Freigabe und Umfang hat das Gateway schon geprüft;
 * direkt vor jeder Eingabe in die Seite fragt `allowed()` noch einmal, damit ein
 * Widerruf während des Schritts greift. App-geprüfte Aussagen tragen einen Beleg
 * mit Herkunft, Zeit und Viewport (N4); Werte von Feldern liest der Schritt nie.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { BrowserReason, DocumentRef, GuestState, TabSource } from '../../shared/browser'
import type { CaptureResult } from '../../shared/browser-capture'
import type { PageRect } from '../../shared/browser-marking'
import type { Refused } from '../../shared/file-problem'
import {
  checkRef,
  MAX_SNAPSHOT_ELEMENTS,
  MAX_SNAPSHOT_NAME,
  readCheckRef,
  type CheckEvidence,
  type CheckFinding,
  type CheckInput,
  type CheckTool
} from '../../shared/studio/check-tab'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { BrowserHost } from '../ports/browser-host'
import type { WindowConnection } from '../ports/connection'

type Owner = Pick<WindowConnection, 'id' | 'pageId' | 'isClosed' | 'send'>

/** Ein Prüftab, wie die Prüfschritte ihn sehen. */
export interface CheckTabView {
  owner: Owner
  guest: GuestState
  source: TabSource | undefined
}

/** Was die Schritte vom Browser-Studio brauchen. */
interface CheckTabs {
  checkTab(tabId: string): CheckTabView | undefined
  navigate(
    owner: Owner,
    tabId: string,
    action: { kind: 'load'; source: TabSource },
    allowed?: () => boolean
  ): Promise<{ documentEpoch: number } | Refused<BrowserReason>>
  capture(
    owner: Owner,
    root: AbsolutePath,
    area: { tabId: string; documentEpoch: number; rect: PageRect }
  ): Promise<CaptureResult>
}

/** Ein Schritt: angenommen mit Ergebnis (und Beleg) oder abgewiesen. */
type CheckAnswer = { ok: true; result: unknown; evidence?: CheckEvidence } | { reason: StudioRefusal }

interface CheckRunParts {
  host: Pick<BrowserHost, 'candidates' | 'outline' | 'pageFacts' | 'press'>
  studio: CheckTabs
  now(): number
}

/** Was der Prüftab gerade zeigt, oder warum nicht. */
interface Shown {
  document: DocumentRef
  source: TabSource | undefined
  route: string
  viewport: { width: number; height: number }
}

/** Ein Problem der Seite ist kein Abweis: Der Agent bekommt es als Ergebnis und kann neu lesen. */
const failed = (reason: BrowserReason): CheckAnswer => ({ ok: true, result: { failed: reason } })

/** Die Herkunft für den Beleg: die Dev-Herkunft oder die Datei des Prototyps. */
const originOf = (source: TabSource | undefined): string =>
  source === undefined ? '' : source.kind === 'url' ? source.origin : source.path

function routeOf(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.pathname
  } catch {
    return '/'
  }
}

export function createCheckRun(parts: CheckRunParts) {
  const { host, studio } = parts

  async function shown(tabId: string): Promise<Shown | CheckAnswer> {
    const tab = studio.checkTab(tabId)
    if (!tab || tab.guest.crashed) return { reason: 'no-check-tab' }
    const document = { tabId, documentEpoch: tab.guest.documentEpoch }
    const facts = await host.pageFacts(document, { roles: [], keys: [] })
    if ('reason' in facts) return failed(facts.reason)
    return { document, source: tab.source, route: routeOf(tab.guest.url), viewport: facts.viewport }
  }

  function evidence(at: Shown, finding: CheckFinding, passed: boolean): CheckEvidence {
    return {
      finding,
      passed,
      origin: originOf(at.source),
      at: new Date(parts.now()).toISOString(),
      viewport: at.viewport
    }
  }

  async function snapshot(at: Shown): Promise<CheckAnswer> {
    const found = await host.candidates(at.document)
    if ('reason' in found) return failed(found.reason)
    const elements = found.slice(0, MAX_SNAPSHOT_ELEMENTS).map(({ backendNodeId, role, name }) => ({
      ref: checkRef(at.document.documentEpoch, backendNodeId),
      role,
      name: name.slice(0, MAX_SNAPSHOT_NAME)
    }))
    return { ok: true, result: { route: at.route, viewport: at.viewport, elements } }
  }

  async function expect(at: Shown, input: CheckInput<'check_expect'>): Promise<CheckAnswer> {
    if (input.kind === 'route') {
      const passed = at.route === input.route
      const finding: CheckFinding = { kind: 'route', route: input.route }
      return { ok: true, result: { passed, route: at.route }, evidence: evidence(at, finding, passed) }
    }
    const found = await host.candidates(at.document)
    if ('reason' in found) return failed(found.reason)
    const match = found.find(
      ({ role, name }) => name.trim() === input.name.trim() && (input.role === undefined || role === input.role)
    )
    let passed = false
    if (match) {
      const box = await host.outline({ ...at.document, backendNodeId: match.backendNodeId })
      passed =
        !('reason' in box) &&
        box.width > 0 &&
        box.height > 0 &&
        box.x < at.viewport.width &&
        box.y < at.viewport.height &&
        box.x + box.width > 0 &&
        box.y + box.height > 0
    }
    const finding: CheckFinding = { kind: 'visible', role: match?.role ?? input.role ?? '', name: input.name }
    return { ok: true, result: { passed }, evidence: evidence(at, finding, passed) }
  }

  async function capture(at: Shown, owner: Owner, root: AbsolutePath) {
    const rect = { x: 0, y: 0, width: at.viewport.width, height: at.viewport.height }
    const taken = await studio.capture(owner, root, { ...at.document, rect })
    if ('reason' in taken) return { ok: true as const, result: { failed: taken.reason } }
    const finding: CheckFinding = { kind: 'capture', capture: taken.captureId }
    return { ok: true as const, result: { capture: taken.captureId }, evidence: evidence(at, finding, true) }
  }

  return {
    /**
     * Ein Schritt im Prüftab `tabId`; `root` ist die Umgebung (Ablage der
     * Aufnahmen). `allowed()` gilt direkt vor jeder Eingabe in die Seite.
     */
    async run(
      tabId: string,
      root: AbsolutePath,
      tool: CheckTool,
      input: CheckInput<CheckTool>,
      allowed: () => boolean
    ): Promise<CheckAnswer> {
      const at = await shown(tabId)
      if ('ok' in at || 'reason' in at) return at
      const tab = studio.checkTab(tabId)
      if (!tab) return { reason: 'no-check-tab' }
      if (tool === 'check_snapshot') return snapshot(at)
      if (tool === 'check_expect') return expect(at, input as CheckInput<'check_expect'>)
      if (tool === 'check_capture') return capture(at, tab.owner, root)
      if (!allowed()) return { reason: 'approval-revoked' }
      if (tool === 'check_open') {
        const { route } = input as CheckInput<'check_open'>
        if (at.source?.kind !== 'url') return failed('invalid-address')
        const opened = await studio.navigate(
          tab.owner,
          tabId,
          {
            kind: 'load',
            source: { kind: 'url', origin: at.source.origin, route }
          },
          allowed
        )
        return 'reason' in opened ? failed(opened.reason) : { ok: true, result: { route } }
      }
      const ref = readCheckRef((input as CheckInput<'check_click'>).ref)
      if (!ref || ref.documentEpoch !== at.document.documentEpoch) return failed('stale-document')
      const pressed = await host.press({ ...at.document, backendNodeId: ref.node }, allowed)
      return pressed === true ? { ok: true, result: { clicked: true } } : failed(pressed.reason)
    }
  }
}

export type CheckRun = ReturnType<typeof createCheckRun>
