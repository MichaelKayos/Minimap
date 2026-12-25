/** Die Datei eines Work Items (azure-devops/03): Frontmatter, Kennzeichen, Prüfsumme und Zuordnung. */
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'
import { sha256OfText as sha256 } from '@src/main/adapters/node-hash'
import { backlogText, readBacklogFile, sameText } from '@src/main/azure-devops/backlog-file'
import { createFieldMarkdown } from '@src/main/azure-devops/markdown-text'
import type { WorkItem } from '@src/main/ports/azure-devops'
import { splitHead } from '@src/shared/frontmatter'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const item: WorkItem = {
  id: 7,
  revision: 3,
  title: 'Export prüfen',
  type: 'User Story',
  state: 'Active',
  parent: 2,
  assigned: 'Kim Beispiel',
  iteration: 'Nordlicht App\\Sprint 24',
  area: 'Nordlicht App',
  texts: {
    description: { text: '<p>Der Export enthält <b>alle</b> Rechnungen.</p>', format: 'html' },
    criteria: { text: '- Zeitraum wählbar', format: 'markdown' }
  }
}
const text = (change: Partial<WorkItem> = {}, connection = nord) =>
  backlogText({ ...item, ...change }, 'InProgress', connection, { sha256, markdown: createFieldMarkdown() })
const manyKeys = (count: number) => Array.from({ length: count }, (_, index) => `k${index}: 1\n`).join('')
const headOf = (file: string) => parse(splitHead(file)?.yaml ?? '') as Record<string, unknown>

