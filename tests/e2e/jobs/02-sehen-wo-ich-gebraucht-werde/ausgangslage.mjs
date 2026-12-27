// Ausgangslage für Job 02 „Sehen, wo ich gebraucht werde“ (job.md): Nordlicht und dazu, je Journey,
// Sessions im Hintergrund, Subagents, Tickets und Zeilen in Transkripten. `afterEach` stellt alles zurück.
import { mkdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, exists, test } from '../../support/harness.mjs'
import { project, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { removeDecisions, storedQuestion, writeDecisions } from '../../support/decisions.mjs'
import { restoreAgents, runAgents, setSettings, writeSettingsFile } from '../../support/start-state.mjs'

export const transcripts = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
export const sessionId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`
export const transcriptOf = (id) => join(transcripts, `${id}.jsonl`)
/** Die gestartete Session; ihre kurze ID im Transkript muss sie eindeutig nennen. */
export const childId = 'abcd1234-0000-4000-8000-000000000016'
/** Das Feature „Baum“ mit Ticket 01 (Use Case 3). */
const scratch = join(project, '.scratch', 'baum')
/** Die Subagents der beendeten Session (Use Case 2). */
export const subagentsOf = (id) => join(transcripts, id, 'subagents')

/** Die Sessions, deren Transkript eine Journey ändert: wartend (1) und beendet (3). */
const touched = [sessionId(1), sessionId(3)]

/** Ein Eintrag in `agents.json`: Die Session läuft im Hintergrund und lässt sich im Vollbild öffnen. */
export const background = (id, attachId, status = 'idle') => ({
  sessionId: id,
  id: attachId,
  kind: 'background',
  status,
  cwd: project,
  startedAt: Date.now()
})

/** Ein Bereich im Ribbon; sein Name nennt dahinter den Zähler („Sessions, 1 braucht dich“). */
export const area = (name) => byRole('button', new RegExp(`^${name}(,|$)`), byRole('navigation', 'Bereiche'))

/** Eine Zeile im Transkript einer Session. */
export const line = (id, entry) => `${JSON.stringify({ sessionId: id, cwd: project, ...entry })}\n`

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe`: schreibt nach jeder Journey `agents.json` der
 * Vorlage zurück und die Transkripte, die Journeys ändern, wie `beforeAll` sie las, samt Zeitstempel; löscht Subagents,
 * Ticket und gestartete Session und stellt den Session-Baum wieder auf „Gruppiert“. Die Seitenleiste steht danach
 * wieder auf „Dateien“ (der Bereich im Ribbon bleibt je Ordner im Profil, die Fälle danach erwarten den Explorer).
 */
export function useStartState() {
  const saved = new Map()
  test.beforeAll(async () => {
    for (const id of touched) {
      const file = transcriptOf(id)
      const { atime, mtime } = await stat(file)
      saved.set(file, { text: await readFile(file, 'utf8'), atime, mtime })
    }
  })
  test.afterEach(async () => {
    await restoreAgents()
    for (const [file, { text, atime, mtime }] of saved) {
      await writeFile(file, text)
      await utimes(file, atime, mtime)
    }
    await rm(scratch, { recursive: true, force: true })
    await rm(transcriptOf(childId), { force: true })
    for (const id of touched) await rm(join(transcripts, id), { recursive: true, force: true })
    // Die Anzeige des Session-Baums bleibt je Ordner im Profil: in der laufenden App und auf der Platte.
    await writeSettingsFile({ sessionTreeGrouping: {} })
    await setSettings({ sessionTreeGrouping: {} })
    // Auf der Startseite gibt es kein Ribbon.
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })

  /**
   * Diese Sessions laufen zusätzlich, wie `claude agents` sie meldet; vor `openProject()` oder mitten
   * in der Journey. Ein Eintrag der Vorlage mit derselben ID weicht.
   */
  const run = runAgents

  return { run }
}

/** Ein Feature „Baum“ mit Ticket 01, an dem die Session `linked` hängt. */
export async function seedTicket(linked) {
  await mkdir(join(scratch, 'issues'), { recursive: true })
  await writeFile(join(scratch, 'spec.md'), '---\ndescription: "Test des Session-Baums."\n---\n# Baum\n')
  await writeFile(
    join(scratch, 'issues', '01-ansicht.md'),
    `---
sessions: ["${linked}"]
---
# 01: Ansicht prüfen

**What to build:** Die Ansicht.

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] a
`
  )
}

/** Nimmt das Feature „Baum“ wieder weg. */
export const removeTicket = () => rm(scratch, { recursive: true, force: true })

/**
 * Legt in `interactions.json` Fragen der Sessions von Nordlicht an (Use Case 7): dieselbe Entscheidung
 * „Navigation vergleichen“ aus der wartenden (`…0001`) und der laufenden Session (`…0002`), ein Quiz und eine
 * Information. Der Speicher liest die Datei beim ersten Blick auf die Umgebung; danach die App neu starten.
 */
export async function seedDecisions() {
  await writeDecisions({
    'frage-1': storedQuestion('frage-1', sessionId(1), { title: 'Navigation vergleichen' }),
    'frage-2': storedQuestion('frage-2', sessionId(2), { title: 'Navigation vergleichen' }),
    'quiz-1': storedQuestion('quiz-1', sessionId(2), { title: 'Quiz Grundlagen', purpose: 'quiz' }),
    'info-1': storedQuestion('info-1', sessionId(1), { title: 'Projektüberblick', state: 'published' })
  })
}

/**
 * Ein veröffentlichtes Quiz der wartenden Session (Use Case 8, agent-driven-interactions/28) als Kurztyp `quiz`:
 * eine Einzelwahl mit Hinweis und eine Zahl. Das Quiz sendet nichts; Versuche stehen in der Ansicht der Frage.
 */
export async function seedQuiz() {
  const record = storedQuestion('quiz-28', sessionId(1), {
    title: 'Fragen im Rahmen',
    purpose: 'quiz',
    state: 'published'
  })
  const content = {
    type: 'quiz',
    title: 'Fragen im Rahmen',
    quizId: 'rahmen',
    version: 1,
    passPercent: 50,
    items: [
      {
        id: 'warten',
        question: 'Was bedeutet „Ausstehend“ bei einer Frage?',
        options: [
          { id: 'offen', label: 'Der Agent hat noch kein Ergebnis.' },
          { id: 'abgelehnt', label: 'Die Frage ist abgelehnt.' }
        ],
        correct: ['offen'],
        hint: 'Es geht um den Stand beim Agenten.',
        explanation: 'Ausstehend heißt: noch keine Antwort zugestellt.',
        evidence: 'specs/vertrag.md'
      },
      {
        id: 'zahl',
        kind: 'number',
        question: 'Wie viele Optionen wählt eine Einzelwahl?',
        value: '1',
        units: ['Optionen']
      }
    ]
  }
  const revisions = record.revisions.map((revision) => ({
    ...revision,
    interaction: { ...revision.interaction, level: 'quick', content }
  }))
  await writeDecisions({ 'quiz-28': { ...record, revisions } })
}

/** Die Feature-Spezifikation „Release“ (Use Case 9); `afterEach` der Journey nimmt den Ordner weg. */
export const releaseSpec = join(project, '.scratch', 'release', 'spec.md')

/**
 * Eine Fragerunde der wartenden Session (Use Case 9, agent-driven-interactions/16) als Kurztyp `grilling`, wie der
 * Speicher sie nach `create_interaction` hält; mit `answers` schon beantwortet, aber vom Agenten noch nicht gelesen.
 */
export function grillingRound(id, content, answers) {
  const record = storedQuestion(id, sessionId(1), { title: content.title, state: answers ? 'answered' : 'pending' })
  const events = answers
    ? [
        {
          contract: 1,
          interactionId: id,
          version: 1,
          sequence: 1,
          eventId: `${id}-senden`,
          kind: 'answer',
          payload: { answers }
        }
      ]
    : []
  const revisions = record.revisions.map((revision) => ({
    ...revision,
    interaction: { ...revision.interaction, level: 'quick', content, events, revision: answers ? 2 : 1 }
  }))
  return { ...record, revisions }
}

/** Die Fragerunden in `interactions.json`, wie ein Agent sie anlegte; ersetzt den Speicher von Nordlicht. */
export const seedGrilling = (records) => writeDecisions(records)

/** Legt die Spezifikation „Release“ mit `text` an. */
export async function seedReleaseSpec(text) {
  await mkdir(join(project, '.scratch', 'release'), { recursive: true })
  await writeFile(releaseSpec, text)
}

/** Nimmt die Spezifikation „Release“ wieder weg. */
export const removeReleaseSpec = () => rm(join(project, '.scratch', 'release'), { recursive: true, force: true })

export { removeDecisions }

/**
 * Neustart, dann „Entscheidungen“ über dem Raster. Die Fälle prüfen, was die Fragen über den Neustart behalten,
 * nicht die Tabs (app-rahmen/95): Solange die App zu ist, fallen die gemerkten Tabs weg, damit das Fenster mit dem
 * Raster beginnt und keine Wiederherstellung danach eine andere Seite nach vorn holt.
 */
export async function openDecisionsAfterRestart(restartAndOpenProject) {
  await restartAndOpenProject({ whileClosed: () => rm(join(e2eRoot, 'profile', 'layouts.json'), { force: true }) })
  await byRole('button', /^Entscheidungen/, byRole('main', 'Hauptbereich')).click()
}

/** Die Definitionen eigener Komponenten in den App-Daten (Use Case 10, agent-driven-interactions/60). */
const componentsFile = join(e2eRoot, 'profile', 'interaction-components.json')

/**
 * Was `define_component` der wartenden Session speichert: die Definitionen je Umgebung mit dem Schlüssel des
 * Schreibaufrufs, getrennt nach Principal und Session (`writeKeyOf`).
 */
export const seedComponents = (definitions) =>
  writeFile(
    componentsFile,
    JSON.stringify({
      environments: {
        [project]: definitions.map((definition) => ({
          requestKey: JSON.stringify(['claude', sessionId(1), `${definition.id}-${definition.version}`]),
          definition
        }))
      }
    })
  )

/** Nimmt die Definitionen wieder weg; die laufende App liest die Datei bei jedem Blick neu. */
export const removeComponents = () => rm(componentsFile, { force: true })

/**
 * Eine Verwendung der Komponente durch die wartende Session als Kurztyp `component`, wie der Speicher sie nach
 * `create_interaction` hält: Der Host hat die Definition schon hinter dem Katalog aufgelöst und mitgespeichert.
 */
export function componentUse(id, content) {
  const record = storedQuestion(id, sessionId(1), { title: content.inputs.subject })
  const revisions = record.revisions.map((revision) => ({
    ...revision,
    interaction: { ...revision.interaction, level: 'quick', content }
  }))
  return { ...record, revisions }
}
