import { describe, expect, it } from 'vitest'
import {
  addCriterion,
  appendComment,
  archiveTicket,
  changeStatus,
  editFeatureSpec,
  featureInfo,
  featureMarkdown,
  folderSlug,
  legacyBlockers,
  markdownImages,
  readTicket,
  removeCriterion,
  removeField,
  reopenTicket,
  resolveTicket,
  restoreTicket,
  reviveTicket,
  setCriterion,
  setField,
  setStatus,
  setSunset,
  splitMarkdown,
  sunsetTicket,
  ticketAssetPath,
  ticketMarkdown
} from '@src/shared/workflow/markdown'
import { entryPath } from '@src/shared/brands'

const legacy = `# 03: Feature-Übersicht anzeigen

**What to build:** Neben dem Raster gibt es **Features**.

**Blocked by:** 02

**Status:** ready-for-human — Luis prüft auf einem Mac (siehe \`terminal/17\`)

## Abnahmekriterien

- [x] Liste zeigt Pfad
- [ ] Filter per Tastatur

## Comments
`

const path = entryPath('.scratch/ai-workflow/issues/03-feature-uebersicht.md')

describe('Tickets lesen', () => {
  it('liest ein Ticket ohne Frontmatter wie der Tracker', () => {
    const ticket = readTicket(path, legacy, 'h')!
    expect(ticket).toMatchObject({
      feature: 'ai-workflow',
      number: '03',
      title: 'Feature-Übersicht anzeigen',
      description: 'Neben dem Raster gibt es **Features**.',
      type: 'task',
      status: 'ready-for-human',
      stage: '',
      blockedBy: ['02'],
      references: [],
      sessions: [],
      hash: 'h'
    })
    expect(ticket.statusText).toContain('Luis prüft')
    expect(ticket.criteria).toEqual([
      { checked: true, label: 'Liste zeigt Pfad' },
      { checked: false, label: 'Filter per Tastatur' }
    ])
  })

  it('nimmt Frontmatter vor den Zeilen im Text', () => {
    const text = `---
title: "Neuer Titel"
type: research
stage: build
status: claimed
blocked_by: [1, "04", sessions/7]
references:
  - docs/a.md
  - "docs/b c.md"
sessions: ["s-1", "s-1"]
custom: bleibt
---
${legacy}`
    const ticket = readTicket(path, text, 'h')!
    expect(ticket).toMatchObject({
      title: 'Neuer Titel',
      type: 'research',
      stage: 'build',
      status: 'claimed',
      blockedBy: ['01', '04', 'sessions/07'],
      references: ['docs/a.md', 'docs/b c.md'],
      sessions: ['s-1']
    })
  })

  it('liest Zeilen ohne Fettdruck, Windows-Zeilenenden und fehlenden Status', () => {
    const text = '\uFEFF# 7: A\r\n\r\nType: grilling\r\nBlocked by: \r\n'
    const ticket = readTicket(entryPath('x/f/issues/7-a.md'), text, 'h')!
    expect(ticket).toMatchObject({ number: '07', title: 'A', type: 'grilling', status: '', blockedBy: [] })
  })

  it('weist Dateien außerhalb von <feature>/issues/ ab', () => {
    for (const path of ['.scratch/f/spec.md', '.scratch/f/issues/notes.md'])
      expect(readTicket(entryPath(path), '# x', 'h')).toBeUndefined()
  })
})

describe('Abhängigkeiten aus dem Repo', () => {
  it.each([
    ['01, 02, 03', ['01', '02', '03']],
    ['01 bis 22', Array.from({ length: 22 }, (_, i) => String(i + 1).padStart(2, '0'))],
    ['01 (Branch in der Statusleiste anzeigen)', ['01']],
    ['[02](02-ci-bei-push-und-pull-request.md) (für den Lauf in CI)', ['02']],
    ['[09](09-vertrag-und-router.md), [10](10-fenster-bereich-und-disposable.md)', ['09', '10']],
    ['3, #4; danach 7', ['03', '04']],
    ['04, sessions/28', ['04', 'sessions/28']],
    ['`app-rahmen/3`, technik/#12 (CI)', ['app-rahmen/03', 'technik/12']],
    ['[sessions/28](../../sessions/issues/28-start-ansicht.md), [05](05-a.md)', ['sessions/28', '05']],
    ['None (can start immediately). Profitiert von 02', []],
    ['', []],
    ['keine', []]
  ])('%s', (line, expected) => {
    expect(legacyBlockers(line)).toEqual(expected)
  })
})

