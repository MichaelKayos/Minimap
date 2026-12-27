// `npm run ueberblick` (projektkarte/10, 11): Auswertung ohne Git und GitHub, dazu die eingecheckten Dokumente.
import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { danebenText, kurzText, neuText, roadmapText, wartetText } from '../../../scripts/ueberblick/ausgabe.ts'
import { dokumentFehler, ueberblick } from '../../../scripts/ueberblick/befehl.ts'
import {
  geaenderteQuellen,
  leseRoadmap,
  leseThema,
  roadmapBefunde,
  themaBefunde
} from '../../../scripts/ueberblick/dokumente.ts'
import { angabenAus, bereicheAus, mergeAus, nummerAus } from '../../../scripts/ueberblick/lesen.ts'
import {
  type Bestand,
  type OffenerPr,
  nachEpic,
  nachVorhaben,
  nebenDerRoadmap,
  wartet
} from '../../../scripts/ueberblick/stand.ts'
import { plusTage, tageDer, wocheVon } from '../../../scripts/ueberblick/zeit.ts'

const roadmap = `# Roadmap

## Jetzt

### Release

**Warum:** Fremde sollen
es ausprobieren.

**Fertig, wenn:** Es läuft.

**Entschieden:** 2026-12-24 · Luis85

**Gehört dazu:** \`epic:start\`, #7

### Suche

**Warum:** Man findet nichts.
**Fertig, wenn:** Man findet es.
**Gehört dazu:** \`suche\`, \`bugs\`, \`ohne:doku\`

## Nicht

### Editor

**Warum:** Gibt es schon.
`

