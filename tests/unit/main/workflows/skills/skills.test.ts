/**
 * Workflows als Skill-Ordner (workflows/31, ADR 0035) gegen den Fake des Ports der Umgebungsdateien:
 * Zustand je Ziel, Schreiben nur gegen den gezeigten Stand, Rücknahme bei einem Fehler, Entfernen nur mit
 * Marker, Umbenennen nur auf Anfrage. Außerhalb der eigenen Ordner bleibt jede Datei Byte für Byte.
 */
import { describe, expect, it } from 'vitest'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import dienste from '@fixtures/workflows/skill/dienste/definition.json'
import { NAME, ROOT, results, setup, targets, tokens, type Definition } from './skills.testutil'

describe('Zustand', () => {
  it('ohne Ordner: nicht eingerichtet in beiden Zielen, mit dem Diff aller Dateien, ohne zu schreiben', async () => {
    const { state, calls, others } = setup()
    const before = others()
    const { claude, agents } = await state()
    expect(claude?.status).toEqual({ state: 'missing' })
    expect(agents?.status).toEqual({ state: 'missing' })
    expect(claude?.folder).toBe(NAME)
    expect(agents?.changes.map((change) => [change.path, change.change])).toEqual([
      ['SKILL.md', 'added'],
      ['references/gruendliches-review.md', 'added']
    ])
    expect(claude?.errors).toEqual([])
    expect(calls).toEqual([])
    expect(others()).toEqual(before)
  })

  it('eine fremde Fassung gleichen Namens ohne Marker ergibt den eigenen Grund, und nichts wird geschrieben', async () => {
    const foreign = { [`.agents/skills/${NAME}/SKILL.md`]: '---\nname: grosses-review\n---\nvon Hand\n' }
    const { state, skills, request, raw, calls } = setup({ entries: foreign })
    const now = await state()
    expect(now['agents']?.status).toEqual({ state: 'foreign', reason: 'unmarked' })
    expect(now['agents']?.changes).toEqual([])
    expect(now['agents']?.removes).toEqual([])
    const snapshot = new Map(raw.contents())
    const result = await skills.write({ ...request, replace: true, targets: tokens(now, 'agents') })
    expect(results(result)).toEqual({ agents: 'foreign' })
    const removed = await skills.remove({
      id: 'wf-lang',
      replace: true,
      targets: [{ target: 'agents', folder: NAME, token: now['agents']!.removeToken }]
    })
    expect(results(removed)).toEqual({ agents: 'foreign' })
    expect(raw.contents()).toEqual(snapshot)
    expect(calls).toEqual([])
  })

  it('ein Verweis auf dem Weg sperrt das Ziel (fremd, Grund link)', async () => {
    const { state } = setup({ link: '.claude' })
    expect((await state())['claude']?.status).toEqual({ state: 'foreign', reason: 'link' })
  })

  it('ohne gültige Fassung (archiviert, gelöscht): not-published, eigene Ordner bleiben entfernbar', async () => {
    const { state, skills, request, publish, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    publish(undefined)
    const status = await skills.status(request)
    if (!('removable' in status)) throw new Error('removable fehlt')
    expect(status.reason).toBe('not-published')
    expect(status.removable).toMatchObject([
      {
        target: 'agents',
        folder: NAME,
        status: { state: 'outdated', installed: '3' },
        removes: ['SKILL.md', 'references/gruendliches-review.md']
      }
    ])
    const targets = status.removable.map(({ target, folder, removeToken }) => ({ target, folder, token: removeToken }))
    expect(results(await skills.remove({ id: 'wf-lang', replace: false, targets }))).toEqual({ agents: 'ok' })
    expect(own('.agents/skills/')).toEqual([])
  })
  it('ohne gültige Fassung: ein von Hand geänderter Ordner ist abweichend und geht nur mit Bestätigung', async () => {
    const { state, skills, request, publish, raw, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'claude') })
    await raw.writeText(ROOT, `.claude/skills/${NAME}/references/gruendliches-review.md` as never, 'von Hand\n', 'any')
    publish(undefined)
    const status = await skills.status(request)
    if (!('removable' in status)) throw new Error('removable fehlt')
    expect(status.removable).toMatchObject([{ target: 'claude', status: { state: 'modified', reason: 'edited' } }])
    const targets = status.removable.map(({ target, folder, removeToken }) => ({ target, folder, token: removeToken }))
    expect(results(await skills.remove({ id: 'wf-lang', replace: false, targets }))).toEqual({
      claude: 'skill-modified'
    })
    expect(results(await skills.remove({ id: 'wf-lang', replace: true, targets }))).toEqual({ claude: 'ok' })
    expect(own('.claude/skills/')).toEqual(['.claude/skills/eigener/SKILL.md'])
  })
})

