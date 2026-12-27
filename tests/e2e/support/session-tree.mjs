import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { expect, find, switchTo, waitUntil, windows, e2eRoot } from './harness.mjs'
import { goTo } from './shared.mjs'

// Hilfen zur Seitenleiste und zum Session-Baum (Eigenschaft „Seitenleiste bündig“, Stufe sprache).

const root = e2eRoot
export const treeProject = join(root, projectName)
export const scratch = join(treeProject, '.scratch', 'baum')
const sessionId = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`

/** Ein Bereich im Ribbon (app-rahmen/65). */
const tab = (name) => find(`#ribbon-${name}`)
/** Wählt einen Bereich im Ribbon; ein Klick auf den schon gewählten klappte die Seitenleiste ein. */
export async function choose(name) {
  if ((await tab(name).getAttribute('aria-current')) !== 'true') await tab(name).click()
  await expect(tab(name)).toHaveAttribute('aria-current', 'true')
}
export const aside = () => find('aside#environment-explorer')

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

/** Der Session-Baum im Workspace über „Gehe zu › Sessions“ (Strg+Umschalt+S): Die Seite im Hauptbereich bleibt, auch ein Vollbild. */
export async function showSessions() {
  if ((await tab('workspace').getAttribute('aria-current')) !== 'true') await goTo('sessions')
  else if (!(await aside().isVisible())) await tab('workspace').click()
  await expect(tab('workspace')).toHaveAttribute('aria-current', 'true')
  await expect(find('#session-tree')).toBeVisible()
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
