// Ausgangslage für Job 16 „Minimap einstellen“ (job.md): Nordlicht, nichts dazu. `afterEach` stellt zurück,
// was die Journeys einstellen: Automatisch speichern, den gemerkten Bereich der Seitenleiste, Reihenfolge und
// Auswahl der Bereiche im Ribbon, die abgeschalteten Erweiterungen und die Vorgabe des Anbieters, jeweils auf den Stand aus der Quelle (`seedFixtures`, `settingDefaults`).
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { accountFolderOf, dropFolder } from '../../support/accounts.mjs'
import { byRole, inPage, page, test } from '../../support/harness.mjs'
import { chatRoot, inboxMarkdown, owner } from '../../support/inbox-fixture.mjs'
import { project } from '../../support/shared.mjs'
import { restoreAgents, setSettings, writeSettingsFile } from '../../support/start-state.mjs'

/** Was `seedFixtures` in `settings.json` vorgibt und die Journeys ändern; Automatisch speichern ist aus. */
const seededSettings = {
  autoSave: false,
  sidebarTabs: { [project]: 'explorer' },
  ribbonOrder: [],
  ribbonHidden: []
}

/** Die Vorgabe der Testumgebung: Claude Code im Terminal für alle Ordner. */
const seededPrimary = { instanceId: 'claude', kind: 'terminal' }

/** Der Knopf „Einstellungen“ unten im Ribbon; „Einstellungen“ heißt auch das Zahnrad über dem Raster. */
export const settingsButton = () => byRole('button', 'Einstellungen', byRole('navigation', 'Bereiche'))
/**
 * Der Titel der Seite (app-rahmen/84): der gezeigte Abschnitt, bei Unterpunkten „Gruppe / Abschnitt“. Ohne `name`
 * der Titel, welcher Abschnitt auch steht.
 */
export const pageHeading = (name) =>
  name === undefined
    ? // ohne Namen: Der Titel wechselt mit dem Abschnitt; die Seitenleiste trägt „Einstellungen“ als `h2`.
      page().locator('section.settings-page h1')
    : page().getByRole('heading', { name, level: 1, exact: true })
/** Der gezeigte Abschnitt der Seite, eine Region mit dem Namen seines Titels. */
export const group = (name) => byRole('region', name)
/** Ein Eintrag der Gliederung in der Seitenleiste: eine Gruppe oder ein Unterpunkt. */
export const outlineEntry = (name) => byRole('button', name, byRole('navigation', 'Einstellungen'))
/** Der Filter über der Gliederung. */
export const outlineFilter = () => byRole('searchbox', 'Einstellungen filtern', byRole('navigation', 'Einstellungen'))

/**
 * Ein Auswahlfeld, dessen Beschriftung mit `caption` beginnt: Das Feld steht in seinem `label`, darum
 * hängt an seinem Namen der gewählte Eintrag.
 */
export const selectNamed = (caption, within) =>
  (within ?? page()).getByRole('combobox', { name: new RegExp(`^${caption}`) }).first()

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.afterEach(async () => {
    await setSettings(seededSettings).catch((error) =>
      console.warn(`Einstellungen nicht über die App zurückgesetzt: ${error?.message ?? error}`)
    )
    // Für den laufenden Kern über denselben Auftrag wie im Fenster, für den Neustart die leere Vorgabe.
    await inPage(async () => {
      const { app, settings } = window.minimap
      const { pluginSwitches } = await settings.all()
      for (const [id, state] of Object.entries(pluginSwitches)) {
        if (state === 'off' && id !== 'extension-development' && id !== '*')
          await app.switchPlugin({ id, action: 'enable' })
      }
    }).catch((error) => console.warn(`Schalter nicht über die App zurückgesetzt: ${error?.message ?? error}`))
    await writeSettingsFile({ ...seededSettings, pluginSwitches: {} })
    await resetPrimary()
  })
}

/** Stellt die Vorgabe des Anbieters über die App zurück; die übrigen Werte bleiben, wie sie sind. */
function resetPrimary() {
  return inPage(async (primary) => {
    const api = window.minimap.providers
    const { value } = await api.preferences()
    if (!value) return
    const { file: _file, last: _last, ...expected } = value
    if (expected.primary.instanceId === primary.instanceId && expected.primary.kind === primary.kind) return
    const result = await api.savePreferences({ ...expected, primary, expected, confirm: true })
    if ('reason' in result) throw new Error(`Vorgabe nicht zurückgesetzt: ${result.reason}`)
  }, seededPrimary)
}

/** Der Konfigurationsordner des Kontos, das die Journey einträgt; er fehlt vor dem Fall. */
export const accountFolder = accountFolderOf('konto')

/** Für das Kontenregister (mehrere-konten/06): entfernt danach jedes weitere Konto und den angelegten Ordner, das erste heißt wieder „Claude“. */
export function useAccountState() {
  const drop = () => dropFolder(accountFolder)
  test.beforeEach(drop)
  test.afterEach(async () => {
    try {
      await inPage(async () => {
        const { accounts, providers } = window.minimap
        for (const { id, first, name } of await accounts.list()) {
          if (!first) await accounts.remove({ id })
          else if (name !== 'Claude') await accounts.rename({ id, name: 'Claude' })
        }
        const { value } = await providers.preferences()
        if (!value) return
        const { file: _file, last: _last, ...expected } = value
        const { account: _account, folderAccount: _folder, folderAccounts: _chosen, ...rest } = expected
        const result = await providers.savePreferences({ ...rest, expected, confirm: true })
        if ('reason' in result) throw new Error(`Standardkonto nicht zurückgesetzt: ${result.reason}`)
      })
    } finally {
      await drop()
    }
  })
}

const agentRoot = join(project, '.minimap', 'agents')
const gitignore = join(project, '.gitignore')

/**
 * Für die Journey mit laufendem Turn der Inbox (erweiterungen/08): Ein Profil schreibt `writeAgent` wie ein Agent von
 * außen; `afterEach` löscht neue Chats und Profile, stellt `.gitignore` und `agents.json` zurück (wie Job 09). Steht der
 * Chat-Ordner in `.gitignore`, fragt die Inbox nach dem ersten Chat nicht danach.
 */
export function useInboxTurnState() {
  /** @type {{ chats: Set<string>, agents: Set<string>, gitignore: string | undefined }} */
  const before = { chats: new Set(), agents: new Set(), gitignore: undefined }
  test.beforeEach(async () => {
    await mkdir(chatRoot, { recursive: true })
    await mkdir(agentRoot, { recursive: true })
    before.chats = new Set(await readdir(chatRoot))
    before.agents = new Set(await readdir(agentRoot))
    before.gitignore = await readFile(gitignore, 'utf8').catch(() => undefined)
    await writeFile(gitignore, (before.gitignore ?? '') + '/.minimap/chats/\n')
  })
  test.afterEach(async () => {
    const remove = (path) => rm(path, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
    for (const name of await readdir(chatRoot)) if (!before.chats.has(name)) await remove(join(chatRoot, name))
    for (const name of await readdir(agentRoot)) if (!before.agents.has(name)) await remove(join(agentRoot, name))
    if (before.gitignore === undefined) await rm(gitignore, { force: true })
    else await writeFile(gitignore, before.gitignore)
    await restoreAgents()
  })
}

/** Das Profil eines Agenten, wie es ein Agent oder ein Mensch von außen schreibt. */
export const writeAgent = (id, name) =>
  writeFile(join(agentRoot, id + '.md'), inboxMarkdown({ id, name, activation: 'addressed', allowed_targets: [owner] }))
