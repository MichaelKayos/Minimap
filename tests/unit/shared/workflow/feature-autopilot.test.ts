import { describe, expect, it } from 'vitest'
import { autopilotSpec, epicAutopilot, epicFeatureIds, setSpecAutopilot } from '@src/shared/workflow/feature-autopilot'
import { featureInfo, setSunset } from '@src/shared/workflow/markdown'
import { feature } from '../../builders'

/** Die Markierung „Autopilot“ in der `spec.md` eines Features (always-on-agents/20, Q86, Q93). */

const spec = (line: string): string => `---\ntitle: "Alpha"\n${line}\n---\n\n# Alpha\n`

describe('Markierung lesen', () => {
  it('ist an mit autopilot: true im Frontmatter', () => {
    expect(featureInfo('a', spec('autopilot: true')).autopilot).toBe(true)
  })

  it('ist aus ohne die Zeile, ohne Frontmatter und ohne spec.md', () => {
    expect(featureInfo('a', spec('epic: "welt"')).autopilot).toBe(false)
    expect(featureInfo('a', '# Alpha\n\nautopilot: true\n').autopilot).toBe(false)
    expect(featureInfo('a', undefined).autopilot).toBe(false)
  })

  it.each([
    ['autopilot: false'],
    ['autopilot: "true"'],
    ["autopilot: 'true'"],
    ['autopilot: yes'],
    ['autopilot: on'],
    ['autopilot: 1'],
    ['autopilot: truee'],
    ['autopilot:'],
    ['autopilot:\n  - true'],
    ['autopilot: true#notiz'],
    ['autopilot: false # true']
  ])('ist bei ungültigem oder anderem Wert aus: %s', (line) => {
    expect(featureInfo('a', spec(line)).autopilot).toBe(false)
  })

  it('liest true mit einem YAML-Kommentar dahinter als an', () => {
    expect(featureInfo('a', spec('autopilot: true # seit Montag')).autopilot).toBe(true)
    expect(featureInfo('a', spec('autopilot: true\t#x')).autopilot).toBe(true)
  })

  it('liest auch die übrigen Schreibweisen von true in YAML', () => {
    expect(featureInfo('a', spec('autopilot: True')).autopilot).toBe(true)
    expect(featureInfo('a', spec('autopilot: TRUE')).autopilot).toBe(true)
  })
})

describe('Markierung setzen und entfernen', () => {
  const original =
    '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\nsessions: ["s1"]\nfremd: 7\n---\n\n# Alpha eins\n\nText.\n'

  it('setzt autopilot: true ohne Anführungszeichen und lässt die anderen Schlüssel, wie sie sind', () => {
    expect(setSpecAutopilot(original, true)).toBe(
      '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\nsessions: ["s1"]\nfremd: 7\nautopilot: true\n---\n\n# Alpha eins\n\nText.\n'
    )
  })

  it('entfernt nur die Zeile: danach steht die Datei wie vorher', () => {
    expect(setSpecAutopilot(setSpecAutopilot(original, true), false)).toBe(original)
  })

  it('ersetzt einen ungültigen Wert an seiner Stelle', () => {
    expect(setSpecAutopilot('---\nautopilot: "yes"\nepic: "welt"\n---\n# A\n', true)).toBe(
      '---\nautopilot: true\nepic: "welt"\n---\n# A\n'
    )
  })

  it('behält CRLF und legt ein Frontmatter an, wo keins war', () => {
    expect(setSpecAutopilot('---\r\ntitle: "A"\r\n---\r\n# A\r\n', true)).toBe(
      '---\r\ntitle: "A"\r\nautopilot: true\r\n---\r\n# A\r\n'
    )
    expect(setSpecAutopilot('# A\n\nText.\n', true)).toBe('---\nautopilot: true\n---\n\n# A\n\nText.\n')
  })

  it('ohne spec.md: an legt eine mit Titel, Beschreibung und Markierung an, aus lässt es ohne', () => {
    const one = { title: 'Alpha', description: 'Erstes Feature.' }
    expect(autopilotSpec(undefined, one, true, 'de')).toBe(
      '---\ntitle: "Alpha"\ndescription: "Erstes Feature."\nautopilot: true\n---\n\n# Alpha\n\n## Tickets\n\n[issues/](issues/)\n'
    )
    expect(autopilotSpec(undefined, one, false, 'de')).toBeUndefined()
  })

  it('ändert nichts, wenn die Markierung schon so steht', () => {
    expect(autopilotSpec(spec('autopilot: true'), feature(), true, 'de')).toBeUndefined()
    expect(autopilotSpec(spec('epic: "welt"'), feature(), false, 'de')).toBeUndefined()
  })
})

