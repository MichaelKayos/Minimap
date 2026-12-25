// Ausgangslage für Job 14 „Abläufe für Agenten entwerfen“ (job.md): Nordlicht ohne `.minimap/workflows/`.
// Was eine Journey dort anlegt, ob von außen oder über die App (Entwurf, veröffentlichte Fassung), löscht
// `afterEach` wieder, ebenso den Skill „e2e-review“ unter `.claude/skills/` und `.agents/skills/`, und stellt die
// Seitenleiste auf „Dateien“ zurück.
import { copyFile, cp, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, e2eRoot, exists, expect, find, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { project, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { keepInboxState } from '../../support/start-state.mjs'

/** Der Ordner der Abläufe im Projekt. */
const workflowFolder = join(project, '.minimap', 'workflows')
/** Ein Ablauf im Ordner, nach seinem Dateinamen. */
export const workflowFile = (name) => join(workflowFolder, name)
export const readWorkflow = (name) => readFile(workflowFile(name), 'utf8')
/** Die veröffentlichten Fassungen im Ordner (`<Prüfsumme>.published.bpmn`). */
export const publishedFiles = async () =>
  (await readdir(workflowFolder).catch(() => [])).filter((name) => name.endsWith('.published.bpmn'))
/** Der Ordner des Skills „e2e-review“ in einem Ziel (`.claude` oder `.agents`), workflows/32. */
const skillFolder = (root) => join(project, root, 'skills', 'e2e-review')
export const readSkill = (root) => readFile(join(skillFolder(root), 'SKILL.md'), 'utf8')

/** Entfernt nur den Skill der Journey und danach leere Ordner, die er angelegt hat; Fremdes bleibt. */
async function removeSkills() {
  for (const root of ['.claude', '.agents']) {
    await rm(skillFolder(root), { recursive: true, force: true })
    for (const folder of [join(project, root, 'skills'), join(project, root)]) await rmdir(folder).catch(() => {})
  }
}

/** Das Journal der Läufe im Profil der App. */
export const readRuns = async () => readFile(join(await host.paths.userData(), 'workflow-runs.json'), 'utf8')

const fixture = (path) => fileURLToPath(new URL(`../../../../fixtures/${path}`, import.meta.url))
const approvalFixture = fixture('workflows/human-approval.bpmn')

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.beforeEach(async () => {
    await rm(workflowFolder, { recursive: true, force: true })
    await removeSkills()
  })
  test.afterEach(async () => {
    await rm(workflowFolder, { recursive: true, force: true })
    await removeSkills()
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })

  /** Legt den Ablauf „E2E Review“ (Start, Aufgabe „Review“ mit Bestätigung, Ende) von außen an. */
  async function placeApproval(name = 'E2E-Review.bpmn') {
    await mkdir(workflowFolder, { recursive: true })
    await copyFile(approvalFixture, workflowFile(name))
  }

  return { placeApproval }
}

/**
 * Die Seite „Workflows“ über den Bereich Workflows im Ribbon. `afterEach` stellt Dateien ein, darum ist
 * Workflows vorher nicht gewählt, und der Klick zeigt die Seite.
 */
export async function openWorkflows() {
  await sidebarTab('workflows').click()
  await expect(byRole('heading', 'Workflows', find('main'))).toBeVisible()
}

/** Die Zeichenfläche des Editors mit Palette, Diagramm und Inspektor; der Bereich der Seitenleiste heißt ebenso. */
export const canvas = () => byRole('region', 'Workflows', find('main'))
export const palette = () => byRole('complementary', 'Elemente', canvas())
export const inspector = () => byRole('complementary', 'Inspektor', canvas())
export const monitor = () => byRole('region', 'Laufmonitor')

// Für Use Case 3 „Ablauf startet auf einen Commit“: Nordlicht als Repo auf `main`, git antwortet aus Aufzeichnungen
// (`git-antworten.json` im Testprofil, tests/fakes/platform.ts), den Branch liest der Hauptprozess aus `.git/HEAD`.
// Ein Commit ist ein neuer Stand dieser Antworten (`git status`, `git rev-parse HEAD`) und des Refs.

const answersFile = join(e2eRoot, 'git-antworten.json')
const gitDir = join(project, '.git')
const userExtensions = join(e2eRoot, 'profile', 'extensions')
const probeId = 'workflow-probe'

/** Vier Commits auf `main`, nacheinander. */
export const commits = ['1', '2', '3', '4'].map((digit) => digit.repeat(40))

const STATUS = ['--no-optional-locks', '--no-replace-objects', 'status', '--porcelain=v2', '--branch', '-z']

/** Was git über das Repo sagt, wenn `head` der letzte Commit auf `main` ist: sauber, ohne Upstream. */
const answers = (head) => [
  { args: ['--version'], stdout: 'git version 2.48.1\n' },
  { args: STATUS, stdout: `# branch.oid ${head}\0# branch.head main\0` },
  { args: [...STATUS, '--untracked-files=all'], stdout: `# branch.oid ${head}\0# branch.head main\0` },
  { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], stdout: `${head}\n` }
]

/**
 * Ein Commit auf `main` von außen: der Ref zeigt auf `head`, git nennt ihn. Die Antworten kommen in einem Zug
 * (`rename`), sonst läse der Wächter eine halbe Datei, und der Auslöser setzte aus.
 */
