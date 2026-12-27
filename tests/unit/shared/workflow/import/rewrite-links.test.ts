/**
 * Verweise im Import (workflow-board/63): Wikilinks auf importierte Einträge
 * werden zu relativen Links, alles andere bleibt.
 */
import { describe, expect, it } from 'vitest'
import { nameKey } from '@src/shared/workflow/import/links'
import { relativeLink, rewriteLinks, type LinkOrigin, type LinkTarget } from '@src/shared/workflow/import/rewrite-links'

const targets = new Map<string, LinkTarget>(
  (
    [
      ['Online-Verlängerung', { title: 'Online-Verlängerung', folder: 'online', file: 'spec.md' }],
      ['PBI-101', { title: 'PBI-101 Konto', folder: 'online', file: 'issues/02-pbi-101-konto.md' }],
      ['Vormerkung', { title: 'Vormerkung', folder: 'vormerkungen', file: 'issues/01-vormerkung.md' }]
    ] as const
  ).map(([name, target]) => [nameKey(name), target])
)

const ticket: LinkOrigin = { folder: 'online', ticket: true }
const spec: LinkOrigin = { folder: 'online', ticket: false }
const rewrite = (body: string, from = ticket) => rewriteLinks(body, from, targets)

describe('Verweise umschreiben', () => {
  it('[[Name]] wird ein Link mit dem Titel des Ziels', () => {
    expect(rewrite('Siehe [[Online-Verlängerung]].')).toBe('Siehe [Online-Verlängerung](../spec.md).')
  })

  it('[[Name|Text]] behält den Text nach dem Strich', () => {
    expect(rewrite('Siehe [[PBI-101|das Konto]].')).toBe('Siehe [das Konto](02-pbi-101-konto.md).')
  })

  it('[[Ordner/Name.md#Abschnitt|Text]] löst über den Namen auf, ohne Abschnitt', () => {
    expect(rewrite('[[Features/Online-Verlängerung.md#Regeln|Regeln]]')).toBe('[Regeln](../spec.md)')
  })

  it('Namen gelten ohne Groß- und Kleinschreibung', () => {
    expect(rewrite('[[pbi-101]]')).toBe('[PBI-101 Konto](02-pbi-101-konto.md)')
  })

  it('Pfade sind relativ zur Datei, in der der Link steht', () => {
    expect(rewrite('[[Vormerkung]]')).toBe('[Vormerkung](../../vormerkungen/issues/01-vormerkung.md)')
    expect(rewrite('[[Vormerkung]]', spec)).toBe('[Vormerkung](../vormerkungen/issues/01-vormerkung.md)')
    expect(rewrite('[[PBI-101]]', spec)).toBe('[PBI-101 Konto](issues/02-pbi-101-konto.md)')
    expect(rewrite('[[Online-Verlängerung]]', spec)).toBe('[Online-Verlängerung](spec.md)')
    expect(relativeLink({ folder: 'a', ticket: true }, { title: '', folder: 'a', file: 'issues/01-x.md' })).toBe(
      '01-x.md'
    )
  })

  it('Klammern im Titel werden maskiert', () => {
    const odd = new Map([[nameKey('X'), { title: 'Titel [neu]', folder: 'online', file: 'spec.md' }]])
    expect(rewriteLinks('[[X]]', ticket, odd)).toBe('[Titel \\[neu\\]](../spec.md)')
  })

  describe('bleibt unverändert', () => {
    it('Wikilinks ohne Ziel (nicht importiert, doppelt, Epic)', () => {
      expect(rewrite('[[Medium]] und [[Erika Beispiel|Erika]]')).toBe('[[Medium]] und [[Erika Beispiel|Erika]]')
    })

    it('Bilder und Anhänge', () => {
      expect(rewrite('![[PBI-101]] ![[Plan.png|200]]')).toBe('![[PBI-101]] ![[Plan.png|200]]')
    })

    it('Links innerhalb derselben Datei', () => {
      expect(rewrite('[[#Abschnitt]]')).toBe('[[#Abschnitt]]')
    })

    it('Fenced Blocks, offene eingeschlossen', () => {
      const body = 'vor [[PBI-101]]\n```\n[[PBI-101]]\n```\n~~~md\n[[PBI-101]]\n~~~\nnach [[PBI-101]]\n```\n[[PBI-101]]'
      expect(rewrite(body)).toBe(
        'vor [PBI-101 Konto](02-pbi-101-konto.md)\n```\n[[PBI-101]]\n```\n~~~md\n[[PBI-101]]\n~~~\nnach [PBI-101 Konto](02-pbi-101-konto.md)\n```\n[[PBI-101]]'
      )
    })

    it('Inline-Code, daneben wird umgeschrieben', () => {
      expect(rewrite('`[[PBI-101]]` und [[PBI-101]] und ``[[PBI-101]]``')).toBe(
        '`[[PBI-101]]` und [PBI-101 Konto](02-pbi-101-konto.md) und ``[[PBI-101]]``'
      )
    })

    it('der Abschnitt Herkunft bis zur nächsten Überschrift derselben Ebene', () => {
      const body = '## Herkunft\n\n- parent: [[PBI-101]]\n### Unter\n[[PBI-101]]\n## Weiter\n[[PBI-101]]'
      expect(rewrite(body)).toBe(
        '## Herkunft\n\n- parent: [[PBI-101]]\n### Unter\n[[PBI-101]]\n## Weiter\n[PBI-101 Konto](02-pbi-101-konto.md)'
      )
      expect(rewrite('## Origin\n[[PBI-101]]')).toBe('## Origin\n[[PBI-101]]')
    })

    it('ohne Ziele', () => {
      expect(rewriteLinks('[[PBI-101]]', ticket, new Map())).toBe('[[PBI-101]]')
      expect(rewriteLinks('[[PBI-101]]', ticket, undefined)).toBe('[[PBI-101]]')
    })
  })
})