describe('Alle Features des Epics (Q86)', () => {
  const features = [
    feature({ id: 'b', epic: 'welt' }),
    feature({ id: 'a', epic: 'welt' }),
    feature({ id: 'c', epic: 'meer' }),
    feature({ id: 'd' }),
    feature({ id: 'e', epic: 'welt', sunset: true })
  ]

  it('sind die Features mit diesem epic:, ohne eingestellte', () => {
    expect(epicFeatureIds(features, 'welt')).toEqual(['b', 'a'])
  })

  it('sind keine für ein leeres oder unbekanntes Epic', () => {
    expect(epicFeatureIds(features, '')).toEqual([])
    expect(epicFeatureIds(features, 'wald')).toEqual([])
  })
})

describe('Schalter am Epic (Q116)', () => {
  const features = [
    feature({ id: 'b', epic: 'welt', autopilot: true }),
    feature({ id: 'a', epic: 'welt' }),
    feature({ id: 'e', epic: 'welt', sunset: true, autopilot: true }),
    feature({ id: 'c', epic: 'meer', autopilot: true })
  ]
  const stored = (one: { autopilot: boolean }): boolean => one.autopilot

  it('zählt die eingeschalteten unter den Features des Epics, ohne eingestellte', () => {
    expect(epicAutopilot(features, 'welt', stored)).toEqual({ on: 1, of: 2 })
    expect(epicAutopilot(features, 'meer', stored)).toEqual({ on: 1, of: 1 })
  })

  it('fragt je Feature, ob er an ist, etwa mit dem Wert, der gerade geschrieben wird', () => {
    expect(epicAutopilot(features, 'welt', () => true)).toEqual({ on: 2, of: 2 })
  })

  it('hat nichts zu schalten ohne Features oder nur mit eingestellten', () => {
    expect(epicAutopilot(features, 'wald', stored)).toEqual({ on: 0, of: 0 })
    expect(epicAutopilot([feature({ id: 'x', epic: 'alt', sunset: true })], 'alt', stored)).toEqual({ on: 0, of: 0 })
  })
})

describe('Einstellen und die Markierung', () => {
  const marked = '---\ntitle: A\nstatus: active\nautopilot: true\n---\n# A\n'

  it('entfernt beim Einstellen autopilot: true in demselben Schreiben', () => {
    const sunset = setSunset(marked, 'Weil.')
    expect(sunset).toBe('---\ntitle: A\nstatus: sunset\nsunset_reason: Weil.\n---\n# A\n')
    expect(featureInfo('a', sunset)).toMatchObject({ sunset: true, autopilot: false })
  })

  it('setzt die Markierung beim Wiederbeleben nicht wieder', () => {
    const revived = setSunset(setSunset(marked, ''), undefined)
    expect(featureInfo('a', revived)).toMatchObject({ sunset: false, autopilot: false })
  })

  it('lässt sie beim Wiederbeleben stehen, wenn sie (von Hand) dasteht', () => {
    const handMarked = '---\ntitle: A\nstatus: sunset\nautopilot: true\n---\n# A\n'
    expect(featureInfo('a', setSunset(handMarked, undefined)).autopilot).toBe(true)
  })
})