describe('Sprache', () => {
  it('ein Skill in der anderen Sprache ist aktuell, mit seiner Sprache; die gewählte Sprache bleibt schreibbar', async () => {
    const { state, skills, request, text } = setup()
    const english = { ...request, language: 'en' as const }
    await skills.write({ ...english, replace: false, targets: tokens(await state(english)) })
    const before = text(`.agents/skills/${NAME}/SKILL.md`)
    expect((await state(english))['agents']).toMatchObject({
      status: { state: 'current' },
      language: 'en',
      unchanged: true
    })
    const german = await state()
    expect(german['agents']).toMatchObject({ status: { state: 'current' }, language: 'en', unchanged: false })
    expect(german['agents']?.changes.length).toBeGreaterThan(0)
    expect(results(await skills.write({ ...request, replace: false, targets: tokens(german, 'agents') }))).toEqual({
      agents: 'ok'
    })
    expect(text(`.agents/skills/${NAME}/SKILL.md`)).not.toBe(before)
    expect((await state())['agents']).toMatchObject({ status: { state: 'current' }, language: 'de', unchanged: true })
  })

  it('eine ältere Fassung nennt die Sprache, in der sie geschrieben ist; eine Handänderung keine', async () => {
    const { state, skills, request, publish, keep, raw } = setup()
    const english = { ...request, language: 'en' as const }
    await skills.write({ ...english, replace: false, targets: tokens(await state(english)) })
    keep({ ...lang })
    publish({ ...lang, version: '4' })
    expect((await state({ version: '4' }))['agents']).toMatchObject({
      status: { state: 'outdated', installed: '3' },
      language: 'en',
      unchanged: false
    })
    await raw.writeText(ROOT, `.agents/skills/${NAME}/references/gruendliches-review.md` as never, 'von Hand\n', 'any')
    expect((await state({ version: '4' }))['agents']).toMatchObject({
      status: { state: 'modified', reason: 'edited' },
      language: null
    })
  })
})

