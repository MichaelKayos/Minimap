/**
 * Die Prüftab-Freigaben je Fenster (design-studio/20, Q19, S10, Konzept §8):
 * „Prüftab freigeben“ bindet den Prüftab des Fensters an die Identität der
 * Session (ihren jüngsten Grant) mit Umfang und Ablauf; die Schritte des
 * Werkzeugs laufen dann in diesem Tab. Die Freigabe endet mit „Widerrufen“,
 * Ablauf (höchstens 15 Minuten), Schließen oder Absturz des Prüftabs, dem Ende
 * des Fensters (Schließen, Neu laden, Wechsel der Umgebung) und dem Ende der
 * Identität (Crash der Session, neuer Start). Das Ende des Fensters beendet nur
 * die Freigabe: Die Identität gehört der Session, `report_result` schreibt weiter
 * in die Umgebung ihres Starts (S10). Freigeben geht nur im Fenster dieser Umgebung.
 * Danach geht keine Eingabe mehr in den Prüftab: Das Gateway weist ab, und
 * direkt vor jeder Eingabe fragt der Schritt noch einmal nach.
 *
 * Bindung je Aufruf (agent-driven-interactions/62): Ein Schritt gilt nur unter der
 * Freigabe, unter der er begann (`serial`), auch vor der Rückgabe; ein verspätetes
 * Ergebnis geht weder an den Agenten noch als Beleg an den Auftrag. Ein Verweis
 * gilt nur, wenn ihn der letzte Ausschnitt dieser Freigabe nannte: Eine neue
 * Freigabe, ein anderer Grant oder ein neues Dokument erben keine alten Verweise.
 * `dev_close` beendet mit der Freigabe auch den Prüftab dieses Grants. Eine Aufnahme, deren Schritt verspätet endet,
 * löscht der Schritt aus der Ablage.
 *
 * `dev_refresh` (agent-driven-interactions/63) lädt die Quelle als neue Fassung in den Prüftab (`dev-refresh.ts`).
 * Erst nach der Prüfung vor der Rückgabe zählt die Fassung: Die alten Verweise enden, das Fenster erfährt die neue
 * Fassung, die Nutzeransicht bleibt, wie sie ist. Jeder Beleg trägt die Fassung, in der er entstand.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { BrowserHostEvent, TabSource } from '../../shared/browser'
import { studioCheck, type ApproveResult } from '../../shared/contract/studio-check'
import type { CheckEvidence, CheckScope, CheckTabState, CheckTool } from '../../shared/studio/check-tab'
import { asObject } from '../../shared/util/as-object'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import type { WindowConnection } from '../ports/connection'
import { finishRefresh, refreshStep, type RefreshParts } from './dev-refresh'
import { createDevVersions, versionKey, type DevVersions } from './dev-versions'
import { defaultTimer } from './timer'
import type { ToolGrant } from './tool-gateway'
import type { StudioTool } from './tool'

type Owner = Pick<WindowConnection, 'id' | 'pageId' | 'isClosed' | 'send'>
type Answer = { ok: true; result?: unknown } | { reason: StudioRefusal }
type StepAnswer = Awaited<ReturnType<CheckApprovalParts['run']>>

interface CheckApprovalParts {
  tool: Pick<StudioTool, 'grantOf' | 'approvals' | 'recordCheck'>
  /** Der Prüftab mit dieser Kennung und sein Fenster; `undefined` für jeden anderen Tab. */
  checkTab(tabId: string):
    | {
        owner: Pick<WindowConnection, 'pageId'>
        prototypeId?: string | undefined
        source?: TabSource | undefined
        root?: string | undefined
      }
    | undefined
  /** Schließt den Prüftab des Fensters (`dev_close`). */
  closeTab?: ((owner: Owner, tabId: string) => Promise<void>) | undefined
  /** Ein Schritt im Prüftab (`createCheckRun` im Browser-Studio). */
  run(
    tabId: string,
    root: AbsolutePath,
    tool: CheckTool,
    input: unknown,
    allowed: () => boolean
  ): Promise<{ ok: true; result: unknown; evidence?: CheckEvidence | undefined } | { reason: StudioRefusal }>
  /** Ereignisse der Gäste: Schließen und Absturz des Prüftabs beenden die Freigabe. */
  onHostEvent(listener: (event: BrowserHostEvent) => void): Disposable
  /** Das Ende des Fensterbereichs (Schließen, Neu laden, Wechsel der Umgebung). */
  onScopeEnd(owner: Owner, done: () => void): void
  /** Zeitgeber für das Ende einer Freigabe; im Test von Hand. */
  timer?: (ms: number, done: () => void) => Disposable
  /** Die Uhr für den Zeitgeber; im Test dieselbe wie die des Gateways. */
  now?: () => number
  /** `dev_refresh`: Stand der Quelle und Neuladen des Prüftabs (agent-driven-interactions/63). */
  refresh?: RefreshParts | undefined
  /** Die Fassungen je Bindung, geteilt mit dem Dev-Browser. */
  versions?: DevVersions | undefined
  /** Die neue Fassung an das Fenster des Prüftabs. */
  announce?: ((owner: Owner, change: { prototypeId: string; version: number }) => void) | undefined
  /** Löscht eine Aufnahme, deren Schritt verspätet endete. */
  discard?: ((root: AbsolutePath, captureId: string) => Promise<void>) | undefined
}

