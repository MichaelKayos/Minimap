// Ausgangslage für Job 09 „Agenten koordinieren“ (job.md): Nordlicht ohne Chats und Agenten. Was eine
// Journey unter `.minimap/chats/` und `.minimap/agents/` anlegt, ob von außen oder über die Inbox, löscht
// `afterEach` wieder; ebenso `agents.json`, `.gitignore` und Ordner außerhalb von Nordlicht.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, byRole, exists, expect, find, inPage, keys, test, waitUntil } from '../../support/harness.mjs'
import { chatRoot, inboxFixture, inboxMarkdown, owner } from '../../support/inbox-fixture.mjs'
import { goTo, project, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { restoreAgents, seededAgentsText } from '../../support/start-state.mjs'

export { agentsFile } from '../../support/start-state.mjs'

export { chatRoot }
export const agentRoot = join(project, '.minimap', 'agents')
const gitignore = join(project, '.gitignore')

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Das Profil eines Agenten, wie es ein Agent oder ein Mensch von außen schreibt. */
export function writeProfile(id, fields = {}) {
  return writeFile(
    join(agentRoot, id + '.md'),
    inboxMarkdown({ id, name: id, activation: 'addressed', allowed_targets: [owner], ...fields })
  )
}

/** Alle Nachrichten eines Chats auf der Platte, ohne `thread.md`, als ein Text. */
export async function chatText(threadId) {
  const folder = join(chatRoot, threadId)
  const names = (await readdir(folder)).filter((name) => name.endsWith('.md') && name !== 'thread.md')
  return (await Promise.all(names.map((name) => readFile(join(folder, name), 'utf8')))).join('\n')
}

/** Die Chat-Ordner, die es vor der Journey nicht gab. */
export async function newChats(before) {
  return (await readdir(chatRoot)).filter((name) => !before.has(name))
}

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe`. `files` schreibt Chats, Nachrichten und
 * Profile wie ein Agent von außen (tests/e2e/support/inbox-fixture.mjs); `extra` merkt Pfade
 * außerhalb von Nordlicht zum Löschen vor.
 */
export function useStartState({ ignoreChats = false } = {}) {
  let gitignoreBefore
  /** @type {{ files: ReturnType<typeof inboxFixture>, chats: Set<string>, profiles: Set<string>, extra: string[] }} */
  const state = { files: inboxFixture(), chats: new Set(), profiles: new Set(), extra: [] }
  test.beforeEach(async () => {
    state.files = inboxFixture()
    state.extra = []
    await mkdir(chatRoot, { recursive: true })
    await mkdir(agentRoot, { recursive: true })
    state.chats = new Set(await readdir(chatRoot))
    state.profiles = new Set(await readdir(agentRoot))
    gitignoreBefore = await readFile(gitignore, 'utf8').catch(() => undefined)
    // Steht der Chat-Ordner in `.gitignore`, fragt die Inbox nach dem ersten Chat nicht danach.
    if (ignoreChats) await writeFile(gitignore, (gitignoreBefore ?? '') + '/.minimap/chats/\n')
  })
  test.afterEach(async () => {
    // Erst agents.json, und warten, bis der Hauptprozess es gelesen hat; danach erst die Pfade aus `extra`: Fiele der
    // Archiveintrag einer laufenden Session vorher (Autopilot), hinge sich das Fenster an sie an, während agents.json
    // schon zurückgesetzt ist, und der Hauptprozess protokollierte „Keine kurze ID“ (testarchitektur/75).
    await restoreAgents()
    await onlySeededRunning()
    await state.files.cleanup()
    const remove = (path) => rm(path, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
    for (const name of await readdir(chatRoot)) if (!state.chats.has(name)) await remove(join(chatRoot, name))
    for (const name of await readdir(agentRoot)) if (!state.profiles.has(name)) await remove(join(agentRoot, name))
    for (const path of state.extra) await remove(path)
    if (gitignoreBefore === undefined) await rm(gitignore, { force: true })
    else await writeFile(gitignore, gitignoreBefore)
    // Der Bereich im Ribbon bleibt je Ordner im Profil, auch Inbox nach „Gehe zu“: wieder Dateien. Ein Dialog,
    // mit dem eine Journey endet (Zustellung, Agenten), läge modal über dem Ribbon; Esc schließt ihn.
    // ohne Namen: Jeder offene Dialog, gleich wie er heißt.
    const dialog = find('dialog[open]')
    for (let tries = 0; tries < 3 && (await exists(dialog).catch(() => false)); tries++) await keys(Key.Escape)
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })
  return state
}

/** Bis der Hauptprozess außer den Sessions der Vorlage keine mehr laufen sieht; ohne Fenster der Umgebung sofort. */
function onlySeededRunning() {
  const seeded = JSON.parse(seededAgentsText()).map(({ sessionId }) => sessionId)
  const others = () =>
    inPage(
      async (seeded) =>
        (await window.minimap.sessions.list()).sessions.filter(
          ({ id, location, status }) =>
            location !== undefined && location !== 'nowhere' && status !== 'ended' && !seeded.includes(id)
        ).length,
      seeded
    ).catch(() => 0)
  return waitUntil(async () => (await others()) === 0, { timeout: 8_000 }).catch(() =>
    console.warn('Der Hauptprozess sieht nach dem Fall noch Sessions außer denen der Vorlage laufen.')
  )
}

export const inboxNav = () => byRole('navigation', 'Inbox')
const chatList = () => byRole('list', 'Unterhaltungen')
export const chatRow = (title) => byRole('button', new RegExp(escape(title)), chatList())
export const conversation = (title) => byRole('region', title)
export const filterButton = (name) => byRole('button', new RegExp(`^${name}( \\d+)?$`), byRole('group', 'Filter'))
export const newChatButton = () => byRole('button', 'Neue Unterhaltung')
/** Ohne Chats bietet die Inbox „Neue Unterhaltung“ an, ohne Agenten „Agent anlegen“. */
const emptyInbox = () => byRole('button', /^(Neue Unterhaltung|Agent anlegen)$/)

/**
 * Inbox über „Gehe zu“ öffnen, Ansicht „Nachrichten“ mit allen Chats, ohne Suche, mit der Liste. Der Bereich
 * Inbox im Ribbon zeigte die Seite nur, wenn er noch nicht gewählt ist; ein zweiter Klick klappte die
 * Seitenleiste ein. Reiter, Filter, Suche und die einspaltige Ansicht überstehen das Neuladen zwischen den Journeys.
 */
export async function openInbox() {
  await goTo('inbox')
  // Der Bereich Inbox der Seitenleiste hat eine Überschrift gleichen Namens: die Seite im Hauptbereich.
  await expect(byRole('heading', 'Inbox', find('main'))).toBeVisible()
  await byRole('button', 'Nachrichten', inboxNav()).click()
  const back = byRole('button', 'Zurück zur Liste')
  // Mit einer offenen Unterhaltung zeigt die Inbox nur sie, ohne Liste; ist ihr Chat inzwischen
  // aufgeräumt, schließt sie sich selbst, und der Knopf verschwindet unter dem Klick.
  await expect(chatList().or(emptyInbox()).or(back).first()).toBeVisible()
  if (await back.isVisible()) await back.click({ timeout: 2_000 }).catch(() => undefined)
  await expect(chatList().or(emptyInbox()).first()).toBeVisible()
  await showAll()
  const search = byRole('searchbox', 'Nachrichten durchsuchen')
  if ((await search.isVisible()) && (await search.inputValue())) await search.clear()
}

/**
 * Filter „Alle“; ohne Chats zeigt die Inbox keine Filter, darum wartet `arrived` auf den ersten Chat.
 * Der Filter übersteht das Neuladen.
 */
export async function showAll({ arrived = false } = {}) {
  const all = filterButton('Alle')
  if (arrived) await expect(all).toBeVisible()
  if ((await all.isVisible()) && (await all.getAttribute('aria-pressed')) !== 'true') await all.click()
}

/**
 * Einen Chat öffnen, der gerade von außen gekommen ist. Die Inbox öffnet einen neuen Chat auch selbst,
 * wenn noch keiner gewählt ist; dann verschwindet die Zeile unter dem Klick.
 */
export async function openChat(title) {
  const open = conversation(title)
  await expect(open.or(chatRow(title)).or(filterButton('Alle')).first()).toBeVisible()
  if (await open.isVisible()) return
  await showAll()
  await chatRow(title)
    .click({ timeout: 5_000 })
    .catch(() => undefined)
  await expect(open).toBeVisible()
}