describe('Schreiben', () => {
  it('schreibt zwei echte Kopien, danach aktuell; alles andere bleibt Byte für Byte', async () => {
    const { state, skills, request, own, others, text } = setup()
    const before = others()
    const result = await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    expect(results(result)).toEqual({ claude: 'ok', agents: 'ok' })
    expect(own(`.claude/skills/${NAME}/`)).toEqual([
      `.claude/skills/${NAME}/SKILL.md`,
      `.claude/skills/${NAME}/references/gruendliches-review.md`
    ])
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
    expect(text(`.agents/skills/${NAME}/SKILL.md`)).toContain('minimap-workflow: "wf-lang"')
    expect(others()).toEqual(before)
    const after = await state()
    expect(after['claude']?.status).toEqual({ state: 'current' })
    expect(after['agents']?.status).toEqual({ state: 'current' })
    expect(after['agents']?.changes).toEqual([])
  })

  it('nur die Kopie unter .claude/skills/ eines Workflows mit Wirkung bekommt disable-model-invocation', async () => {
    const { skills, publish, text } = setup()
    publish({ ...dienste })
    const request = { id: 'wf-dienste', version: '3', language: 'de' as const }
    const now = targets(await skills.status(request))
    await skills.write({ ...request, replace: false, targets: tokens(now) })
    expect(text('.claude/skills/release-vorbereiten/SKILL.md')).toContain('disable-model-invocation: true')
    expect(text('.agents/skills/release-vorbereiten/SKILL.md')).not.toContain('disable-model-invocation')
    expect(targets(await skills.status(request))['claude']?.status).toEqual({ state: 'current' })
  })

  it('hat sich der Ordner seit dem Diff geändert, kommt file-changed, und nichts wird geschrieben', async () => {
    const { state, skills, request, raw, publish } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    publish({ ...lang, version: '4', name: 'Großes Review' })
    const shown = await state({ version: '4' })
    const reference = `.agents/skills/${NAME}/references/gruendliches-review.md`
    await raw.writeText(ROOT, reference as never, 'von Hand\n', 'any')
    const snapshot = new Map(raw.contents())
    const result = await skills.write({ ...request, version: '4', replace: true, targets: tokens(shown, 'agents') })
    expect(results(result)).toEqual({ agents: 'file-changed' })
    expect(raw.contents()).toEqual(snapshot)
  })

  it('auch eine andere Sprache als im gezeigten Diff ist file-changed', async () => {
    const { state, skills, request } = setup()
    const shown = await state()
    const result = await skills.write({ ...request, language: 'en', replace: false, targets: tokens(shown) })
    expect(results(result)).toEqual({ claude: 'file-changed', agents: 'file-changed' })
  })

  it('abweichend wird nur mit Bestätigung ersetzt', async () => {
    const { state, skills, request, raw, text } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    const reference = `.agents/skills/${NAME}/references/gruendliches-review.md`
    await raw.writeText(ROOT, reference as never, 'von Hand\n', 'any')
    const changed = await state()
    expect(changed['agents']?.status).toEqual({ state: 'modified', reason: 'edited' })
    expect(changed['claude']?.status).toEqual({ state: 'current' })
    const refused = await skills.write({ ...request, replace: false, targets: tokens(changed, 'agents') })
    expect(results(refused)).toEqual({ agents: 'skill-modified' })
    expect(text(reference)).toBe('von Hand\n')
    const replaced = await skills.write({ ...request, replace: true, targets: tokens(changed, 'agents') })
    expect(results(replaced)).toEqual({ agents: 'ok' })
    expect((await state())['agents']?.status).toEqual({ state: 'current' })
  })

  it('eine neuere Fassung: veraltet, Aktualisieren entfernt nicht mehr erzeugte Dateien', async () => {
    const { state, skills, request, publish, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    const short = {
      ...lang,
      version: '4',
      nodes: (lang.nodes as Definition[]).map((node) => ({ ...node, settings: {} }))
    }
    publish(short)
    const next = await state({ version: '4' })
    expect(next['agents']?.status).toEqual({ state: 'outdated', installed: '3' })
    expect(next['agents']?.changes.map((change) => change.change)).toContain('removed')
    expect(results(await skills.write({ ...request, version: '4', replace: false, targets: tokens(next) }))).toEqual({
      claude: 'ok',
      agents: 'ok'
    })
    expect(own(`.agents/skills/${NAME}/`)).toEqual([`.agents/skills/${NAME}/SKILL.md`])
    expect((await state({ version: '4' }))['agents']?.status).toEqual({ state: 'current' })
  })
})

describe('Fehler beim Schreiben', () => {
  it('ein Fehler im zweiten Ziel lässt es unverändert und das erste vollständig', async () => {
    const fail = (method: string, entry: string) =>
      method === 'createExclusive' && entry.startsWith('.agents/skills/' + NAME + '/references')
    const { state, skills, request, raw, own, others } = setup({ fail })
    const before = others()
    const result = await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    expect(results(result)).toEqual({ claude: 'ok', agents: 'write-failed' })
    expect(own('.agents/skills/')).toEqual([])
    expect([...raw.folders()].filter((folder) => folder.startsWith('.agents/'))).toEqual([])
    expect(own(`.claude/skills/${NAME}/`)).toHaveLength(2)
    expect(others()).toEqual(before)
    const after = await state()
    expect(after['claude']?.status).toEqual({ state: 'current' })
    expect(after['agents']?.status).toEqual({ state: 'missing' })
  })

  it('wird die Fassung zwischen zwei Zielen zurückgezogen, meldet es das Teilergebnis', async () => {
    let withdraw = () => {}
    const fail = (method: string, entry: string) => {
      if (method === 'createExclusive' && entry.startsWith(`.claude/skills/${NAME}/references`)) withdraw()
      return false
    }
    const { state, skills, request, own, publish } = setup({ fail })
    withdraw = () => publish(undefined)
    const result = await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    expect(results(result)).toEqual({ claude: 'ok', agents: 'not-published' })
    expect(own(`.claude/skills/${NAME}/`)).toHaveLength(2)
    expect(own('.agents/skills/')).toEqual([])
  })

  it('ist die Fassung schon vor dem ersten Ziel zurückgezogen, bleibt es bei not-published', async () => {
    const { state, skills, request, publish, calls } = setup()
    const shown = tokens(await state())
    publish(undefined)
    expect(await skills.write({ ...request, replace: false, targets: shown })).toEqual({ reason: 'not-published' })
    expect(calls).toEqual([])
  })

  it('beim Aktualisieren stellt ein Fehler die alten Bytes wieder her', async () => {
    let failing = false
    const fail = (method: string, entry: string) => failing && method === 'remove' && entry.includes('/references/')
    const { state, skills, request, publish, raw } = setup({ fail })
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'claude') })
    const snapshot = new Map(raw.contents())
    publish({ ...lang, version: '4', nodes: (lang.nodes as Definition[]).map((node) => ({ ...node, settings: {} })) })
    failing = true
    const result = await skills.write({
      ...request,
      version: '4',
      replace: false,
      targets: tokens(await state({ version: '4' }), 'claude')
    })
    expect(results(result)).toEqual({ claude: 'write-failed' })
    expect(raw.contents()).toEqual(snapshot)
  })
})