describe('Datei eines Work Items', () => {
  it('nennt alle Felder und kennzeichnet den Inhalt als übernommen', () => {
    const file = text()
    expect(file.replace(/checksum: \w+/, 'checksum: …')).toBe(`---
source: azure-devops
organization: nordlicht
project: Nordlicht App
id: 7
title: Export prüfen
type: User Story
state: Active
category: InProgress
parent: 2
assigned: Kim Beispiel
iteration: Nordlicht App\\Sprint 24
area: Nordlicht App
url: https://dev.azure.com/nordlicht/Nordlicht%20App/_workitems/edit/7
revision: 3
schema_version: 1
checksum: …
---

# Export prüfen

> Aus Azure DevOps übernommen

## Beschreibung

Der Export enthält **alle** Rechnungen.

## Abnahmekriterien

- Zeitraum wählbar
`)
  })

  it('der Text aus „Repro Steps“ steht hinter der Beschreibung und geht durch denselben Filter', () => {
    const file = text({
      type: 'Fehler',
      texts: { ...item.texts, reproSteps: { text: '<ol><li>Öffnen<img src="x" onerror="alert(1)"></li></ol>' } }
    })
    expect(file.match(/^## .*/gm)).toEqual(['## Beschreibung', '## Repro Steps', '## Abnahmekriterien'])
    expect(file).toContain('\n## Repro Steps\n\n1. Öffnen')
    expect(file).not.toMatch(/<img|onerror/)
  })

  it('lässt fehlende Felder und leere Abschnitte weg', () => {
    const file = text({
      parent: undefined,
      assigned: undefined,
      texts: { description: { text: '<div><br></div>' }, reproSteps: { text: '<br>' } }
    })
    expect(headOf(file)).not.toHaveProperty('parent')
    expect(headOf(file)).not.toHaveProperty('assigned')
    expect(file.endsWith('> Aus Azure DevOps übernommen\n')).toBe(true)
  })

  it.each([
    'kim@example.org',
    'Kim Beispiel <kim@example.org>',
    'Kim (kim@example.org)',
    'kim\u200B@example.org',
    'kim＠example.org'
  ])('„Zuständig“ enthält nie eine Mailadresse: %s', (assigned) => {
    const file = text({ assigned })
    expect(headOf(file)).not.toHaveProperty('assigned')
    expect(file).not.toContain('example.org')
  })

  it('fremde Texte bleiben im Frontmatter eine Zeile und ein Wert', () => {
    const evil = 'x\n---\nsource: anders\n<img src=x onerror=alert(1)> ![b](https://evil.example/p.png) &lt;b&gt;'
    const file = text({ title: evil, type: evil, state: evil, iteration: evil, area: evil, assigned: 'A\n---\n<b>' })
    const head = headOf(file)
    const line =
      'x --- source: anders &lt;img src=x onerror=alert(1)> !&#91;b&#93;(https://evil.example/p.png) \\&lt;b\\&gt;'
    expect(head).toMatchObject({ source: 'azure-devops', id: 7, title: line, type: line, state: line, iteration: line })
    expect(head).toMatchObject({ area: line, assigned: 'A --- &lt;b>' })
    const shown = 'x --- source: anders <img src=x onerror=alert(1)> ![b](https://evil.example/p.png) &lt;b&gt;'
    expect(readBacklogFile(file, sha256)).toEqual({
      item: {
        ...{ id: 7, title: shown, type: shown, state: shown, parent: 2, assigned: 'A --- <b>', edited: false },
        ...{ iteration: shown, area: shown }
      },
      connection: nord,
      revision: 3
    })
  })

  it.each(['yes', '123', 'null', '- a', '# a', 'it\'s: "x"', '{a}', '*a', '%', '@a'])(
    'ein Titel, der wie YAML aussieht, bleibt Text: %s',
    (title) => {
      expect(headOf(text({ title }))['title']).toBe(title)
    }
  )
})

describe('Zuordnen', () => {
  it('erkennt eine eigene, unveränderte Datei, auch mit CRLF und BOM', () => {
    const own = {
      item: {
        id: 7,
        title: 'Export prüfen',
        type: 'User Story',
        state: 'Active',
        parent: 2,
        assigned: 'Kim Beispiel',
        iteration: String.raw`Nordlicht App\Sprint 24`,
        area: 'Nordlicht App',
        edited: false
      },
      connection: nord,
      revision: 3
    }
    expect(readBacklogFile(text(), sha256)).toEqual(own)
    expect(readBacklogFile(`\uFEFF${text().replaceAll('\n', '\r\n')}`, sha256)).toEqual(own)
    expect(sameText(text(), text().replaceAll('\n', '\r\n'))).toBe(true)
  })

  it('erkennt eine Änderung von Hand, auch an Frontmatter oder Prüfsumme', () => {
    const changes = [
      `${text()}\nNotiz`,
      text().replace('state: Active', 'state: Neu'),
      text().replace(/checksum: .*\n/, ''),
      text().replace(/checksum: ./, 'checksum: x')
    ]
    for (const changed of changes)
      expect(readBacklogFile(changed, sha256)).toMatchObject({ item: { id: 7, edited: true } })
  })

  it.each(['title', 'type', 'state', 'parent', 'assigned'])(
    'ein von Hand entferntes oder unbrauchbares Feld %s fehlt und macht die Datei nicht fremd',
    (key) => {
      for (const line of ['', `${key}: [x]\n`]) {
        const file = readBacklogFile(text().replace(new RegExp(`^${key}: .*\\n`, 'm'), line), sha256)
        expect(file?.item).toMatchObject({ id: 7, edited: true })
        expect(file?.item[key as 'title']).toBeUndefined()
      }
    }
  )

  it('ein überlanger Wert aus dem Repository kommt gekürzt an', () => {
    const file = readBacklogFile(text().replace('title: Export prüfen', `title: ${'x'.repeat(5_000)}`), sha256)
    expect(file?.item.title).toHaveLength(1000)
  })

  it('Code, der wie ein Merge-Konflikt aussieht, macht die eigene Datei nicht fremd', () => {
    const file = text({
      texts: { description: { text: '<pre>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD\n=======</pre>', format: 'html' } }
    })
    expect(file).toContain('\n<<<<<<< HEAD\n')
    expect(readBacklogFile(file, sha256)).toMatchObject({ item: { edited: false } })
  })

  it.each([
    ['ohne Frontmatter', '# Notiz\n'],
    ['fremde Herkunft', '---\nsource: jira\nid: 7\n---\n'],
    ['neuere Fassung', text().replace('schema_version: 1', 'schema_version: 2')],
    [
      'Merge-Konflikt im Frontmatter',
      text().replace('revision: 3', '<<<<<<< HEAD\nrevision: 3\n=======\nrevision: 4\n>>>>>>> x')
    ],
    ['Merge-Konflikt im Text', `${text()}<<<<<<< HEAD\na\n=======\nb\n>>>>>>> x\n`],
    ['Nummer außerhalb der Nummern des Dienstes', text().replace('id: 7\n', 'id: 2147483648\n')],
    ['Nummer mit Nachkommastelle', text().replace('id: 7\n', 'id: 7.5\n')],
    ['ein Kopf mit sehr vielen Schlüsseln', text().replace('schema_version', `${manyKeys(20_000)}schema_version`)],
    ['ein sehr langer Kopf', text().replace('title: Export prüfen', `title: ${'x'.repeat(8_192)}`)],
    ['leer', '']
  ])('nicht zuzuordnen: %s', (_, file) => {
    expect(readBacklogFile(file, sha256)).toBeUndefined()
  })
})