interface Entry {
  owner: Owner
  session: SessionId
  tabId: string
  grantId: string
  scope: CheckScope
  expiry: Disposable | undefined
  /** Die Verweise, die der letzte Ausschnitt unter dieser Freigabe nannte. */
  refs: Set<string>
}

/** Die Verweise aus dem Ergebnis eines Ausschnitts. */
function refsOf(result: unknown): Set<string> {
  const { elements } = asObject(result)
  const refs = new Set<string>()
  if (Array.isArray(elements))
    for (const element of elements) {
      const { ref } = asObject(element)
      if (typeof ref === 'string') refs.add(ref)
    }
  return refs
}

/** Ob ein Verweis in der Eingabe (falls das Werkzeug einen nimmt) aus dem letzten Ausschnitt stammt. */
function knownRef(entry: Entry, input: unknown): boolean {
  const { ref } = asObject(input)
  return typeof ref !== 'string' || entry.refs.has(ref)
}

/** Der Auftrag (ho-…), dem ein Beleg gilt. */
function taskIn(input: unknown): string | undefined {
  const { task } = asObject(input)
  return typeof task === 'string' ? task : undefined
}

/** Die Fassung, von der `dev_refresh` ausgeht, falls genannt. */
function expectIn(input: unknown): number | undefined {
  const { expect } = asObject(input)
  return typeof expect === 'number' ? expect : undefined
}

/** Die Aufnahme in einem Beleg, falls er eine ist. */
const captureIn = (evidence: CheckEvidence | undefined): string | undefined =>
  evidence?.finding.kind === 'capture' ? evidence.finding.capture : undefined