describe('Entfernen', () => {
  it('löscht nur Ordner mit Marker, in jedem gewählten Ziel; leere Elternordner bleiben', async () => {
    const { state, skills, request, own, raw, others } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    const before = others()
    const now = await state()
    expect(now['claude']?.removes).toEqual(['SKILL.md', 'references/gruendliches-review.md'])
    const removal = Object.values(now).map(({ target, folder, removeToken }) => ({
      target,
      folder,
      token: removeToken
    }))
    expect(results(await skills.remove({ id: 'wf-lang', replace: false, targets: removal }))).toEqual({
      claude: 'ok',
      agents: 'ok'
    })
    expect(own(`.claude/skills/${NAME}/`)).toEqual([])
    expect(own(`.agents/skills/${NAME}/`)).toEqual([])
    expect(raw.folders().has('.agents/skills')).toBe(true)
    expect(others()).toEqual(before)
    expect((await state())['agents']?.status).toEqual({ state: 'missing' })
  })

  it('ohne eigenen Ordner: not-installed, auch wenn ein anderer Workflow einen Skill hat', async () => {
    const { state, skills, request, publish } = setup()
    publish({ ...dienste })
    const other = { id: 'wf-dienste', version: '3', language: 'de' as const }
    await skills.write({ ...other, replace: false, targets: tokens(targets(await skills.status(other)), 'agents') })
    publish({ ...lang })
    const token = (await state())['agents']!.removeToken
    const missing = await skills.remove({
      id: 'wf-lang',
      replace: false,
      targets: [{ target: 'agents', folder: NAME, token }]
    })
    expect(results(missing)).toEqual({ agents: 'not-installed' })
    expect((await state())['agents']?.status).toEqual({ state: 'missing' })
    expect(request.id).toBe('wf-lang')
  })
})

describe('Umbenennen', () => {
  it('der Name bleibt an der ID, der Zustand ist abweichend mit renamed; der Ordner geht nur auf Anfrage', async () => {
    const { state, skills, request, publish, own } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    publish({ ...lang, name: 'Tiefes Review' })
    const renamed = await state()
    expect(renamed['agents']?.status).toEqual({ state: 'modified', reason: 'renamed' })
    expect(renamed['agents']?.folder).toBe(NAME)
    expect(renamed['agents']?.rename?.folder).toBe('tiefes-review')
    expect(own(`.agents/skills/${NAME}/`)).toHaveLength(2)
    const result = await skills.rename({ ...request, replace: false, targets: tokens(renamed, 'agents') })
    expect(results(result)).toEqual({ agents: 'ok' })
    expect(own(`.agents/skills/${NAME}/`)).toEqual([])
    expect(own('.agents/skills/tiefes-review/')).toHaveLength(2)
    const after = await state()
    expect(after['agents']?.status).toEqual({ state: 'current' })
    expect(after['claude']?.status).toEqual({ state: 'modified', reason: 'renamed' })
  })

  it('ein Ziel ohne eigenen Ordner übernimmt den gemerkten Namen des anderen', async () => {
    const { state, skills, request, publish } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state(), 'agents') })
    publish({ ...lang, name: 'Tiefes Review' })
    const now = await state()
    expect(now['claude']).toMatchObject({ folder: NAME, status: { state: 'missing' }, rename: null })
    const result = await skills.rename({ ...request, replace: false, targets: tokens(now, 'claude') })
    expect(results(result)).toEqual({ claude: 'not-installed' })
  })

  it('ohne Umbenennung: not-renamed', async () => {
    const { state, skills, request } = setup()
    await skills.write({ ...request, replace: false, targets: tokens(await state()) })
    const result = await skills.rename({ ...request, replace: false, targets: tokens(await state(), 'claude') })
    expect(results(result)).toEqual({ claude: 'not-renamed' })
  })
})
