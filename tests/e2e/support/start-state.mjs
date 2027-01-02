// Die Ausgangslage, die viele Jobs teilen: `agents.json`, wie `seedFixtures` sie anlegt, Sessions im
// Hintergrund mit dem nachgebauten `claude attach` (tests/e2e/fixtures/terminal-fixture.cjs, schreibt jede
// Eingabe in `eingabe-<attachId>`) und Einstellungen über die App.
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { seededAgents } from '../fixtures/fixtures.mjs'
import { e2eRoot, inPage, waitUntil } from './harness.mjs'
import { project } from './shared.mjs'

export const agentsFile = join(e2eRoot, 'agents.json')

/** Die im Terminal bestätigte Session der Fixture hat eine eigene kurze Kennung je Start. */
export async function trustedStartFolder() {
  const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
  return agents.find(({ id, sessionId }) => sessionId && id === `vertraut-${sessionId.slice(0, 8)}`)?.cwd
}

const settingsFile = join(e2eRoot, 'profile', 'settings.json')
/** Die Werte der Einstellungsschicht, je Schlüssel mit `core.` davor (app-rahmen/120). */
const layerFile = join(e2eRoot, 'profile', 'setting-values.json')
/** Die beendete Session „Startseite entwerfen“ aus Nordlicht; sie läuft, wo nichts anderes steht, im Hintergrund. */
export const finishedSessionId = '00000000-0000-4000-8000-000000000003'

/**
 * `agents.json` der Vorlage, aus der Quelle (`seedFixtures`) statt von der Platte: Was eine Journey davor
 * liegen ließ, wird so nie zur Ausgangslage der nächsten.
 */
export const seededAgentsText = () => JSON.stringify(seededAgents(e2eRoot))
/** Schreibt `agents.json` der Vorlage zurück. */
export const restoreAgents = () => writeFile(agentsFile, seededAgentsText())

/** Diese Sessions laufen zusätzlich, wie `claude agents` sie meldet; ein Eintrag der Vorlage mit derselben ID weicht. */
export function runAgents(...entries) {
  const ids = new Set(entries.map(({ sessionId }) => sessionId))
  const seeded = seededAgents(e2eRoot).filter(({ sessionId }) => !ids.has(sessionId))
  return writeFile(agentsFile, JSON.stringify([...seeded, ...entries]))
}

/**
 * @typedef {object} Running
 * @property {string} attachId Die Kennung für `claude attach`; ihr Anfang wählt das Verhalten der Fixture.
 * @property {string} [sessionId] Ohne: „Startseite entwerfen“.
 * @property {string} [name] Der Name, solange es kein Transkript gibt.
 * @property {string} [status] Ohne: `idle`.
 * @property {string} [cwd] Ohne: Nordlicht.
 */

/**
 * Sessions laufen für diese Journey im Hintergrund; vor `openProject()` aufrufen. Je Session eine
 * attachId oder ein `Running`.
 * @param {...(string | Running)} running
 */
export function runInBackground(...running) {
  return runAgents(
    ...running.map((one) => {
      const {
        attachId,
        sessionId = finishedSessionId,
        name,
        status = 'idle',
        cwd = project
      } = typeof one === 'string' ? { attachId: one } : one
      return { sessionId, id: attachId, name, kind: 'background', status, cwd, startedAt: Date.now() }
    })
  )
}

const inputFile = (attachId) => join(e2eRoot, `eingabe-${attachId}`)
/** Was in der PTY der Session ankam, wie es das nachgebaute `claude attach` las. */
export const received = (attachId) => readFile(inputFile(attachId), 'utf8')
/** Ob das nachgebaute `attach` gerade läuft: Es legt die Mitschrift bei jedem Start neu an. */
export const attachRunning = (attachId) =>
  received(attachId).then(
    () => true,
    () => false
  )
/** Wie oft das nachgebaute `attach` für diese attachId startete; es schreibt je Start eine Zeile. */
export const attachStarts = (attachId) =>
  readFile(`${inputFile(attachId)}.starts`, 'utf8').then(
    (text) => text.split('\n').filter(Boolean).length,
    () => 0
  )
/** Löscht die Mitschrift; so zeigt der nächste Start von `attach` sich. */
export const forgetReceived = (attachId) => rm(inputFile(attachId), { force: true })
/** Sobald es die Mitschrift gibt, läuft das nachgebaute `attach`. */
export const attachStarted = (attachId) =>
  waitUntil(() => attachRunning(attachId), { timeoutMsg: `Das nachgebaute attach für ${attachId} startete nicht.` })

/** Text als Eingefügtes (Bracketed Paste), wie das Terminal es schickt. */
export const pasted = (text) => `\x1b[200~${text}\x1b[201~`

/** Über die App wie ein Klick: Der Hauptprozess liest `settings.json` nur einmal (app-rahmen/50). */
export function setSettings(values) {
  return inPage(
    (changes) =>
      Promise.all(Object.entries(changes).map(([key, value]) => window.minimap.settings.set({ key, value }))),
    values
  )
}

