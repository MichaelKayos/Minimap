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
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { BrowserHostEvent } from '../../shared/browser'
import { studioCheck, type ApproveResult } from '../../shared/contract/studio-check'
import type { CheckEvidence, CheckScope, CheckTabState, CheckTool } from '../../shared/studio/check-tab'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import type { WindowConnection } from '../ports/connection'
import type { ToolGrant } from './tool-gateway'
import type { StudioTool } from './tool'

type Owner = Pick<WindowConnection, 'id' | 'pageId' | 'isClosed' | 'send'>
type Answer = { ok: true; result?: unknown } | { reason: StudioRefusal }

interface CheckApprovalParts {
  tool: Pick<StudioTool, 'grantOf' | 'approvals' | 'recordCheck'>
  /** Der Prüftab mit dieser Kennung und sein Fenster; `undefined` für jeden anderen Tab. */
  checkTab(tabId: string): { owner: Pick<WindowConnection, 'pageId'> } | undefined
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
}

interface Entry {
  owner: Owner
  session: SessionId
  tabId: string
  grantId: string
  scope: CheckScope
  expiry: Disposable | undefined
}

const defaultTimer = (ms: number, done: () => void): Disposable => {
  const handle = setTimeout(done, ms)
  handle.unref?.()
  return { dispose: () => clearTimeout(handle) }
}

export function createCheckApprovals(parts: CheckApprovalParts) {
  const { tool } = parts
  const timer = parts.timer ?? defaultTimer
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
      const entry: Entry = { owner, ...input, grantId, expiry: undefined }
      entry.expiry = timer(Math.max(approved.expiresAt - Date.now(), 0) + 1, () => send(entry))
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
    /** Ein Schritt des Werkzeugs; der Beleg geht an den Auftrag. */
    async check(grant: ToolGrant, name: CheckTool, input: unknown): Promise<Answer> {
      const entry = entryOfGrant(grant.id)
      if (!entry) return { reason: 'no-check-tab' }
      const answer = await parts.run(entry.tabId, grant.environment, name, input, () =>
        tool.approvals.allows(grant.id, name)
      )
      if ('reason' in answer) return answer
      if ('evidence' in answer && answer.evidence) {
        const task = typeof input === 'object' && input && 'task' in input ? input.task : undefined
        tool.recordCheck(grant, typeof task === 'string' ? task : undefined, answer.evidence)
      }
      return { ok: true, result: answer.result }
    },
    dispose(): void {
      listening.dispose()
      for (const entry of byOwner.values()) entry.expiry?.dispose()
      byOwner.clear()
    }
  }
}

export type CheckApprovals = ReturnType<typeof createCheckApprovals>