export async function commit(head) {
  await mkdir(join(gitDir, 'refs', 'heads'), { recursive: true })
  await writeFile(join(gitDir, 'refs', 'heads', 'main'), `${head}\n`)
  await writeFile(`${answersFile}.neu`, JSON.stringify(answers(head)))
  await rename(`${answersFile}.neu`, answersFile)
}

/** Die Aktivierungen der Auslöser im Profil der App. */
const triggersFile = async () => join(await host.paths.userData(), 'workflow-triggers.json')

/** Alle Aktivierungen im Profil, je Ablauf eine: Zustand, Stempel (der Commit, den sie zuletzt sah) und Cursor. */
export async function activations() {
  const text = await readFile(await triggersFile(), 'utf8').catch(() => '{"entries":[]}')
  return JSON.parse(text).entries ?? []
}
export const activationOf = async (workflowId) => (await activations()).find((entry) => entry.id === workflowId)

/** Löscht nach jeder Journey die Aktivierungen im Profil. */
export function useActivations() {
  test.afterEach(async () => rm(await triggersFile(), { force: true }))
}

const featureFolder = join(project, '.scratch', 'wegenetz')
export const readSpec = () => readFile(join(featureFolder, 'spec.md'), 'utf8')
/** Das Ticket von außen; „E2E Ticket-Review“ startet, sobald es „ready-for-agent“ wird. */
export const writeTicket = (status) =>
  writeFile(join(featureFolder, 'issues', '01-karte.md'), `# 01: Karte\n\n**Status:** ${status}\n`)

/**
 * Für Use Case 6: das Feature „Wegenetz“ mit einem Ticket und „E2E Ticket-Review“, das auf dieses Ticket startet (die
 * Aufgabe „Review“ für einen Menschen). `afterEach` löscht das Feature; Aktivierungen löscht `useActivations`.
 */
export function useTicketReview() {
  test.afterEach(async () => {
    await rm(featureFolder, { recursive: true, force: true })
    await rmdir(join(project, '.scratch')).catch(() => {})
  })

  return async function placeTicketReview() {
    await mkdir(join(featureFolder, 'issues'), { recursive: true })
    await writeFile(join(featureFolder, 'spec.md'), '---\ndescription: "Wege."\n---\n# Wegenetz\n')
    await writeTicket('needs-triage')
    await mkdir(workflowFolder, { recursive: true })
    await copyFile(fixture('workflows/ticket-review.bpmn'), workflowFile('E2E-Ticket-Review.bpmn'))
  }
}

/**
 * Hängt die Hooks für Use Case 4 an: `afterEach` löscht die Aktivierung, die Probe, Repo und Antworten und stellt die
 * Inbox im Profil zurück (wie Job 13). Die Läufe bleiben im Journal, beide abgeschlossen.
 */
export function useCommitTrigger() {
  /** @type {(() => Promise<void>) | undefined} */
  let restoreInboxState
  test.beforeEach(async () => {
    restoreInboxState = await keepInboxState()
  })
  test.afterEach(async () => {
    await rm(await triggersFile(), { force: true })
    // Die nächste Lesung der Liste beendet den Haupt-Teil der Probe.
    await rm(join(userExtensions, probeId), { recursive: true, force: true })
    await rm(answersFile, { force: true })
    await rm(gitDir, { recursive: true, force: true })
    await restoreInboxState?.()
  })

  /**
   * Vor `openProject()`: Nordlicht wird Repo mit dem ersten Commit, „E2E Git-Review“ (Start auf neuen Git-Stand, die
   * Aufgabe „Review“ für einen Menschen, Ende) liegt im Projekt, die Probe in den Nutzerdaten.
   */
  async function placeCommitReview() {
    await mkdir(gitDir, { recursive: true })
    await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/main\n')
    await commit(commits[0])
    await mkdir(workflowFolder, { recursive: true })
    await copyFile(fixture('workflows/git-commit-review.bpmn'), workflowFile('E2E-Git-Review.bpmn'))
    await cp(fixture(`erweiterungen/${probeId}`), join(userExtensions, probeId), { recursive: true })
  }

  return { placeCommitReview }
}

/**
 * Was die Probe hörte, aus dem Protokoll der App: je Zeile `probe: bereit` oder `probe: <name> <id> <Nutzlast>`, hier
 * als `{ name, id, payload }`; `bereit` ohne `id`.
 */
export async function probeHeard() {
  const logs = await host.paths.logs()
  const texts = await Promise.all(
    ['main.previous.log', 'main.log'].map((name) => readFile(join(logs, name), 'utf8').catch(() => ''))
  )
  return texts
    .join('\n')
    .split('\n')
    .flatMap((line) => {
      try {
        const entry = JSON.parse(line)
        if (entry.operation !== `Erweiterung ${probeId}`) return []
        const [, name, id, payload] = /^probe: (\S+)(?: (\S+) (.*))?$/.exec(entry.text) ?? []
        return name ? [{ name, id, payload: payload ? JSON.parse(payload) : {} }] : []
      } catch {
        return []
      }
    })
}

/** Die Läufe eines Ablaufs im Journal, je Lauf Kennung und Zustand am letzten Prüfpunkt. */
export async function runsOf(workflowId) {
  const text = await readRuns().catch(() => '{"runs":[]}')
  return JSON.parse(text)
    .runs.filter(({ run }) => run.definition.id === workflowId)
    .map(({ run }) => ({ runId: run.runId, status: run.checkpoints.at(-1)?.state.status }))
}
