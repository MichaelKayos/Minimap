// Job 17 „Produkte im Studio entwickeln“, Use Case „Designsystem am Prototyp halten“ (job.md).
import { appendFile, cp, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, expect, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'
import { sidebar } from './idee-und-research.mjs'

const fixtures = fileURLToPath(new URL('../../../../fixtures/design-systems', import.meta.url))
const portal = 'ds-01m9ka00000000000a'
const designFile = join(project, '.minimap', 'studio', 'design-systems', portal, 'DESIGN.md')
const prototypeFile = join(project, '.minimap', 'studio', 'prototypes', 'pr-01m9fh5nt0garhjtdh.json')
const pageFile = join(project, '.minimap', 'studio', 'rechnungen.html')

// ohne Namen: Die Zeilen der Seitenleiste sind Listeneinträge, deren Inhalt keinen zugänglichen Namen ergibt.
const systemRow = (name) => sidebar().locator('[data-studio-design-system]', { hasText: name })
// ohne Namen: wie oben.
const prototypeRow = (name) => sidebar().locator('[data-studio-prototype]', { hasText: name })
// ohne Namen: Die Leiste am Prototyp ist eine Gruppe ohne Rolle über dem Gast.
const prototypeBar = () => page().locator('[data-prototype-design-system-bar]')
const guidanceHash = async () => JSON.parse(await readFile(prototypeFile, 'utf8')).design_system.guidance_hash

/** Nordlicht mit den Designsystemen aus `valid` (Kundenportal als Standard) und dem verknüpften Prototyp „Rechnungen“. */
async function placeDesignSystem() {
  await cp(join(fixtures, 'valid'), project, { recursive: true })
  await cp(join(fixtures, 'prototype'), project, { recursive: true })
}

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Designsystem am Prototyp halten', () => {
    useStartState()

    // 1. Designsystem und verknüpften Prototyp von außen anlegen, Nordlicht öffnen, Studio → „Kundenportal“ mit „Standard“.
    // 2. Die Quelle des Prototyps → Minimap hat den Block `<style data-design-system="ds-…">` mit den Tokens geschrieben.
    // 3. Die Zeile „Rechnungen“ → „Designsystem geändert“ (verknüpft ohne Hash, D28).
    // 4. „Rechnungen“ öffnen, „Ignorieren“ in der Leiste → „Ignoriert“; die Zeile ohne Wort, der Hash steht in der Datei.
    // 5. Die Leitlinien der DESIGN.md auf der Platte ändern → die Zeile zeigt wieder „Designsystem geändert“.
    test('Minimap schreibt die Tokens in den Prototyp und meldet geänderte Leitlinien bis zum Ignorieren', async () => {
      await test.step('Designsystem und Prototyp anlegen, Nordlicht öffnen, Studio', async () => {
        await placeDesignSystem()
        await openProject()
        await sidebarTab('studio').click()
        await expect(systemRow('Kundenportal')).toContainText('Standard')
      })

      await test.step('Minimap schreibt den Token-Block in die Quelle des Prototyps', async () => {
        await expect
          .poll(() => readFile(pageFile, 'utf8'), { timeout: 15_000 })
          .toContain(`<style data-design-system="${portal}">`)
        expect(await readFile(pageFile, 'utf8')).toContain('--ds-')
      })

      await test.step('Die Zeile des Prototyps meldet „Designsystem geändert“', async () => {
        await expect(prototypeRow('Rechnungen')).toContainText('Designsystem geändert')
      })

      await test.step('Prototyp öffnen, „Ignorieren“', async () => {
        await prototypeRow('Rechnungen').click()
        await expect(prototypeBar()).toContainText('Designsystem geändert')
        await byRole('button', 'Ignorieren', prototypeBar()).click()
        await expect(prototypeBar()).toContainText('Ignoriert')
        await expect(prototypeRow('Rechnungen')).not.toContainText('Designsystem geändert')
        await expect.poll(guidanceHash).not.toBeNull()
      })

      await test.step('Leitlinien auf der Platte ändern', async () => {
        await appendFile(designFile, '\nFormulare immer einspaltig.\n')
        await expect(prototypeRow('Rechnungen')).toContainText('Designsystem geändert', { timeout: 15_000 })
      })
    })
  })
})
