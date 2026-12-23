// Austausch mit dem Studio (agent-driven-interactions/20, Q46): Eine gewählte Fassung wird ein Prototyp mit Herkunft,
// ein Studio-Stand eine neue Frage. Prüfzugänge und Rechte wechseln in keiner Richtung mit dem Inhalt: Datei-, Netz-
// und Live-Freigaben bleiben an der Ausgangsfrage, der Prototyp bekommt keine Session (also keinen Prüftab), und die
// neue Frage geht frisch durch die Veröffentlichungsprüfung.
import { describe, expect, it } from 'vitest'
import { canonicalJson } from '@src/shared/interactions/canonical-json'
import { sid } from '@tests/fakes/session-id'
import { ENV, SESSION, exchangeSetup, prototypeFile } from './studio-exchange.testutil'

const ID = 'pr-01m9fh5nt0garhjtdh'

describe('Fassung ins Studio', () => {
  it('öffnet die gewählte Fassung als Prototyp mit Herkunft und ohne Rechte der Frage', async () => {
    const { core, exchange, project, assigned, live, source, sourceId, grantAll } = await exchangeSetup()
    await grantAll()
    const before = canonicalJson({ interaction: source(), versions: core.controller.versions(sourceId) })

    const copied = await exchange.toStudio(ENV, source(), 1)
    if ('reason' in copied) throw new Error(copied.reason)
    const { prototypeId, source: prototypeSource } = copied
    expect(prototypeSource).toEqual({ kind: 'file', path: `.minimap/studio/imports/${prototypeId}/index.html` })
    expect(project.text(`.minimap/studio/imports/${prototypeId}/index.html`)).toBe('<h1>Fassung 1</h1>')
    const file = JSON.parse(project.text(`.minimap/studio/prototypes/${prototypeId}.json`)) as Record<string, unknown>
    // Nur Name, Quelle und Herkunft: keine Session, keine Datei- oder Netzfreigaben, kein Prüfzugang.
    expect(Object.keys(file)).toEqual(['schema_version', 'id', 'name', 'created_at', 'source', 'origin'])
    // Review B18: Die Herkunft nennt die Ausgangsfrage mit ihrem Titel, nicht nur die Fassung.
    expect(file['origin']).toEqual({
      interaction_id: sourceId,
      title: 'Layout',
      version: 1,
      copied_at: '2026-12-20T09:00:00.000Z'
    })
    expect(file['name']).toBe('Layout')
    expect(assigned.has(prototypeId)).toBe(false)
    // Die Ausgangsfassung bleibt unverändert, ihre Freigaben bleiben an ihr.
    expect(canonicalJson({ interaction: source(), versions: core.controller.versions(sourceId) })).toBe(before)
    expect((await core.fileGrants!.items(source()))[0]?.decision).toBe('interaction')
    expect(core.networkGrants!.items(source())[0]?.decision).toBe('interaction')
    expect(live.fieldsOf(source())).toEqual(['wahl'])
  })

  it('überschreibt nie einen belegten Ordner, sondern nimmt eine neue ID', async () => {
    const { exchange, project, source, nextRandom } = await exchangeSetup()
    const first = await exchange.toStudio(ENV, source(), 1)
    if ('reason' in first) throw new Error(first.reason)
    // Derselbe Zufall ergäbe beinahe dieselbe ID; der belegte Ordner bleibt, wie er ist.
    project.folders.add(`.minimap/studio/imports/${nextRandom()}`)
    const second = await exchange.toStudio(ENV, source(), 1)
    if ('reason' in second) throw new Error(second.reason)
    expect(second.prototypeId).not.toBe(first.prototypeId)
    expect(project.text(`.minimap/studio/imports/${first.prototypeId}/index.html`)).toBe('<h1>Fassung 1</h1>')
  })

  it('kopiert keine Fassung ohne eingefrorenen Stand und keinen Kurztyp', async () => {
    const { exchange, source } = await exchangeSetup()
    expect(await exchange.toStudio(ENV, source(), 2)).toEqual({ reason: 'gone' })
    const quick = { ...source(), content: { type: 'choice', question: 'x', options: [] } }
    expect(await exchange.toStudio(ENV, quick, 1)).toEqual({ reason: 'unsupported' })
    const empty = await exchangeSetup({ snapshot: { files: async () => ({ reason: 'missing' }) } })
    expect(await empty.exchange.toStudio(ENV, empty.source(), 1)).toEqual({ reason: 'missing' })
  })
})