describe('Tickets ändern', () => {
  it('legt Frontmatter an und lässt den Text gleich', () => {
    const changed = setField(legacy, 'stage', 'build')
    expect(changed).toBe(`---\nstage: build\n---\n\n${legacy}`)
    expect(readTicket(path, changed, 'h')!.stage).toBe('build')
  })

  it('ersetzt ein Feld samt Liste und behält unbekannte Felder', () => {
    const text = '---\nfoo: 1\nreferences:\n  - a.md\n  - b.md\nbar: x\n---\n# 01: T\n'
    const changed = setField(text, 'references', ['c.md'])
    expect(changed).toBe('---\nfoo: 1\nreferences: ["c.md"]\nbar: x\n---\n# 01: T\n')
  })

  it('setzt Werte mit Sonderzeichen in Anführungszeichen', () => {
    expect(setField('# x\n', 'stage', 'yes')).toContain('stage: "yes"')
    expect(setField('# x\n', 'stage', 'a: b')).toContain('stage: "a: b"')
  })

  it('behält Windows-Zeilenenden und die Marke am Anfang', () => {
    const text = '\uFEFF# 01: T\r\n\r\n- [ ] a\r\n'
    const changed = setCriterion(setField(text, 'stage', 'x'), 0, true)
    expect(changed).toBe('\uFEFF---\r\nstage: x\r\n---\r\n\r\n# 01: T\r\n\r\n- [x] a\r\n')
  })

  it('hakt genau ein Kriterium an und keines im Frontmatter', () => {
    const changed = setCriterion(legacy, 1, true)
    expect(changed).toContain('- [x] Liste zeigt Pfad\n- [x] Filter per Tastatur')
    expect(setCriterion(changed, 0, false)).toContain('- [ ] Liste zeigt Pfad\n- [x] Filter')
  })

  it('fügt Kriterien an die Liste an oder legt den Abschnitt vor „Comments“ an', () => {
    expect(addCriterion(legacy, 'Neu', 'Abnahmekriterien')).toContain('- [ ] Filter per Tastatur\n- [ ] Neu\n')
    const bare = '# 01: T\n\n## Comments\n\nalt\n'
    expect(addCriterion(bare, 'Neu', 'Acceptance criteria')).toBe(
      '# 01: T\n\n## Acceptance criteria\n\n- [ ] Neu\n\n## Comments\n\nalt\n'
    )
    expect(addCriterion('# 01: T', 'Neu', 'K')).toBe('# 01: T\n\n## K\n\n- [ ] Neu\n')
  })

  it('entfernt ein Kriterium', () => {
    expect(removeCriterion(legacy, 0)).toContain('## Abnahmekriterien\n\n- [ ] Filter per Tastatur\n\n## Comments')
  })

  it('setzt den Status an seiner Quelle und entfernt den Kommentar dahinter', () => {
    expect(setStatus(legacy, 'resolved')).toContain('**Status:** resolved\n')
    expect(setStatus(legacy, 'resolved')).not.toContain('Luis prüft')
    expect(setStatus('Status: needs-info\n', 'resolved')).toBe('Status: resolved\n')
    const front = '---\nstatus: claimed\n---\n# 01: T\n\n**Status:** claimed\n'
    expect(setStatus(front, 'resolved')).toBe('---\nstatus: resolved\n---\n# 01: T\n\n**Status:** claimed\n')
    expect(setStatus('# 01: T\n\nText\n', 'resolved')).toBe('# 01: T\n\n**Status:** resolved\n\nText\n')
  })
})