export function createCheckApprovals(parts: CheckApprovalParts) {
  const { tool } = parts
  const timer = parts.timer ?? defaultTimer
  const now = parts.now ?? Date.now
  const versions = parts.versions ?? createDevVersions(now)
  /** Je Fenster höchstens eine Freigabe, auch eine beendete (ihr Ende steht als Wort da). */
  const byOwner = new Map<number, Entry>()
  /** Fenster, deren Ende schon angemeldet ist. */
  const watched = new Set<number>()

  function stateOf(entry: Entry | undefined): CheckTabState | null {
    if (!entry) return null
    const approval = tool.approvals.approval(entry.grantId)
    if (!approval) return null
    return {
      session: entry.session,
      tabId: entry.tabId,
      scope: approval.scope,
      state: approval.state,
      expiresAt: approval.expiresAt,
      ...(approval.end && { end: approval.end })
    }
  }

  function send(entry: Entry): void {
    publish(entry.owner, studioCheck.changed, stateOf(entry))
  }

  const entryOfGrant = (grantId: string): Entry | undefined =>
    [...byOwner.values()].find((entry) => entry.grantId === grantId)
  /** Ob die Freigabe des Fensters noch dieser Eintrag ist. */
  const current = (entry: Entry): boolean => byOwner.get(entry.owner.pageId) === entry
  const keyOf = (grant: ToolGrant, entry: Entry): string =>
    versionKey(grant.id, parts.checkTab(entry.tabId)?.prototypeId ?? '')

  /** Was gegen die Rückgabe eines Schritts spricht: die Freigabe `serial` gilt nicht mehr, oder das Fenster hat eine neue. */
  const lateRefusal = (grant: ToolGrant, name: CheckTool, serial: number, entry: Entry): StudioRefusal | undefined =>
    tool.approvals.stepRefusal(grant.id, name, serial) ?? (current(entry) ? undefined : 'approval-revoked')

  /** Ein verspätetes Ergebnis geht nicht hinaus; seine Aufnahme verlässt die Ablage. */
  function dropLate(grant: ToolGrant, answer: StepAnswer, late: StudioRefusal): Answer {
    const capture = 'ok' in answer ? captureIn(answer.evidence) : undefined
    if (capture) void parts.discard?.(grant.environment, capture)
    return { reason: late }
  }

  /** Der Beleg an den Auftrag, mit der Fassung des Prototyps im Prüftab, in der er entstand. */
  function record(grant: ToolGrant, entry: Entry, input: unknown, evidence: CheckEvidence): void {
    const prototype = parts.checkTab(entry.tabId)?.prototypeId
    const version = prototype === undefined ? undefined : versions.evidenced(versionKey(grant.id, prototype))
    const at = prototype !== undefined && version !== undefined ? { prototype, version } : undefined
    tool.recordCheck(grant, taskIn(input), evidence, at)
  }

  /** `dev_refresh`: laden, dann erst nach der letzten Prüfung die neue Fassung zählen und dem Fenster nennen. */
  async function refresh(grant: ToolGrant, entry: Entry, input: unknown, serial: number): Promise<Answer> {
    const tab = parts.checkTab(entry.tabId)
    if (!tab || !parts.refresh) return { reason: 'no-check-tab' }
    const key = keyOf(grant, entry)
    const view = { tabId: entry.tabId, source: tab.source, root: tab.root }
    const allowed = () => tool.approvals.stepRefusal(grant.id, 'dev_refresh', serial) === undefined
    const step = await refreshStep(parts.refresh, versions, key, view, expectIn(input), allowed)
    const late = lateRefusal(grant, 'dev_refresh', serial, entry)
    if (late) {
      // Geladen, aber nicht gezählt: Bis zur nächsten gültigen Fassung belegt der Prüftab nichts.
      if ('next' in step) versions.unsettle(key)
      return { reason: late }
    }
    if (!('next' in step)) return step
    // Ein neues Dokument: Kein Verweis des alten gilt weiter.
    entry.refs = new Set()
    const done = finishRefresh(versions, key, view, step.next.stamp)
    if (tab.prototypeId) parts.announce?.(entry.owner, { prototypeId: tab.prototypeId, version: done.version })
    return { ok: true, result: done.result }
  }

  function watchScope(owner: Owner): void {
    if (watched.has(owner.pageId)) return
    watched.add(owner.pageId)
    parts.onScopeEnd(owner, () => {
      watched.delete(owner.pageId)
      const entry = byOwner.get(owner.pageId)
      byOwner.delete(owner.pageId)
      entry?.expiry?.dispose()
      // Der Prüftab schließt mit dem Bereich; die Identität der Session bleibt (S10).
      if (entry) tool.approvals.endApproval(entry.grantId, 'tab')
    })
  }

  const listening = parts.onHostEvent((event) => {
    if (event.kind !== 'closed' && event.kind !== 'crashed') return
    for (const entry of byOwner.values())
      if (entry.tabId === event.tabId) tool.approvals.endApproval(entry.grantId, 'tab')
  })

  return {
    state: (owner: Pick<WindowConnection, 'pageId'>): CheckTabState | null => stateOf(byOwner.get(owner.pageId)),
    /**
     * „Freigeben“: nur der Prüftab dieses Fensters, nur auf einer gebundenen Identität der Session,
     * die in `environment` (der Umgebung des Fensters) gestartet wurde.
     */
    approve(
      owner: Owner,
      input: { session: SessionId; tabId: string; scope: CheckScope },
      environment: AbsolutePath | undefined
    ): ApproveResult {
      if (parts.checkTab(input.tabId)?.owner.pageId !== owner.pageId) return { reason: 'no-check-tab' }
      const grantId = environment && tool.grantOf(input.session, environment)
      if (!grantId) return { reason: 'no-identity' }
      const previous = byOwner.get(owner.pageId)
      if (previous && previous.grantId !== grantId) tool.approvals.endApproval(previous.grantId, 'revoked')
      previous?.expiry?.dispose()
      const approved = tool.approvals.approve(grantId, input.scope)
      if ('reason' in approved) return { reason: 'no-identity' }
      const entry: Entry = { owner, ...input, grantId, expiry: undefined, refs: new Set() }
      entry.expiry = timer(Math.max(approved.expiresAt - now(), 0) + 1, () => send(entry))
      byOwner.set(owner.pageId, entry)
      watchScope(owner)
      send(entry)
      return { ok: true }
    },
    /** „Widerrufen“. */
    revoke(owner: Pick<WindowConnection, 'pageId'>): void {
      const entry = byOwner.get(owner.pageId)
      if (entry) tool.approvals.endApproval(entry.grantId, 'revoked')
    },
    /** Das Gateway meldet das Ende einer Freigabe: Das Fenster zeigt es als Wort. */
    ended(grant: ToolGrant): void {
      const entry = entryOfGrant(grant.id)
      if (!entry) return
      entry.expiry?.dispose()
      send(entry)
    },
    /**
     * Ein Schritt des Werkzeugs unter der Freigabe `serial`; der Beleg geht an den Auftrag. Ein Verweis, den
     * der letzte Ausschnitt dieser Freigabe nicht nannte, ist alt; ohne Eingabe in die Seite.
     */
    async check(grant: ToolGrant, name: CheckTool, input: unknown, serial: number): Promise<Answer> {
      const entry = entryOfGrant(grant.id)
      if (!entry) return { reason: 'no-check-tab' }
      if (!knownRef(entry, input)) return { ok: true, result: { failed: 'stale-document' } }
      if (name === 'dev_refresh') return refresh(grant, entry, input, serial)
      const allowed = () => tool.approvals.stepRefusal(grant.id, name, serial) === undefined
      const answer = await parts.run(entry.tabId, grant.environment, name, input, allowed)
      // Vor der Rückgabe noch einmal: Ein Ergebnis nach Widerruf, Ablauf oder neuer Freigabe geht nicht hinaus.
      const late = lateRefusal(grant, name, serial, entry)
      if (late) return dropLate(grant, answer, late)
      if ('reason' in answer) return answer
      if (name === 'check_snapshot') entry.refs = refsOf(answer.result)
      if (answer.evidence) record(grant, entry, input, answer.evidence)
      return { ok: true, result: answer.result }
    },
    /**
     * „Übernehmen“ in der Nutzeransicht (agent-driven-interactions/63): nur die geprüfte Fassung `version` des
     * Prototyps im Prüftab dieses Fensters, und nur, wenn die Quelle noch ihren Stand hat; sonst `changed`.
     */
    async adopt(
      owner: Pick<WindowConnection, 'pageId'>,
      prototypeId: string,
      version: number
    ): Promise<{ ok: true } | { reason: 'changed' | 'unknown' }> {
      const entry = byOwner.get(owner.pageId)
      const tab = entry && parts.checkTab(entry.tabId)
      if (!entry || !tab || tab.prototypeId !== prototypeId) return { reason: 'unknown' }
      const key = versionKey(entry.grantId, prototypeId)
      const checked = versions.checked(key)
      if (checked.version !== version) return { reason: 'changed' }
      if (typeof checked.stamp === 'string') {
        const now = await parts.refresh?.stamp({ tabId: entry.tabId, source: tab.source, root: tab.root })
        if (now !== checked.stamp) return { reason: 'changed' }
        // Während des Lesens kann `dev_refresh` eine neue Fassung gezählt haben: Dann gilt die alte nicht mehr.
        if (versions.checked(key).version !== version) return { reason: 'changed' }
      }
      versions.adopt(key, version)
      return { ok: true }
    },
    /**
     * `dev_close`: Die Freigabe dieses Grants endet als Widerruf, sein Prüftab schließt; die Identität bleibt.
     * Eine schon beendete Freigabe lässt den Prüftab beim Nutzer.
     */
    close(grantId: string): void {
      const entry = entryOfGrant(grantId)
      if (!entry || tool.approvals.approval(grantId)?.state !== 'active') return
      tool.approvals.endApproval(grantId, 'revoked')
      void parts.closeTab?.(entry.owner, entry.tabId)
    },
    dispose(): void {
      listening.dispose()
      for (const entry of byOwner.values()) entry.expiry?.dispose()
      byOwner.clear()
    }
  }
}

export type CheckApprovals = ReturnType<typeof createCheckApprovals>
