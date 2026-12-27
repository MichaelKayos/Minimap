// Job 04 „Projektdateien lesen und ändern“, Use Case 2 (job.md). „Speichern“ kommt über das Menü des
// Hauptprozesses (`host.menu`), die Änderung von außen schreibt die Journey selbst; der Dateiwächter ist echt.
import { writeFile } from 'node:fs/promises'
import { Key, byRole, expect, find, keys, test } from '../../support/harness.mjs'
import { expectGrid, preview } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  ask,
  useStartState,
  chooseInFileMenu,
  editor,
  fileRow,
  inProject,
  read,
  showFiles,
  unsavedMark
} from './ausgangslage.mjs'

/** Setzt die Schreibmarke ans Ende des Textes und tippt. */
async function typeAtEnd(text) {
  await editor().evaluate((field) => {
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  })
  await keys(text)
}

/** Auswahl im Text und Scrollstand der Vorschau. */
async function readingState() {
  const [start, end] = await editor().evaluate((field) => [field.selectionStart, field.selectionEnd])
  const top = await preview().evaluate((body) => body.scrollTop)
  return { start, end, top }
}

const lines = (marker) => Array.from({ length: 120 }, (_, n) => `Zeile ${n} ${marker}`).join('\n')

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Datei ändern und speichern', () => {
    const { make } = useStartState()

    test('Die Änderung steht nach „Speichern“ in der Datei, auch über die Rückfrage beim Verlassen', async () => {
      await test.step('Umgebung Nordlicht öffnen, bearbeiten.ts öffnen', async () => {
        await make('bearbeiten.ts', 'const a = 1\nconst b = 2\n')
        await openProject()
        await showFiles()
        await fileRow('bearbeiten.ts').click()
        await expect(editor()).toHaveValue('const a = 1\nconst b = 2\n')
      })

      await test.step('„// neu“ ans Ende tippen', async () => {
        await typeAtEnd('// neu')
        await expect(unsavedMark()).toBeVisible()
      })

      await test.step('Datei › Speichern', async () => {
        await chooseInFileMenu('Speichern')
        await expect(unsavedMark()).toBeHidden()
      })

      await test.step('Die Datei hat die Änderung', async () => {
        await expect.poll(() => read('bearbeiten.ts')).toBe('const a = 1\nconst b = 2\n// neu')
      })

      await test.step('„!“ tippen', async () => {
        await typeAtEnd('!')
        await expect(unsavedMark()).toBeVisible()
      })

      await test.step('Esc fragt nach den ungespeicherten Änderungen', async () => {
        await keys(Key.Escape)
        await expect(ask('„bearbeiten.ts“ hat ungespeicherte Änderungen.')).toBeVisible()
      })

      await test.step('„Speichern“ führt zurück ins Raster', async () => {
        await byRole('button', 'Speichern', ask('„bearbeiten.ts“ hat ungespeicherte Änderungen.')).click()
        await expectGrid()
      })

      await test.step('Die Datei hat auch das „!“', async () => {
        await expect.poll(() => read('bearbeiten.ts')).toBe('const a = 1\nconst b = 2\n// neu!')
      })
    })

    test('Ohne * lädt die Datei still nach; mit * bleibt der eigene Text, und Speichern fragt vor dem Überschreiben', async () => {
      let before
      await test.step('Umgebung Nordlicht öffnen, stand.txt öffnen', async () => {
        await make('stand.txt', lines('a'))
        await openProject()
        await showFiles()
        await fileRow('stand.txt').click()
        await expect(editor()).toHaveValue(lines('a'))
      })

      await test.step('Text markieren und nach unten rollen', async () => {
        await editor().evaluate((field) => {
          field.focus()
          field.setSelectionRange(20, 25)
        })
        await preview().evaluate((body) => {
          body.scrollTop = 600
        })
        before = await readingState()
        expect({ ...before, scrolled: before.top > 0 }).toMatchObject({ start: 20, end: 25, scrolled: true })
      })

      await test.step('Die Datei ändert sich von außen: der neue Stand steht da', async () => {
        await writeFile(inProject('stand.txt'), lines('b'))
        await expect(editor()).toHaveValue(lines('b'))
      })

      await test.step('Auswahl und Scrollstand sind geblieben', async () => {
        expect(await readingState()).toEqual(before)
      })

      await test.step('„ mein“ ans Ende tippen', async () => {
        await typeAtEnd(' mein')
        await expect(unsavedMark()).toBeVisible()
      })

      await test.step('Die Datei ändert sich wieder von außen: ein Hinweis, der eigene Text bleibt', async () => {
        await writeFile(inProject('stand.txt'), 'dritte Fassung')
        await expect(find('[role="alert"]*=Die Datei wurde außerhalb geändert.')).toBeVisible()
      })

      await test.step('Datei › Speichern fragt vor dem Überschreiben', async () => {
        await chooseInFileMenu('Speichern')
        await expect(ask('„stand.txt“ wurde außerhalb geändert.')).toBeVisible()
      })

      await test.step('„Überschreiben“', async () => {
        await byRole('button', 'Überschreiben', ask('„stand.txt“ wurde außerhalb geändert.')).click()
        await expect(unsavedMark()).toBeHidden()
      })

      await test.step('Die Datei hat den eigenen Text', async () => {
        await expect.poll(() => read('stand.txt')).toBe(`${lines('b')} mein`)
      })
    })
  })
})
