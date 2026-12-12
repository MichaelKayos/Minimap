import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { expect, find, findAll, inPage, switchTo, waitUntil, windows, e2eRoot } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'

// Hilfen der Fälle zum Session-Baum (22-session-baum, 22b-session-baum-menue).

export const root = e2eRoot
export const project = join(root, projectName)
export const transcripts = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
export const agentsFile = join(root, 'agents.json')
export const settingsFile = join(root, 'profile', 'settings.json')
export const scratch = join(project, '.scratch', 'baum')
export const sessionId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`
/** Die gestartete Session: Ihre ID beginnt anders als die der Vorlage, denn die kurze ID im Transkript muss sie eindeutig nennen. */
export const childId = 'abcd1234-0000-4000-8000-000000000016'
export const transcriptOf = (id) => join(transcripts, `${id}.jsonl`)

export const tab = (name) => find(`#sidebar-tab-${name}`)
export const aside = () => find('aside#environment-explorer')
const treeRows = () => findAll('#session-tree li[role="treeitem"]')
export const treeRow = (title) => find(`#session-tree li[aria-label^="${title}, "]`)
export const search = () => find('input[aria-label="Session suchen"]')
export const separator = () => find('[role="separator"][aria-label="Breite der Seitenleiste"]')
export const explorerRow = (name) => find(`[role="treeitem"]*=${name}`)
export const labels = () => treeRows().evaluateAll((rows) => rows.map((row) => row.getAttribute('aria-label')))
/** Der Fokus steht in diesem Baum (der Reiter-Baum selbst oder eine Zeile darin). */
export const focusIn = (panel) =>
  inPage((wanted) => !!document.activeElement?.closest(`#sidebar-panel-${wanted} [role="tree"]`), panel)

/** Gehe zu › … über das Menü, im Fenster des Projekts, wie die Kürzel es auslösen. */
export const goTo = (id) => host.menu.clickId(id, { window: { containing: projectName } })

/** Öffnet das Projekt von der Startseite und wartet, bis das Raster da ist. */
export async function openProject() {
  await expect(find('h1=Startseite')).toBeVisible()
  const known = windows()
  await find(`button*=${projectName}`).click()
  const handle = await waitUntil(() => windows().find((candidate) => !known.includes(candidate)), {
    timeoutMsg: 'Es wurde kein neues Fenster geöffnet.'
  })
  await switchTo(handle)
  await expect(find('button*=Beendet (')).toBeVisible()
}

/** Eine Session, die im Hintergrund läuft und sich deshalb im Vollbild öffnen lässt. */
export const background = (id, attachId) => ({
  sessionId: id,
  id: attachId,
  kind: 'background',
  status: 'idle',
  cwd: project,
  startedAt: Date.now()
})

export async function showSessions() {
  await tab('sessions').click()
  await expect(tab('sessions')).toHaveAttribute('aria-selected', 'true')
  await expect(find('#session-tree')).toBeVisible()
}

/** Die Einträge „Alle Sessions“ und „Features“ über dem Session-Baum. */
export const viewRow = (name) => find(`button.view-row*=${name}`, find('#sidebar-panel-sessions nav.views'))

/** Zurück ins Raster über „Alle Sessions“, damit der nächste Fall von dort ausgeht. */
export async function backToGrid() {
  await showSessions()
  await viewRow('Alle Sessions').click()
  await expect(find('h1=Sessions')).toBeVisible()
}

/** Ein Feature „Baum“ mit Ticket 01, an dem eine Session hängt (sonst die aktive). */
export async function seedTicket(linked = sessionId(2)) {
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

/** Das offene Kontextmenü des Baums und seine Einträge. */
export const treeMenu = () => find('.session-tree-panel [role="menu"]')
export const menuEntries = () =>
  findAll('.session-tree-panel [role="menuitem"]').evaluateAll((items) =>
    items.map((item) => item.querySelector('span').textContent.trim())
  )
export const focusedKey = () => inPage(() => document.activeElement?.getAttribute('data-key'))