describe('Was nur Text ist', () => {
  const text =
    '# 01: T\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [ ] a\n\n```md\n- [ ] im Code\n```\n\n' +
    '## Comments\n\n- [ ] eine Idee\nStatus: done heißt hier etwas anderes\n'

  it('zählt Checklisten in Code-Blöcken und unter „Comments“ nicht als Kriterien', () => {
    expect(readTicket(path, text, 'h')!.criteria).toEqual([{ checked: false, label: 'a' }])
    expect(addCriterion(text, 'neu', 'K')).toContain('- [ ] a\n- [ ] neu\n\n```md')
    expect(setCriterion(text, 0, true)).toContain('- [x] a\n')
    expect(setCriterion(text, 0, true)).toContain('- [ ] eine Idee')
    expect(removeCriterion(text, 0)).toContain('## Abnahmekriterien\n\n\n```md\n- [ ] im Code')
  })

  it('endet „Comments“ am nächsten Abschnitt, übersieht Überschriften in Code und blendet offene Code-Blöcke bis zum Ende aus', () => {
    const criteria = (body: string): string[] => readTicket(path, body, 'h')!.criteria.map(({ label }) => label)
    expect(criteria('# 01: T\n\n## Kommentare\n\n- [ ] weg\n\n## Kriterien\n\n- [ ] da\n')).toEqual(['da'])
    expect(criteria('# 01: T\n\n## Comments\n\n- [ ] weg\n\n# Neu\n\n- [x] auch da\n')).toEqual(['auch da'])
    expect(criteria('# 01: T\n\n## Comments\n\n~~~\n## Kriterien\n~~~\n\n- [ ] weg\n')).toEqual([])
    expect(criteria('# 01: T\n\n- [ ] da\n\n  ```\n- [ ] im Code\n')).toEqual(['da'])
    expect(criteria('# 01: T\n\n### Unterabschnitt\n\n- [ ] da\n')).toEqual(['da'])
    expect(criteria('# 01: T\n\n## Comments\n\n### Tief\n\n- [ ] weg\n')).toEqual([])
  })

  it('liest und setzt den Status nur im Kopf des Tickets', () => {
    const late = '# 01: T\n\n## Comments\n\nStatus: done heißt hier etwas anderes\n'
    expect(readTicket(path, late, 'h')!.status).toBe('')
    expect(setStatus(late, 'resolved')).toBe(
      '# 01: T\n\n**Status:** resolved\n\n## Comments\n\nStatus: done heißt hier etwas anderes\n'
    )
    expect(setStatus(text, 'resolved')).toContain('Status: done heißt hier etwas anderes')
  })

  it('macht aus Zeilenumbrüchen im Titel ein Leerzeichen', () => {
    const ticket = ticketMarkdown({
      number: '03',
      title: 'Foo\nBar',
      type: 'task',
      description: '',
      status: 'needs-triage',
      criteriaHeading: 'K'
    })
    expect(ticket.startsWith('# 03: Foo Bar\n')).toBe(true)
    expect(featureInfo('x', featureMarkdown('A\nB', '', 'T')).title).toBe('A B')
  })
})

