/**
 * Skill-Ordner (workflows/31), Grenzfälle: Formfehler, Verweise im Ordner, gescheiterte Rücknahme,
 * Entfernen fremder oder geänderter Ordner und Umbenennen mit belegtem Namen oder halbem Löschen.
 */
import { describe, expect, it } from 'vitest'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import dienste from '@fixtures/workflows/skill/dienste/definition.json'
import { NAME, ROOT, results, setup, targets, tokens } from './skills.testutil'

describe('Grenzen', () => {
  it('Formfehler sperren das Schreiben (skill-invalid): ein gemerkter Name außerhalb des Standards', async () => {
    const { state, skills, request, raw } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    await raw.makeFolder(ROOT, '.agents/skills/Gross_Review/references' as never, { parents: true })
    for (const [path, data] of [...raw.contents()].filter(([path]) => path.startsWith('.agents/skills/'))) {
      await raw.createExclusive(ROOT, path.replace(NAME, 'Gross_Review') as never, data)
      await raw.remove(ROOT, path as never)
    }
    const now = await state()
    expect(now['agents']?.folder).toBe('Gross_Review')
    expect(now['agents']?.errors).toContainEqual({ reason: 'name-not-folder', name: NAME, folder: 'Gross_Review' })
    const before = new Map(raw.contents())
    const result = await skills.write({ ...request, replace: true, targets: tokens(now, 'agents') })
    expect(results(result)).toEqual({ agents: 'skill-invalid' })
    expect(raw.contents()).toEqual(before)
  })

  it('ein Verweis im Ordner sperrt ihn (fremd, Grund link)', async () => {
    const { state, skills, request } = setup({ link: `.agents/skills/${NAME}/references` })
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    expect((await state())['agents']?.status).toEqual({ state: 'foreign', reason: 'link' })
  })

  it('scheitert auch das Zurücknehmen, meldet es rollback-failed', async () => {
    const fail = (method: string, entry: string) =>
      (method === 'createExclusive' && entry.includes('/references/')) || method === 'removeEmptyFolder'
    const { state, skills, request } = setup({ fail })
    const result = await skills.write({ ...request, replace: false, targets: tokens(await state(), 'claude') })
    expect(results(result)).toEqual({ claude: 'rollback-failed' })
  })

  it('Entfernen lehnt einen Ordner ab, der seinen Marker verloren hat, auch mit Bestätigung', async () => {
    const { state, skills, request, raw, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    await raw.writeText(ROOT, `.agents/skills/${NAME}/SKILL.md` as never, 'kein Marker mehr\n', 'any')
    const foreign = (await state())['agents']!
    expect(foreign.status).toEqual({ state: 'foreign', reason: 'unmarked' })
    const removal = [{ target: 'agents' as const, folder: NAME, token: foreign.removeToken }]
    expect(results(await skills.remove({ id: 'wf-lang', replace: true, targets: removal }))).toEqual({
      agents: 'foreign'
    })
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
  })

  it('Entfernen eines von Hand geänderten Ordners nur mit Bestätigung', async () => {
    const { state, skills, request, raw, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    await raw.writeText(ROOT, `.agents/skills/${NAME}/references/gruendliches-review.md` as never, 'x\n', 'any')
    const edited = (await state())['agents']!
    expect(edited.status).toEqual({ state: 'modified', reason: 'edited' })
    const removal = [{ target: 'agents' as const, folder: NAME, token: edited.removeToken }]
    expect(results(await skills.remove({ id: 'wf-lang', replace: false, targets: removal }))).toEqual({
      agents: 'skill-modified'
    })
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
    expect(results(await skills.remove({ id: 'wf-lang', replace: true, targets: removal }))).toEqual({ agents: 'ok' })
  })

  it('Entfernen sieht eine von Hand gesetzte Zeile disable-model-invocation unter .agents/skills/, auch ohne Fassung', async () => {
    const { state, skills, request, raw, own, publish } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    const path = `.agents/skills/${NAME}/SKILL.md`
    const text = raw.contents().get(path)
    await raw.writeText(
      ROOT,
      path as never,
      new TextDecoder().decode(text).replace('\nmetadata:', '\ndisable-model-invocation: true\nmetadata:'),
      'any'
    )
    const edited = (await state())['agents']!
    expect(edited.status).toEqual({ state: 'modified', reason: 'edited' })
    const removal = [{ target: 'agents' as const, folder: NAME, token: edited.removeToken }]
    expect(results(await skills.remove({ id: 'wf-lang', replace: false, targets: removal }))).toEqual({
      agents: 'skill-modified'
    })
    publish(undefined)
    const status = await skills.status(request)
    if (!('removable' in status)) throw new Error('removable fehlt')
    expect(status.removable).toMatchObject([{ target: 'agents', status: { state: 'modified', reason: 'edited' } }])
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
  })

  it('Entfernen verlangt den Marker dieser ID, auch wenn der Fingerabdruck stimmt', async () => {
    const { state, skills, request, raw, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    const read = (await state())['agents']!
    expect(read.status).toEqual({ state: 'current' })
    const removal = [{ target: 'agents' as const, folder: NAME, token: read.removeToken }]
    expect(results(await skills.remove({ id: 'wf-anderer', replace: true, targets: removal }))).toEqual({
      agents: 'foreign'
    })
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
    expect(raw.contents().size).toBeGreaterThan(0)
  })

  it('Entfernen mit dem Stand eines anderen Workflows trifft nie dessen Ordner', async () => {
    const { skills, publish, own } = setup()
    publish({ ...dienste })
    const other = { id: 'wf-dienste', version: '3', language: 'de' as const }
    const shown = targets(await skills.status(other))
    await skills.write({ ...other, replace: false, targets: tokens(shown, 'agents') })
    const { folder, removeToken } = targets(await skills.status(other))['agents']!
    const removal = [{ target: 'agents' as const, folder, token: removeToken }]
    expect(results(await skills.remove({ id: 'wf-lang', replace: true, targets: removal }))).toEqual({
      agents: 'foreign'
    })
    expect(own('.agents/skills/release-vorbereiten/')).toHaveLength(1)
  })
})

describe('Umbenennen, Grenzen', () => {
  it('liegt unter dem neuen Namen schon etwas, kommt name-taken', async () => {
    const { state, skills, request, publish, raw } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    await raw.makeFolder(ROOT, '.agents/skills/tiefes-review' as never)
    await raw.createExclusive(ROOT, '.agents/skills/tiefes-review/SKILL.md' as never, 'fremd\n')
    publish({ ...lang, name: 'Tiefes Review' })
    const result = await skills.rename({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    expect(results(result)).toEqual({ agents: 'name-taken' })
    expect(raw.contents().get('.agents/skills/tiefes-review/SKILL.md')).toEqual(new TextEncoder().encode('fremd\n'))
  })

  it('beide Ziele in einer Anfrage: das erste macht den Stand des zweiten nicht ungültig', async () => {
    const { state, skills, request, publish, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    publish({ ...lang, name: 'Tiefes Review' })
    const result = await skills.rename({ ...request, replace: false, targets: tokens(await state()) })
    expect(results(result)).toEqual({ claude: 'ok', agents: 'ok' })
    expect(own('.claude/skills/tiefes-review/')).toHaveLength(2)
    expect(own('.agents/skills/tiefes-review/')).toHaveLength(2)
    expect(own(`.claude/skills/${NAME}/`)).toEqual([])
  })

  it('lässt sich der alte Ordner nicht löschen, bleibt der neue vollständig (rename-incomplete)', async () => {
    const fail = (method: string, entry: string) => method === 'remove' && entry === `.agents/skills/${NAME}`
    const { state, skills, request, publish, own } = setup({ fail })
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    publish({ ...lang, name: 'Tiefes Review' })
    const result = await skills.rename({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    expect(results(result)).toEqual({ agents: 'rename-incomplete' })
    expect(own('.agents/skills/tiefes-review/')).toHaveLength(2)
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
    const after = await state()
    expect(after['agents']).toMatchObject({ folder: 'tiefes-review', status: { state: 'current' } })
  })
})