describe('Studio-Stand zur Entscheidung', () => {
  it('legt eine neue Frage der zugeordneten Session an; die Ausgangsfrage und ihre Rechte bleiben', async () => {
    const { core, exchange, project, assigned, live, drafts, source, sourceId, grantAll } = await exchangeSetup()
    await grantAll()
    // Gefälschte Herkunft: Sie verweist auf die Ausgangsfrage, gibt aber kein Recht.
    prototypeFile(project, ID, { origin: { interaction_id: sourceId, version: 1, copied_at: '2026-12-20T08:00:00Z' } })
    assigned.set(ID, SESSION)
    const before = canonicalJson({ interaction: source(), versions: core.controller.versions(sourceId) })
    const staged = drafts.staged.length

    const offered = await exchange.offer(ENV, ID, 'studio-k1')
    if ('reason' in offered) throw new Error(offered.reason)
    expect(offered.interactionId).not.toBe(sourceId)
    const created = core.controller.book().interactions[offered.interactionId]!
    expect(created).toMatchObject({ version: 1, state: 'pending', title: 'Entwurf', owner: { sessionId: SESSION } })
    expect(created.content).toMatchObject({
      package: 'design/entwurf',
      answer: 'frame',
      question: { text: 'Diesen Stand übernehmen?' }
    })
    expect(created.content).not.toHaveProperty('files')
    expect(created.content).not.toHaveProperty('network')
    // Frisch geprüft (Ticket 12), ohne Freigaben; die der Ausgangsfrage bleiben an ihr.
    expect(drafts.staged.length).toBe(staged + 1)
    expect(await core.fileGrants!.items(created)).toEqual([])
    expect(core.networkGrants!.items(created)).toEqual([])
    expect(live.fieldsOf(created)).toBeUndefined()
    expect(canonicalJson({ interaction: source(), versions: core.controller.versions(sourceId) })).toBe(before)
    expect((await core.fileGrants!.items(source()))[0]?.decision).toBe('interaction')
    expect(core.networkGrants!.items(source())[0]?.decision).toBe('interaction')
    // Dieselbe Absicht noch einmal legt keine zweite Frage an.
    expect(await exchange.offer(ENV, ID, 'studio-k1')).toEqual(offered)
  })

  it('ohne zugeordnete Session oder ohne ihre Bindung unauthorized', async () => {
    const { core, exchange, project, assigned } = await exchangeSetup()
    prototypeFile(project, ID)
    expect(await exchange.offer(ENV, ID, 'k')).toEqual({ reason: 'unauthorized' })
    assigned.set(ID, sid('22222222-2222-4222-8222-222222222222'))
    expect(await exchange.offer(ENV, ID, 'k')).toEqual({ reason: 'unauthorized' })
    assigned.set(ID, SESSION)
    core.gateway.dispose()
    expect(await exchange.offer(ENV, ID, 'k')).toEqual({ reason: 'unauthorized' })
  })

  it('eine Dev-URL ist kein fester Stand, ein fehlender Prototyp ist weg', async () => {
    const { exchange, project, assigned } = await exchangeSetup()
    prototypeFile(project, ID, { source: { kind: 'url', origin: 'http://localhost:5173', route: '/' } })
    assigned.set(ID, SESSION)
    expect(await exchange.offer(ENV, ID, 'k')).toEqual({ reason: 'unsupported' })
    expect(await exchange.offer(ENV, 'pr-01m9fh5nt0garhjtdz', 'k')).toEqual({ reason: 'gone' })
  })

  it('ein Stand unter einem Punktordner geht als Inline-HTML', async () => {
    const { core, exchange, project, assigned } = await exchangeSetup()
    project.files.set('.scratch/x/prototype/y/clickdummy.html', new TextEncoder().encode('<h1>Clickdummy</h1>'))
    prototypeFile(project, ID, { source: { kind: 'file', path: '.scratch/x/prototype/y/clickdummy.html' } })
    assigned.set(ID, SESSION)
    const offered = await exchange.offer(ENV, ID, 'k')
    if ('reason' in offered) throw new Error(offered.reason)
    expect(core.controller.book().interactions[offered.interactionId]?.content).toMatchObject({
      html: '<h1>Clickdummy</h1>',
      answer: 'frame'
    })
  })
})