describe('Neue Dateien', () => {
  it('schreibt die Abschnitte eines Bugs vor die Kriterien und entschärft, was das Board lesen würde', () => {
    const text = ticketMarkdown({
      number: '05',
      title: 'Absturz',
      type: 'bug',
      description: 'Die App\nstürzt ab.',
      status: 'needs-triage',
      criteriaHeading: 'Abnahmekriterien',
      criteria: ['Ein Test stellt den Fehler nach.'],
      sections: [
        { heading: 'Was passiert', body: 'Die App\r\nstürzt ab.' },
        { heading: 'Was passieren sollte', body: '  ' },
        {
          heading: 'Schritte zum Nachstellen',
          body: '1. Öffnen\n- [ ] kein Kriterium\n**Status:** resolved\n## Comments\n\n\n\n2. Klicken'
        }
      ]
    })
    expect(text).toContain('## Was passiert\n\nDie App\nstürzt ab.\n\n## Schritte zum Nachstellen\n\n1. Öffnen\n')
    // Leere Abschnitte fallen weg, mehrere Leerzeilen werden eine.
    expect(text).not.toContain('Was passieren sollte')
    expect(text).toContain('\n\n2. Klicken\n\n## Abnahmekriterien')
    expect(text.indexOf('## Schritte zum Nachstellen')).toBeLessThan(text.indexOf('## Abnahmekriterien'))
    expect(readTicket(entryPath('r/f/issues/05-absturz.md'), text, 'h')).toMatchObject({
      type: 'bug',
      status: 'needs-triage',
      description: 'Die App stürzt ab.',
      criteria: [{ label: 'Ein Test stellt den Fehler nach.', checked: false }]
    })
  })

  it('schreibt ein Ticket, das sich selbst wieder liest', () => {
    const text = ticketMarkdown({
      number: '04',
      title: 'Spalten *ändern*',
      type: 'task',
      description: 'Mehrere\nZeilen',
      status: 'needs-triage',
      criteriaHeading: 'Abnahmekriterien'
    })
    expect(readTicket(entryPath('r/f/issues/04-spalten.md'), text, 'h')).toMatchObject({
      title: 'Spalten \\*ändern\\*',
      description: 'Mehrere Zeilen',
      status: 'needs-triage',
      type: 'task'
    })
  })

  it('schreibt eine spec.md mit Name und Beschreibung', () => {
    const text = featureMarkdown('Mein "Feature"', 'Kurz gesagt.', 'Tickets')
    expect(featureInfo('mein-feature', text)).toEqual({
      title: 'Mein "Feature"',
      description: 'Kurz gesagt.',
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: []
    })
    expect(splitMarkdown(text).body).toContain('# Mein "Feature"')
    // Die Beschreibung steht nur im Frontmatter.
    expect(splitMarkdown(text).body).not.toContain('Kurz gesagt.')
  })

  it('nimmt sonst die Überschrift oder den Ordnernamen; die Beschreibung nur aus dem Frontmatter', () => {
    expect(featureInfo('x', '# Titel\n\n## Ziel\n\nErster Absatz\nweiter.\n')).toEqual({
      title: 'Titel',
      description: '',
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: []
    })
    expect(featureInfo('x', '---\ndescription: "Kurz."\n---\n# Titel\n\nAbsatz.\n')).toMatchObject({
      description: 'Kurz.'
    })
    expect(featureInfo('ai-workflow', undefined)).toEqual({
      title: 'Ai workflow',
      description: '',
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: []
    })
  })

  it('liest Sessions am Feature aus sessions: im Frontmatter, ohne Doppelte (sessions/54)', () => {
    expect(featureInfo('x', '---\nsessions: ["a", "b", "a"]\n---\n# Titel\n').sessions).toEqual(['a', 'b'])
    expect(featureInfo('x', '---\nsessions:\n  - a\n  - b\n---\n# Titel\n').sessions).toEqual(['a', 'b'])
    expect(featureInfo('x', '# Titel\n\nsessions: ["a"]\n').sessions).toEqual([])
  })

  it('macht aus einem Namen einen Ordnernamen', () => {
    expect(folderSlug('Größere Übersicht für Ärger!')).toBe('groessere-uebersicht-fuer-aerger')
    expect(folderSlug('  --Café--  ')).toBe('cafe')
  })
})

describe('Archiv und Einstellen', () => {
  it('archiviert über Frontmatter und stellt die Datei Zeichen für Zeichen wieder her', () => {
    const text = '---\ntitle: T\n---\n# 01: T\n\n**Status:** claimed\n'
    const archived = archiveTicket(text, 'claimed')
    expect(archived).toBe('---\ntitle: T\narchived_from: claimed\n---\n# 01: T\n\n**Status:** archived\n')
    expect(restoreTicket(archived, 'claimed')).toBe(text)
    // Ohne gemerkten Status: needs-triage.
    expect(restoreTicket('# 01: T\n\n**Status:** archived\n', '')).toBe('# 01: T\n\n**Status:** needs-triage\n')
  })

  it('entfernt ein Feld samt Liste und mit ihm leeres Frontmatter', () => {
    expect(removeField('---\na: 1\nb:\n  - x\n  - y\nc: 3\n---\nText\n', 'b')).toBe('---\na: 1\nc: 3\n---\nText\n')
    expect(removeField('---\na: 1\n---\n\nText\n', 'a')).toBe('Text\n')
    expect(removeField('Text\n', 'a')).toBe('Text\n')
  })

  it('setzt Status und Grund in der Form, die spec.md schon hat', () => {
    const front = '---\ntitle: A\nstatus: active\n---\n# A\n'
    expect(setSunset(front, 'Weil.')).toBe('---\ntitle: A\nstatus: sunset\nsunset_reason: Weil.\n---\n# A\n')
    expect(setSunset(setSunset(front, 'Weil.'), undefined)).toBe(front)
    expect(featureInfo('a', setSunset(front, 'Weil.'))).toMatchObject({ sunset: true, sunsetReason: 'Weil.' })
    const plain = '# A\n\nText.\n'
    expect(setSunset(plain, '')).toBe('# A\n\n**Status:** sunset\n\nText.\n')
    expect(setSunset(setSunset(plain, 'Alt'), 'Neu')).toBe(
      '# A\n\n**Status:** sunset\n**Sunset reason:** Neu\n\nText.\n'
    )
    expect(featureInfo('a', plain)).toMatchObject({ sunset: false, sunsetReason: '', epic: '' })
  })

  it('hängt Vermerke an „Comments“ an, vor dem nächsten Abschnitt, oder legt ihn an', () => {
    expect(appendComment('# T\n', 'neu')).toBe('# T\n\n## Comments\n\n- neu\n')
    expect(appendComment('# T\n\n## Comments\n', 'neu')).toBe('# T\n\n## Comments\n\n- neu\n')
    expect(appendComment('# T\n\n## Comments\n\n- alt\n\n## Answer\n\nJa.\n', 'neu')).toBe(
      '# T\n\n## Comments\n\n- alt\n- neu\n\n## Answer\n\nJa.\n'
    )
  })
})

