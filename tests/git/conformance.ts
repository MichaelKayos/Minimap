/**
 * Konformitätssuite für den Port `Git` (architecture/134): was jede Umsetzung zusagt, die echte aus der Erweiterung
 * Git (`createGit` in `src/main/ipc/plugins/git/service.ts`, über einen Ersatz für `GitCli`) wie der Ersatz
 * `fakeGit` aus `tests/fakes/git.ts`. Eine Umsetzung bringt eine Fabrik mit, die eine Lage (`GitScene`) in einen Port
 * übersetzt. Geprüft wird die geschlossene Menge der Ergebnisse: ein Wert oder ein Grund, nie ein Exit-Code und nie
 * `null` oder `undefined` als Wächter.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '../../src/shared/brands'
import type { Git } from '../../src/main/ports/git'

/** Ein voller Hash, wie `rev-parse HEAD` ihn nennt. */
const HEAD = 'a'.repeat(40)
const REPO = '/repo'

/** Die Lage eines Repositorys, aus der eine Umsetzung ihren Port baut. */
export interface GitScene {
  /** Ohne `git` auf dem Rechner (ab Werk mit). */
  installed?: boolean
  /** Der Commit von HEAD; `null`: noch kein Commit. */
  head?: string | null
  /** Der ausgecheckte Branch; `null`: losgelöster HEAD. */
  branch?: string | null
  /** Ob die Konfiguration nichts Gesperrtes setzt (ADR 0021). */
  safe?: boolean
  /** Ob die Basis den Branch enthält. */
  merged?: boolean
  /** Die seit der Abzweigung committeten Dateien; `garbage`: eine Ausgabe, die sich nicht lesen lässt. */
  changed?: readonly string[] | 'garbage'
  /** Die vom Index erfassten Dateien der Inbox. */
  tracked?: readonly string[]
  /** Merge und Rebase halten an (Konflikt). */
  conflict?: boolean
}

export function gitConformance(name: string, open: (scene: GitScene) => Git): void {
  describe(`Git: ${name}`, () => {
    describe('ohne git', () => {
      const git = (): Git => open({ installed: false })

      it('nennt den Grund `missing`, für Workflow und Inbox', async () => {
        expect(await git().workflow.head(REPO)).toEqual({ reason: 'missing' })
        expect(await git().workflow.safe(REPO)).toEqual({ reason: 'missing' })
        expect(await git().inbox.trackedInbox(REPO)).toEqual({ reason: 'missing' })
        expect(await git().inbox.listWorktrees(REPO)).toEqual({ reason: 'missing' })
      })

      it('liest keinen Stand des Checkouts: `unreadable` statt `null`', async () => {
        expect(await git().checkout.status(REPO)).toEqual({ reason: 'unreadable' })
      })

      it('nennt für `api.git.state` `no-git`', async () => {
        expect(await git().checkout.state(REPO, undefined)).toEqual({ reason: 'no-git' })
      })
    })

    describe('HEAD und Branch', () => {
      it('gibt HEAD als Wert, ohne Commit den Grund `no-commit`', async () => {
        const read = await open({ head: HEAD }).workflow.head(REPO)
        expect('value' in read && read.value.trim()).toBe(HEAD)
        expect(await open({ head: null }).workflow.head(REPO)).toEqual({ reason: 'no-commit' })
      })

      it('gibt den Branch als Wert, losgelöst den Grund `exit`', async () => {
        const read = await open({ branch: 'feature/x' }).workflow.currentBranch(REPO)
        expect('value' in read && read.value.trim()).toBe('feature/x')
        expect(await open({ branch: null }).workflow.currentBranch(REPO)).toEqual({ reason: 'exit' })
      })
    })

    describe('Schritte der Workflows', () => {
      it('sagt, ob die Konfiguration sicher ist', async () => {
        expect(await open({ safe: true }).workflow.safe(REPO)).toEqual({ value: true })
        expect(await open({ safe: false }).workflow.safe(REPO)).toEqual({ value: false })
      })

      it('sagt, ob die Basis den Branch enthält: ein Wahrheitswert, kein Exit-Code', async () => {
        expect(await open({ merged: true }).workflow.isMerged(REPO, 'feature', 'main')).toEqual({ value: true })
        expect(await open({ merged: false }).workflow.isMerged(REPO, 'feature', 'main')).toEqual({ value: false })
      })

      it('liest die committeten Dateien; eine unlesbare Ausgabe heißt `unreadable`', async () => {
        const read = await open({ changed: ['a.ts', 'b/c.md'] }).workflow.changedFiles(REPO, 'main', 'feature')
        expect('value' in read && read.value.map((file) => file.path)).toEqual(['a.ts', 'b/c.md'])
        expect(await open({ changed: 'garbage' }).workflow.changedFiles(REPO, 'main', 'feature')).toEqual({
          reason: 'unreadable'
        })
      })

      it('meldet einen Konflikt bei Merge und Rebase als `exit`', async () => {
        expect(await open({ conflict: true }).workflow.merge(REPO, HEAD)).toEqual({ reason: 'exit' })
        expect(await open({ conflict: true }).workflow.rebase(REPO, HEAD)).toEqual({ reason: 'exit' })
        expect(await open({ conflict: false }).workflow.merge(REPO, HEAD)).toHaveProperty('value')
      })
    })

    describe('Inbox', () => {
      it('gibt die verfolgten Dateien als Ausgabe', async () => {
        const read = await open({ tracked: ['.minimap/inbox/a.md', '.minimap/inbox/b.md'] }).inbox.trackedInbox(REPO)
        expect('value' in read && read.value.split('\0').filter(Boolean)).toEqual([
          '.minimap/inbox/a.md',
          '.minimap/inbox/b.md'
        ])
      })
    })

    describe('Checkout und Review ohne Repository', () => {
      it('nennt außerhalb eines Repositorys `not-a-repository`, für einen unbekannten Worktree `unknown-checkout`', async () => {
        const git = open({})
        expect(await git.checkout.settled(REPO)).toEqual({ reason: 'not-a-repository' })
        expect(await git.checkout.idOfWorktree(REPO, '/elsewhere')).toEqual({ reason: 'unknown-checkout' })
      })

      it('gibt ohne gespeicherte Abnahme eine leere Liste, ohne Worktree des Tickets `unavailable`', async () => {
        const git = open({})
        expect(await git.review.accepted(REPO, { ticket: 'issues/01.md', worktree: '/wt' })).toEqual({ value: [] })
        const ticket = { path: 'issues/01.md' } as Parameters<Git['review']['head']>[1]
        expect(await git.review.head(absolutePath(REPO), ticket)).toEqual({ reason: 'unavailable' })
      })
    })
  })
}