const titel = { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' }
const config = {
  ...defaultConfig(titel, '', '', ''),
  epics: [{ id: 'start', title: 'Start', description: '', features: ['paket', 'doku'] }]
}
const ticket = (feature: string, status: string, stage = '', type = 'task') => ({
  path: `.scratch/${feature}/issues/01-x.md` as Ticket['path'],
  feature,
  title: `Frage zu ${feature}`,
  type,
  status,
  stage
})
const pr = (nummer: number, bereiche: string[], stufe = 'in-development', labels: string[] = []): OffenerPr => ({
  pr: nummer,
  titel: `PR ${nummer}`,
  stufe,
  entwurf: true,
  labels,
  bereiche,
  vorhaben: ''
})
const bestand: Bestand = {
  config,
  bereiche: [
    { id: 'doku', title: 'Doku', epic: 'start' },
    { id: 'paket', title: 'Paket', epic: 'start' },
    { id: 'suche', title: 'Suche', epic: '' }
  ],
  tickets: [
    ticket('doku', 'resolved'),
    ticket('paket', 'ready-for-agent', 'verify'),
    ticket('suche', 'needs-info'),
    ticket('fremd', 'needs-info'),
    ticket('fremd', 'resolved', '', 'bug'),
    ticket('doku', 'resolved', '', 'bug')
  ],
  merges: [
    {
      pr: 3,
      titel: 'Paket',
      tag: '2026-12-20',
      bereiche: ['paket', 'suche'],
      worum: 'Es gibt ein Paket.',
      vorhaben: 'release',
      nurDoku: false
    },
    {
      pr: 2,
      titel: 'Pflege',
      tag: '2026-12-19',
      bereiche: ['suche'],
      worum: '',
      vorhaben: 'neben der Roadmap',
      nurDoku: true
    },
    { pr: 1, titel: 'Alt', tag: '2026-12-18', bereiche: ['doku'], worum: '', vorhaben: '', nurDoku: false }
  ],
  offen: [{ ...pr(9, ['paket'], 'in-review'), vorhaben: 'Suche' }, pr(8, ['paket'], 'design', ['blocked']), pr(7, [])],
  roadmap: leseRoadmap(roadmap)
}

describe('Roadmap', () => {
  it('liest Vorhaben mit Abschnitt, Feldern und Verweisen', () => {
    expect(leseRoadmap(roadmap)).toEqual([
      {
        titel: 'Release',
        horizont: 'Jetzt',
        warum: 'Fremde sollen es ausprobieren.',
        fertigWenn: 'Es läuft.',
        entschieden: '2026-12-24 · Luis85',
        verweise: [
          { art: 'epic', id: 'start' },
          { art: 'pr', id: 7 }
        ]
      },
      expect.objectContaining({ titel: 'Suche', entschieden: '', fertigWenn: 'Man findet es.' }),
      expect.objectContaining({ titel: 'Editor', horizont: 'Nicht', verweise: [] })
    ])
  })

  it('nennt ein Vorhaben ohne Entscheidung einen Vorschlag', () => {
    const text = roadmapText(nachVorhaben(bestand), '2026-12-10').join('\n')
    expect(text).toContain('### Suche (Vorschlag)')
    expect(text).toContain('### Release\n')
    expect(text).toContain('- Editor: Gibt es schon.')
    expect(text).toContain('- Bei dir: 1 abnehmen\n- Übrige Tickets: 2 abgenommen')
  })

  it('meldet unbekannte Verweise, fremde Abschnitte und ein falsches Datum', () => {
    const kaputt = `${roadmap.replace(' · Luis85', '')}\n## Bald\n`
    const befunde = roadmapBefunde(kaputt, { epics: new Set(), bereiche: new Set(), gibtEs: () => true })
    expect(befunde.map(({ text }) => text)).toEqual([
      expect.stringContaining('unbekannter Abschnitt „Bald“'),
      'Release: „Entschieden“ braucht Tag und Konto wie „2026-12-24 · name“: 2026-12-24',
      'Release: unbekanntes Epic start',
      'Suche: unbekannter Bereich suche',
      'Suche: unbekannter Bereich doku'
    ])
  })
})

describe('Stand', () => {
  it('rechnet einem Vorhaben seine Tickets und die Pull Requests zu, die es nennen', () => {
    const [release, suche] = nachVorhaben(bestand)
    expect(release).toMatchObject({
      merges: [{ pr: 3 }],
      ohneAngabe: 1,
      offen: [{ pr: 7 }],
      spalten: [
        { rolle: 'abnahme', anzahl: 1 },
        { rolle: 'fertig', anzahl: 2 }
      ]
    })
    // Der Bug in „doku“ ist ausgenommen, der in „fremd“ zählt.
    expect(suche).toMatchObject({
      merges: [],
      offen: [{ pr: 9 }],
      spalten: [
        { rolle: 'klaeren', anzahl: 1 },
        { rolle: 'fertig', anzahl: 1 }
      ]
    })
  })

  it('rät kein Vorhaben aus den geänderten Dateien', () => {
    const daneben = nebenDerRoadmap(bestand)
    expect(daneben).toMatchObject({ merges: [{ pr: 2 }, { pr: 1 }], offen: [{ pr: 8 }], ohneAngabe: 2 })
    expect(danebenText(daneben, '2026-12-10')).toContain('- 2 dieser 3 sagen nichts über ein Vorhaben')
    expect(kurzText(bestand.roadmap, daneben, 3, wartet(bestand))).toBe(
      'Jetzt: Release, Suche · letzte 7 Tage: 3 Merges, davon 2 ohne Vorhaben · warten auf Abnahme: 1 Ticket'
    )
  })

  it('zählt jeden Pull Request bei den Epics genau einmal', () => {
    const gruppen = nachEpic(bestand)
    expect(gruppen.map(({ titel: name, merges, offen }) => [name, merges.length, offen.length])).toEqual([
      ['Start', 2, 2],
      ['Ohne Epic', 1, 1]
    ])
    expect(neuText(gruppen).join('\n')).toContain('- **Paket** (#3, 2026-12-20): Es gibt ein Paket.')
    expect(neuText(gruppen).join('\n')).toContain('- **Pflege** (#2, 2026-12-19, nur Doku)')
  })

  it('lässt Rückfragen aus einem ausgenommenen Bereich weg', () => {
    const verweise = [{ art: 'alle' as const }, { art: 'bugs' as const }, { art: 'ohne' as const, id: 'doku' }]
    const [release] = bestand.roadmap
    const mit = (auswahl: typeof verweise) =>
      wartet({
        ...bestand,
        roadmap: [{ ...release!, verweise: auswahl }],
        tickets: [ticket('doku', 'needs-info', '', 'bug'), ticket('paket', 'needs-info', '', 'bug')]
      }).rueckfragen.map(({ feature }) => feature)
    expect(mit(verweise.slice(1))).toEqual(['paket'])
    expect(mit(verweise)).toEqual([])
  })

  it('nennt, was auf den Nutzer wartet', () => {
    const wartendes = wartet(bestand)
    expect(wartendes).toMatchObject({
      vorschlaege: [{ titel: 'Suche' }, { titel: 'Editor' }],
      imReview: [{ pr: 9 }],
      blockiert: [{ pr: 8 }],
      rueckfragen: [{ feature: 'suche' }],
      weitereRueckfragen: 1,
      einordnen: 0,
      abnahme: [{ bereich: 'paket', anzahl: 1 }]
    })
    expect(wartetText(wartendes).join('\n')).toContain('1 Ticket in 1 Bereich, am meisten: paket 1.')
  })
})

describe('Lesen', () => {
  it('erkennt Merges und zusammengefasste Commits, sonst nichts', () => {
    const angaben = new Map([[5, { worum: 'Kurz.', vorhaben: 'Suche' }]])
    const pfade = '\x1f\n\n.scratch/b/issues/01.md\n.scratch/b/spec.md\n.scratch/a/spec.md\nsrc/x.ts\n'
    expect(mergeAus(`2026-12-24\nMerge pull request #5 from x/y\n\nTitel\n${pfade}`, '.scratch', angaben)).toEqual({
      pr: 5,
      titel: 'Titel',
      tag: '2026-12-24',
      bereiche: ['b', 'a'],
      worum: 'Kurz.',
      vorhaben: 'Suche',
      nurDoku: false
    })
    expect(
      mergeAus('2026-12-24\nKurz gefasst (#6)\n\x1f\n\ndocs/a.md\nREADME.md\n', '.scratch', angaben)
    ).toMatchObject({
      pr: 6,
      titel: 'Kurz gefasst',
      nurDoku: true
    })
    expect(mergeAus('2026-12-24\nTippfehler\n\x1f', '.scratch', angaben)).toBeUndefined()
  })

  it('ordnet gleich oft genannte Bereiche nach Namen', () => {
    expect(bereicheAus(['.scratch/b/x', '.scratch/a/x', 'docs/c/x'], '.scratch')).toEqual(['a', 'b'])
  })

  it('nimmt als Nummer nur die von GitHub, nicht die von Azure DevOps', () => {
    const azure = 'azure_devops:\n  repository: nordlicht/App/app\n  number: 12\n'
    expect(nummerAus(`---\n${azure}github: null\n---\n`)).toBe(0)
    expect(nummerAus(`---\n${azure}github:\n  labels:\n    - "claimed"\n  number: 7\n---\n`)).toBe(7)
    expect(nummerAus('---\r\ngithub:\r\n  number: 7\r\n---\r\n')).toBe(7)
    expect(nummerAus('')).toBe(0)
  })

  it('nimmt den ersten Absatz und das Vorhaben aus „Worum es geht“', () => {
    const kopf = '## Worum es geht\r\n\r\n<!-- Hinweis -->\r\n\r\n**Vorhaben:** Suche\r\n\r\n'
    expect(angabenAus(`${kopf}Eins\nzwei.\n\nDrei.\n\n## Tickets\n`)).toEqual({
      worum: 'Eins zwei.',
      vorhaben: 'Suche'
    })
    expect(angabenAus('## Worum es geht\n\n**Vorhaben:**\n\n## Tickets\n')).toEqual({ worum: '', vorhaben: '' })
    const neu = '**Was:** Eine Suche.\n\n**Nutzen:** Schneller.\n\n**Outcome:** Mehr.\n\n![Bild](https://x/b.png)\n\n'
    expect(angabenAus(`## Worum es geht\n\n${neu}**Vorhaben:** Suche\n\n## Tickets\n`)).toEqual({
      worum: 'Eine Suche.',
      vorhaben: 'Suche'
    })
    const leer = '## Worum es geht\n\n**Was:**\n\n**Nutzen:**\n\n**Outcome:**\n\n**Vorhaben:**\n\n## Tickets\n'
    expect(angabenAus(leer)).toEqual({ worum: '', vorhaben: '' })
    expect(angabenAus('## Summary\n\n- Liste\n\nOhne Vorlage.').worum).toBe('Ohne Vorlage.')
    expect(angabenAus('- Liste\n\n🤖 Generated with X').worum).toBe('')
  })
})

describe('Themen', () => {
  const thema = leseThema('t.md', '---\ntitle: "T"\nrevision: abc\nsources:\n  - docs/a.md\n  - src/x\n---\n')

  it('findet geänderte Quellen, auch in einem Ordner', () => {
    expect(geaenderteQuellen(thema, new Set(['src/x/tief/y.ts', 'docs/a.md.bak']))).toEqual(['src/x'])
  })

  it('meldet fehlende Angaben und Quellen', () => {
    const bestandOhne = { epics: new Set<string>(), bereiche: new Set<string>(), gibtEs: () => false }
    expect(themaBefunde(thema, bestandOhne)).toHaveLength(2)
    expect(themaBefunde(leseThema('t.md', ''), bestandOhne)).toHaveLength(3)
  })
})

it('rechnet Kalenderwochen über den Jahreswechsel', () => {
  expect(['2026-12-24', '2027-01-01', '2025-12-29'].map(wocheVon)).toEqual(['2026-W52', '2026-W53', '2026-W01'])
  expect(tageDer('2026-W51')).toEqual({ von: '2026-12-14', bis: '2026-12-20' })
  expect([tageDer('2025-W53'), tageDer('W1')]).toEqual([undefined, undefined])
  expect(plusTage('2026-03-01', -1)).toBe('2026-02-28')
})

it('erklärt einen falschen Aufruf', async () => {
  for (const args of [['quatsch'], ['--nix'], ['neu', 'zuviel']])
    expect(await ueberblick(args, process.cwd())).toMatchObject({ exitCode: 2, out: '' })
})

it('hält die Dokumente unter docs/ueberblick/ gültig', async () => {
  expect(await dokumentFehler(process.cwd())).toEqual([])
})