describe('Feature bearbeiten', () => {
  it('ändert Name und Beschreibung einer spec.md aus „Neues Feature“, die Beschreibung nur im Frontmatter', () => {
    const before = featureMarkdown('Alpha', 'Erstes Feature.', 'Tickets')
    const after = editFeatureSpec(before, { title: 'Alpha' }, { title: 'Alpha *neu*', description: 'Zweite Fassung.' })
    expect(after).toBe(featureMarkdown('Alpha *neu*', 'Zweite Fassung.', 'Tickets'))
    expect(featureInfo('alpha', after)).toMatchObject({ title: 'Alpha *neu*', description: 'Zweite Fassung.' })
  })

  it('lässt den Text samt erstem Absatz stehen und schreibt ins Frontmatter', () => {
    const legacy = '# Workflow-Board für Minimap\n\nEin eigener Absatz.\n\n## Ziel\n\nText.\n'
    const after = editFeatureSpec(legacy, { title: 'Anderer Titel' }, { title: 'Board', description: 'Neu.' })
    expect(after).toBe(
      '---\ntitle: Board\ndescription: Neu.\n---\n\n# Workflow-Board für Minimap\n\nEin eigener Absatz.\n\n## Ziel\n\nText.\n'
    )
    expect(featureInfo('x', after)).toMatchObject({ title: 'Board', description: 'Neu.' })
  })

  it('entfernt eine geleerte Beschreibung aus dem Frontmatter', () => {
    const before = featureMarkdown('Alpha', 'Weg damit.', 'Tickets')
    expect(editFeatureSpec(before, { title: 'Alpha' }, { title: 'Alpha', description: '' })).toBe(
      featureMarkdown('Alpha', '', 'Tickets')
    )
  })
})

describe('Abschnitte und Kommentare', () => {
  it('liest die Abschnitte eines Bugs vor den Kriterien und den Text unter „Comments“', () => {
    const text =
      ticketMarkdown({
        number: '04',
        title: 'Absturz',
        type: 'bug',
        description: 'Stürzt ab.',
        status: 'needs-triage',
        criteriaHeading: 'Abnahmekriterien',
        criteria: ['Ein Test'],
        sections: [
          { heading: 'Was passiert', body: 'Stürzt ab.' },
          { heading: 'Was passieren sollte', body: 'Läuft weiter.' },
          { heading: 'Schritte zum Nachstellen', body: '1. Öffnen\n2. Klicken' }
        ]
      }) + '- 2026-12-01: Vermerk.\n\n```\n## Kein Abschnitt\n```\n'
    const ticket = readTicket(entryPath('.scratch/f/issues/04-absturz.md'), text, 'h')!
    expect(ticket.sections).toEqual([
      { heading: 'Was passiert', body: 'Stürzt ab.' },
      { heading: 'Was passieren sollte', body: 'Läuft weiter.' },
      { heading: 'Schritte zum Nachstellen', body: '1. Öffnen\n2. Klicken' }
    ])
    expect(ticket.comments).toBe('- 2026-12-01: Vermerk.\n\n```\n## Kein Abschnitt\n```')
  })

  it('nimmt ohne Kriterien alle Abschnitte vor „Comments“ und ohne Abschnitte nichts', () => {
    const ticket = readTicket(
      entryPath('.scratch/f/issues/01-a.md'),
      '# 01: A\n\n**Status:** needs-info\n\n## Frage\n\nWarum?\n\n### Unterpunkt\n\nDazu.\n\n## Comments\n',
      'h'
    )!
    expect(ticket.sections).toEqual([{ heading: 'Frage', body: 'Warum?\n\n### Unterpunkt\n\nDazu.' }])
    expect(ticket.comments).toBe('')
    const info = readTicket(entryPath('.scratch/f/issues/02-b.md'), '# 02: B\n\n**Status:** needs-info\n', 'h')
    expect(info).toMatchObject({ sections: [], comments: '' })
  })
})