/** Der gespeicherte Wert einer umgezogenen Einstellung, etwa `language`; `undefined` ohne Datei. */
export const storedInLayer = async (key) =>
  JSON.parse(await readFile(layerFile, 'utf8').catch(() => '{}'))[`core.${key}`]

/** Liegt nicht unter seinem Namen in `setting-values.json` (app-rahmen/133). */
const BY_FOLDER = ['agentApiAccess', 'markdownImageAccess', 'ollamaMcpServers', 'ollamaFolderMcpServers']

/** In einem Zug, wie die App selbst: Liest sie gerade, sieht sie die alte oder die neue Datei, nie eine leere. */
async function replaceFile(file, text) {
  await writeFile(`${file}.neu`, text)
  // Windows weist `rename` ab, solange jemand die alte Datei liest (wie `renameWithRetry` der App).
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rename(`${file}.neu`, file)
    } catch (error) {
      if (attempt >= 5) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt))
    }
  }
}

/**
 * Setzt Einstellungen auf der Platte, in `settings.json` und, sobald es sie gibt, unter dem neuen Namen in der Datei der
 * Einstellungsschicht: Von dort liest die App, was umgezogen ist; einen Namen ohne Definition übergeht sie. Die laufende App merkt das nicht; ein neuer Start
 * (auch der eines neuen Workers nach einem Fehler) liest sie. Mit `setSettings` zusammen gilt die Wahl
 * in beiden.
 */
export async function writeSettingsFile(values) {
  const own = Object.keys(values).filter((key) => BY_FOLDER.includes(key))
  if (own.length > 0) throw new Error(`${own.join(', ')} liegt je Ordner oder im Schlüsselbund: über die App setzen.`)
  const stored = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
  await replaceFile(settingsFile, JSON.stringify({ ...stored, ...values }))
  const layered = await readFile(layerFile, 'utf8').catch(() => undefined)
  if (layered === undefined) return
  const renamed = Object.fromEntries(Object.entries(values).map(([key, value]) => [`core.${key}`, value]))
  await replaceFile(layerFile, JSON.stringify({ ...JSON.parse(layered), ...renamed }))
}

/** Was im Profil der Inbox gehört (src/main/adapters/app-data/inbox-host.ts): `inbox-…` und die Zustellungen. */
const isInboxEntry = (name) => name.startsWith('inbox-') || name === 'agent-inbox'

/**
 * Hält fest, was die Inbox im Profil weiß, und gibt zurück, was genau diesen Stand wiederherstellt: Dateien, die
 * seitdem dazukamen, gehen samt neuer Ordner, geänderte oder fehlende kommen mit dem alten Inhalt zurück, unveränderte
 * bleiben unberührt. Für eine Journey, die Nordlicht vorübergehend zum Repo macht (Job 13): Die App bindet Nordlicht
 * dabei womöglich als Repo an den `.git`-Ordner, und ohne ihn passt diese Bindung nicht mehr; eine Bindung als Ordner
 * von davor (etwa aus Job 09) passt dagegen wieder und muss bleiben, mit allen Journalen ihrer Kennung
 * (testarchitektur/80). Der Stand vorher ist so die einzige Annahme, keine über Namen oder Aufbau der Dateien.
 */
export async function keepInboxState() {
  const profile = join(e2eRoot, 'profile')
  const before = await inboxState(profile)
  return async function restoreInboxState() {
    const now = await inboxState(profile)
    for (const path of now.files.keys()) if (!before.files.has(path)) await rm(path, { force: true })
    for (const [path, content] of before.files) {
      if (now.files.get(path)?.equals(content)) continue
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, content)
    }
    // Tiefste zuerst, damit ein neuer Ordner leer ist, wenn er an der Reihe ist.
    const added = [...now.folders].filter((folder) => !before.folders.has(folder)).sort((a, b) => b.length - a.length)
    for (const folder of added) await rm(folder, { recursive: true, force: true })
  }
}

/** Die Dateien der Inbox im Profil mit Inhalt und ihre Ordner. */
async function inboxState(profile) {
  const state = { files: new Map(), folders: new Set() }
  const entries = await readdir(profile, { withFileTypes: true }).catch((error) => {
    if (error?.code === 'ENOENT') return []
    throw error
  })
  for (const entry of entries.filter(({ name }) => isInboxEntry(name))) {
    const path = join(profile, entry.name)
    if (!entry.isDirectory()) {
      state.files.set(path, await readFile(path))
      continue
    }
    state.folders.add(path)
    for (const inner of await readdir(path, { withFileTypes: true, recursive: true })) {
      const innerPath = join(inner.parentPath, inner.name)
      if (inner.isDirectory()) state.folders.add(innerPath)
      // Was die App zwischen Auflisten und Lesen entfernt, fehlt eben im Stand.
      else
        await readFile(innerPath).then(
          (content) => state.files.set(innerPath, content),
          () => undefined
        )
    }
  }
  return state
}
