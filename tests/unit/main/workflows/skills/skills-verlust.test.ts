/**
 * Skill-Ordner (workflows/31, S16): Was beim Entfernen eines *abweichenden* Skills verloren geht. Der
 * Stand je Ziel trägt in `lost` den Diff zwischen dem, was Minimap eingerichtet hat (aus der
 * eingerichteten Fassung neu erzeugt, erkannt am getragenen Fingerabdruck), und dem Ordner auf der Platte.
 */
import { describe, expect, it } from 'vitest'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import { NAME, ROOT, setup, tokens } from './skills.testutil'

const REFERENCE = `.agents/skills/${NAME}/references/gruendliches-review.md`

describe('Was beim Entfernen verloren geht (lost)', () => {
  it('ohne Ordner, aktuell oder veraltet: null', async () => {
    const { state, skills, request, keep, publish } = setup()
    expect((await state())['agents']?.lost).toBeNull()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    expect((await state())['agents']?.lost).toBeNull()
    keep({ ...lang })
    publish({ ...lang, version: '4' })
    expect((await state({ version: '4' }))['agents']?.lost).toBeNull()
  })

  it('von Hand geändert: die Änderungen gegenüber dem Eingerichteten, je Datei', async () => {
    const { state, skills, request, raw, text } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    const before = text(REFERENCE) ?? ''
    await raw.writeText(ROOT, REFERENCE as never, before + 'Eigene Zeile\r\n', 'any')
    await raw.writeText(ROOT, `.agents/skills/${NAME}/notizen.md` as never, 'Notiz\n', 'any')
    const agents = (await state())['agents']!
    expect(agents.status).toEqual({ state: 'modified', reason: 'edited' })
    expect(agents.lost?.map((change) => [change.path, change.change])).toEqual([
      ['notizen.md', 'added'],
      ['references/gruendliches-review.md', 'changed']
    ])
    const changed = agents.lost?.find((change) => change.change === 'changed')
    expect(JSON.stringify(changed?.diff)).toContain('Eigene Zeile')
    expect(JSON.stringify(changed?.diff)).not.toContain('\\r')
  })

  it('von Hand geändert in einer älteren Fassung und der anderen Sprache: aus dieser Fassung erzeugt', async () => {
    const { state, skills, request, raw, keep, publish } = setup()
    await skills.write({
      ...request,
      language: 'en',
      replace: false,
      targets: tokens(await state({ language: 'en' }), 'agents')
    })
    await raw.writeText(ROOT, REFERENCE as never, 'ersetzt\n', 'any')
    keep({ ...lang })
    publish({ ...lang, version: '4', name: 'Großes Review' })
    const agents = (await state({ version: '4' }))['agents']!
    expect(agents.status).toEqual({ state: 'modified', reason: 'edited' })
    expect(agents.lost?.map((change) => [change.path, change.change])).toEqual([
      ['references/gruendliches-review.md', 'changed']
    ])
  })

  it('lässt sich das Eingerichtete nicht mehr erzeugen (Fassung fehlt): null', async () => {
    const { state, skills, request, raw, publish } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    await raw.writeText(ROOT, REFERENCE as never, 'ersetzt\n', 'any')
    publish({ ...lang, version: '4' })
    const agents = (await state({ version: '4' }))['agents']!
    expect(agents.status).toEqual({ state: 'modified', reason: 'edited' })
    expect(agents.lost).toBeNull()
  })
})