describe('Wieder öffnen und Wiederbeleben', () => {
  it('merkt den Status beim Schließen und holt ihn zurück', () => {
    const text = '# 01: A\n\n**Status:** ready-for-agent — Kommentar\n\n- [x] a\n'
    const closed = resolveTicket(text, 'ready-for-agent — Kommentar')
    expect(closed).toBe(
      '---\nresolved_from: "ready-for-agent — Kommentar"\n---\n\n# 01: A\n\n**Status:** resolved\n\n- [x] a\n'
    )
    expect(reopenTicket(closed, 'ready-for-agent — Kommentar')).toBe(text)
    // Ohne Erinnerung: needs-triage.
    expect(reopenTicket('# 01: A\n\n**Status:** resolved\n', '')).toBe('# 01: A\n\n**Status:** needs-triage\n')
  })

  it('merkt den Status beim Einstellen und setzt ihn beim Wiederbeleben mit Vermerk zurück', () => {
    const text = '# 01: A\n\n**Status:** claimed\n\n## Comments\n'
    const sunset = sunsetTicket(text, 'claimed', 'Eingestellt.')
    expect(readTicket(entryPath('.scratch/f/issues/01-a.md'), sunset, 'h')).toMatchObject({
      status: 'wontfix',
      sunsetFrom: 'claimed'
    })
    const revived = reviveTicket(sunset, 'claimed', 'Zurück.')
    expect(revived).toBe('# 01: A\n\n**Status:** claimed\n\n## Comments\n\n- Eingestellt.\n- Zurück.\n')
  })
})

describe('Status von Hand (workflow-board/43)', () => {
  it('ändert nur das Statuswort, behält den Kommentar und nimmt stage weg', () => {
    const text =
      '---\nstage: build\nsessions: ["a"]\n---\n# 01: Eins\n\n**Status:** ready-for-human — wartet auf einen Mac\n\n## Comments\n'
    const next = changeStatus(text, 'ready-for-human — wartet auf einen Mac', 'needs-info')
    expect(next).toContain('**Status:** needs-info — wartet auf einen Mac')
    expect(next).not.toContain('stage:')
    expect(next).toContain('sessions: ["a"]')
    const ticket = readTicket(entryPath('.scratch/f/issues/01-eins.md'), next, 'h')!
    expect(ticket).toMatchObject({ status: 'needs-info', stage: '', statusText: 'needs-info — wartet auf einen Mac' })
  })

  it('schreibt den Status im Frontmatter, wenn er dort steht, und erhält Zeilenenden', () => {
    const text = '---\r\nstatus: needs-triage\r\n---\r\n# 01: Eins\r\n'
    const next = changeStatus(text, 'needs-triage', 'ready-for-agent')
    expect(next).toBe('---\r\nstatus: ready-for-agent\r\n---\r\n# 01: Eins\r\n')
    expect(changeStatus('# 01: Eins\n', '', 'wontfix')).toContain('**Status:** wontfix')
  })
})

describe('Bilder in Tickets (workflow-board/42)', () => {
  it('findet Markdown-Bilder, nicht in Code-Blöcken', () => {
    expect(
      markdownImages(
        'Text\n\n![Screenshot 1](assets/03-x-1.png)\n![](<assets/mit leer.png> "t")\n```\n![nein](n.png)\n```\n'
      )
    ).toEqual([
      { alt: 'Screenshot 1', src: 'assets/03-x-1.png' },
      { alt: '', src: 'assets/mit leer.png' }
    ])
  })

  it.each([
    ['assets/03-x-1.png', '.scratch/f/issues/assets/03-x-1.png'],
    ['./assets/a%20b.png', '.scratch/f/issues/assets/a b.png'],
    ['../../../docs/bild.png', 'docs/bild.png'],
    ['../../../../draussen.png', undefined],
    ['/etc/bild.png', undefined],
    ['https://example.com/a.png', undefined],
    ['data:image/png;base64,AAAA', undefined],
    ['C:/bild.png', undefined]
  ])('löst %s relativ zum Ticket auf', (src, expected) => {
    expect(ticketAssetPath('.scratch/f/issues/03-x.md', src)).toBe(expected)
  })
})
