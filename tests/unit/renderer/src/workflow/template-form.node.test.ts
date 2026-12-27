import { describe, expect, it } from 'vitest'
import { isTemplateId, type SessionTemplate, type TemplateLists } from '@src/shared/workflow/templates'
import {
  contentOf,
  draftDirty,
  draftOf,
  draftProblem,
  entryState,
  entryStateText,
  listsReaction,
  makeDefault,
  rebase,
  runSave,
  runSteps,
  savePlan,
  seedQuestionEntries,
  slugOf,
  takenIds,
  templateList,
  toggleEntry,
  uniqueTemplateId,
  type TemplateIo,
  type TemplateStep
} from '@src/renderer/src/workflow/template-form'

const template = (
  id: string,
  origin: SessionTemplate['origin'],
  extra: Partial<SessionTemplate> = {}
): SessionTemplate => ({
  id,
  origin,
  name: id,
  description: '',
  entries: ['ticket'],
  defaults: [],
  prompt: `Prompt ${id}`,
  ...(origin === 'builtin' ? {} : { hash: `hash-${origin}-${id}` }),
  ...extra
})

const lists = (
  repo: SessionTemplate[],
  local: SessionTemplate[] = [],
  invalid: TemplateLists['invalid'] = []
): TemplateLists => ({ repo, local, invalid })

describe('slugOf und uniqueTemplateId', () => {
  it('macht aus dem Namen eine gültige ID, mit ausgeschriebenen Umlauten', () => {
    expect(slugOf('Feature klären')).toBe('feature-klaeren')
    expect(slugOf('  Größe & Maße!  ')).toBe('groesse-masse')
    expect(slugOf('Café crème')).toBe('cafe-creme')
    expect(slugOf('---')).toBe('')
    const long = slugOf(`${'a'.repeat(59)} b`)
    expect(long.length).toBeLessThanOrEqual(60)
    expect(isTemplateId(long)).toBe(true)
  })

  it('hängt eine Zahl an, wenn es die ID an einem der beiden Orte schon gibt', () => {
    const taken = takenIds(
      lists([template('review', 'repo')], [template('review-2', 'local')], [{ origin: 'local', file: 'review-3.md' }])
    )
    expect(uniqueTemplateId('Review', taken)).toBe('review-4')
    expect(uniqueTemplateId('Neu', taken)).toBe('neu')
    expect(uniqueTemplateId('???', new Set())).toBe('vorlage')
    expect(uniqueTemplateId('???', new Set(['vorlage']))).toBe('vorlage-2')
    // Reservierte Dateinamen unter Windows taugen nicht als ID.
    expect(isTemplateId(uniqueTemplateId('CON', new Set()))).toBe(true)
    // Lang: Die Zahl passt noch hinein.
    const id = uniqueTemplateId('x'.repeat(80), new Set(['x'.repeat(60)]))
    expect(id).toBe(`${'x'.repeat(58)}-2`)
  })
})

describe('Entwurf', () => {
  it('ist nach dem Speichern nicht geändert, auch wenn Leerraum und Folge anders waren', () => {
    const base = draftOf(template('a', 'repo', { entries: ['new-bug', 'ticket'], defaults: ['ticket'] }), 'local')
    expect(base.origin).toBe('repo')
    expect(draftDirty({ ...base, name: ' a ', prompt: 'Prompt a\n\n' }, base)).toBe(false)
    expect(draftDirty({ ...base, entries: ['ticket', 'new-bug'] }, base)).toBe(false)
    expect(draftDirty({ ...base, prompt: 'anders' }, base)).toBe(true)
    expect(draftDirty({ ...base, origin: 'local' }, base)).toBe(true)
    expect(draftDirty({ ...base, target: '' }, base)).toBe(true)
    expect(draftDirty({ ...base, provider: 'gemini' }, base)).toBe(true)
    expect(draftDirty({ ...base, model: 'opus' }, base)).toBe(true)
    expect(contentOf({ ...base, provider: 'gemini', model: 'gemini-4-neon-high' })).toMatchObject({
      provider: 'gemini',
      model: 'gemini-4-neon-high'
    })
  })

  it('legt eine eingebaute Vorlage an dem gewählten Ort an', () => {
    expect(draftOf(template('grilling', 'builtin'), 'repo').origin).toBe('repo')
  })

  it('braucht Namen und Prompt', () => {
    const draft = draftOf(template('a', 'local'), 'local')
    expect(draftProblem(draft)).toBeUndefined()
    expect(draftProblem({ ...draft, name: '  ' })).toBe('name')
    expect(draftProblem({ ...draft, prompt: '\n' })).toBe('prompt')
  })

  it('nimmt mit dem Einstieg auch die Standard-Markierung weg', () => {
    const draft = makeDefault(draftOf(template('a', 'local'), 'local'), 'new-bug')
    expect(draft.entries).toEqual(['ticket', 'new-bug'])
    expect(draft.defaults).toEqual(['new-bug'])
    const off = toggleEntry(draft, 'new-bug', false)
    expect(off.entries).toEqual(['ticket'])
    expect(off.defaults).toEqual([])
    expect(toggleEntry(off, 'bug-ticket', true).entries).toEqual(['ticket', 'bug-ticket'])
  })
})

describe('entryState', () => {
  const a = template('a', 'repo', { defaults: ['ticket'] })
  const b = template('b', 'repo')

  it('zeigt je Einstieg: Standard, Standard einer anderen, nicht angeboten', () => {
    const all = lists([a, b])
    expect(entryState(draftOf(a, 'repo'), 'ticket', all, a, [])).toEqual({ kind: 'default' })
    expect(entryState(draftOf(b, 'repo'), 'ticket', all, b, [])).toEqual({ kind: 'other', by: a })
    expect(entryState(draftOf(b, 'repo'), 'new-bug', all, b, [])).toEqual({ kind: 'off' })
  })

  it('folgt dem Entwurf: „Zum Standard machen“ wirkt in der Vorschau sofort', () => {
    const draft = makeDefault(draftOf(b, 'repo'), 'ticket')
    // a trägt die Markierung noch; das Speichern nimmt sie weg, die Vorschau zeigt schon das Ergebnis.
    expect(entryState(draft, 'ticket', lists([a, b]), b, [])).toEqual({ kind: 'default' })
  })

  it('nennt die Vorlage Standard ohne Markierung, wenn keine andere markiert ist', () => {
    expect(entryState(draftOf(b, 'repo'), 'ticket', lists([b]), b, [])).toEqual({ kind: 'implicit' })
  })

  it('bei „Session ohne Feature“ gibt es keinen Standard ohne Markierung (session-templates/07)', () => {
    const offered = toggleEntry(draftOf(b, 'repo'), 'session', true)
    expect(entryState(offered, 'session', lists([b]), b, [])).toEqual({ kind: 'other', by: undefined })
    expect(entryState(makeDefault(offered, 'session'), 'session', lists([b]), b, [])).toEqual({ kind: 'default' })
  })

  it('sagt, wenn eine lokale Vorlage den Standard hält', () => {
    const local = template('z', 'local', { defaults: ['ticket'] })
    const draft = makeDefault(draftOf(b, 'repo'), 'ticket')
    expect(entryState(draft, 'ticket', lists([b], [local]), b, [])).toEqual({ kind: 'overruled', by: local })
  })
})

describe('savePlan', () => {
  it('schreibt eine bearbeitete Vorlage über ihren gelesenen Stand', () => {
    const a = template('a', 'repo')
    const draft = { ...draftOf(a, 'repo'), prompt: 'neu' }
    expect(savePlan(draft, a, lists([a]))).toEqual([
      { kind: 'write', origin: 'repo', id: 'a', content: contentOf(draft), hash: 'hash-repo-a' }
    ])
  })

  it('legt eine neue oder eingebaute Vorlage nur an', () => {
    const draft = { ...draftOf(template('neu', 'local'), 'local') }
    expect(savePlan(draft, undefined, lists([]))[0]).toMatchObject({ kind: 'write', hash: null })
    const builtin = template('grilling', 'builtin')
    expect(savePlan(draftOf(builtin, 'repo'), builtin, lists([]))).toEqual([
      { kind: 'write', origin: 'repo', id: 'grilling', content: contentOf(builtin), hash: null }
    ])
  })

  it('verschiebt zwischen Repo und Lokal: neu anlegen, dann die alte Datei in ihrem Stand löschen', () => {
    const a = template('a', 'repo')
    const draft = { ...draftOf(a, 'repo'), origin: 'local' as const }
    expect(savePlan(draft, a, lists([a]))).toEqual([
      { kind: 'write', origin: 'local', id: 'a', content: contentOf(draft), hash: null },
      { kind: 'delete', origin: 'repo', id: 'a', hash: 'hash-repo-a' }
    ])
  })

  it('„Zum Standard machen“ nimmt die Markierung bei den anderen Vorlagen desselben Orts weg', () => {
    const a = template('a', 'repo', { entries: ['ticket', 'new-bug'], defaults: ['ticket', 'new-bug'] })
    const b = template('b', 'repo')
    const local = template('l', 'local', { defaults: ['ticket'] })
    const draft = makeDefault(draftOf(b, 'repo'), 'ticket')
    const steps = savePlan(draft, b, lists([a, b], [local]))
    expect(steps).toEqual([
      { kind: 'write', origin: 'repo', id: 'b', content: contentOf(draft), hash: 'hash-repo-b' },
      // Nur der neu markierte Einstieg; new-bug bleibt bei a. Die lokale bleibt unberührt.
      {
        kind: 'write',
        origin: 'repo',
        id: 'a',
        content: contentOf({ ...a, defaults: ['new-bug'] }),
        hash: 'hash-repo-a'
      }
    ])
  })

  it('lässt andere Vorlagen in Ruhe, wenn der Standard schon vorher markiert war', () => {
    const a = template('a', 'repo', { defaults: ['ticket'] })
    const b = template('b', 'repo', { defaults: ['ticket'] })
    expect(savePlan({ ...draftOf(b, 'repo'), prompt: 'x' }, b, lists([a, b]))).toHaveLength(1)
  })

  it('beim Verschieben gelten die Standards am neuen Ort als neu markiert', () => {
    const a = template('a', 'repo', { defaults: ['ticket'] })
    const other = template('o', 'local', { defaults: ['ticket'] })
    const steps = savePlan({ ...draftOf(a, 'repo'), origin: 'local' }, a, lists([a], [other]))
    // Die alte Datei geht gleich nach dem Schreiben, vor den anderen Vorlagen.
    expect(steps.map(({ kind, origin, id }) => `${kind} ${origin} ${id}`)).toEqual([
      'write local a',
      'delete repo a',
      'write local o'
    ])
  })
})

describe('templateList', () => {
  it('zeigt verdeckte Repo-Vorlagen, markiert Standards und eingebaute nur, wo sie noch gelten', () => {
    const repo = template('a', 'repo', { name: 'Alpha', defaults: ['ticket'] })
    const local = template('a', 'local', { name: 'Alpha', entries: ['ticket'], defaults: ['ticket'] })
    const builtinBug = template('bug-diagnose', 'builtin', {
      name: 'Bug-Diagnose',
      entries: ['bug-ticket'],
      defaults: ['bug-ticket']
    })
    const builtinTicket = template('ticket-bearbeiten', 'builtin', {
      name: 'Ticket bearbeiten',
      entries: ['ticket'],
      defaults: ['ticket']
    })
    const items = templateList(lists([repo], [local]), [builtinBug, builtinTicket])
    expect(items.map(({ template: { origin, id } }) => `${origin}:${id}`)).toEqual([
      'repo:a',
      'local:a',
      'builtin:bug-diagnose'
    ])
    expect(items[0]).toMatchObject({ shadowed: true, defaultFor: [] })
    expect(items[1]).toMatchObject({ shadowed: false, defaultFor: ['ticket'] })
    expect(items[2]).toMatchObject({ defaultFor: ['bug-ticket'] })
  })

  it('zeigt ohne Dateien den ganzen eingebauten Satz', () => {
    const builtin = [
      template('x', 'builtin', { name: 'X' }),
      template('y', 'builtin', { name: 'Y', entries: ['new-bug'] })
    ]
    expect(templateList(lists([]), builtin)).toHaveLength(2)
  })
})

describe('runSteps', () => {
  const content = contentOf(template('a', 'repo'))
  const main: TemplateStep = { kind: 'write', origin: 'local', id: 'a', content, hash: null }
  const remove: TemplateStep = { kind: 'delete', origin: 'repo', id: 'a', hash: 'h' }
  const other: TemplateStep = { kind: 'write', origin: 'local', id: 'o', content, hash: 'ho' }

  /** Nachgebaut: Ergebnisse je `<Art> <ID>`, alles andere gelingt; merkt sich die Folge. */
  function io(
    results: Record<string, Awaited<ReturnType<TemplateIo['write']>> | Awaited<ReturnType<TemplateIo['remove']>>> = {}
  ) {
    const calls: string[] = []
    const fake: TemplateIo = {
      write: async (origin, id) => {
        calls.push(`write ${id}`)
        const result = results[`write ${id}`]
        return (
          (result as Awaited<ReturnType<TemplateIo['write']>> | undefined) ?? {
            kind: 'saved',
            template: template(id, origin, { hash: 'neu' })
          }
        )
      },
      remove: async (_origin, id) => {
        calls.push(`delete ${id}`)
        return (results[`delete ${id}`] as Awaited<ReturnType<TemplateIo['remove']>> | undefined) ?? { kind: 'deleted' }
      }
    }
    return { fake, calls }
  }

  it('hält an, wenn die Vorlage selbst einen anderen Stand trifft: Konflikt, nichts weiter geschieht', async () => {
    const { fake, calls } = io({ 'write a': { kind: 'changed' } })
    expect(await runSteps([main, remove, other], fake)).toEqual({ kind: 'conflict' })
    expect(calls).toEqual(['write a'])
  })

  it('hält an, wenn es die Vorlage am Ziel schon gibt', async () => {
    const { fake, calls } = io({ 'write a': { kind: 'exists' } })
    expect(await runSteps([main, remove], fake)).toMatchObject({
      kind: 'refused',
      failure: { result: { kind: 'exists' } }
    })
    expect(calls).toEqual(['write a'])
  })

  it('zählt die Vorlage als gespeichert, auch wenn ein späterer Schritt scheitert, und macht weiter', async () => {
    const { fake, calls } = io({ 'write o': { kind: 'changed' } })
    const outcome = await runSteps([main, remove, other], fake)
    expect(outcome).toMatchObject({
      kind: 'saved',
      template: { id: 'a', hash: 'neu' },
      failures: [{ step: other, result: { kind: 'changed' } }]
    })
    // Das Verschieben ist vollständig: Die alte Datei ist gelöscht, keine Kopie bleibt.
    expect(calls).toEqual(['write a', 'delete a', 'write o'])
  })

  it('meldet eine alte Datei, die sich geändert hat, und lässt sie stehen', async () => {
    const { fake } = io({ 'delete a': { kind: 'changed' } })
    expect(await runSteps([main, remove, other], fake)).toMatchObject({ kind: 'saved', failures: [{ step: remove }] })
  })

  it('nimmt eine schon verschwundene alte Datei hin', async () => {
    const { fake } = io({ 'delete a': { kind: 'missing' } })
    expect(await runSteps([main, remove], fake)).toMatchObject({ kind: 'saved', failures: [] })
  })
})

describe('rebase', () => {
  const read = template('a', 'repo', { hash: 'alt' })

  it('lässt den Entwurf bei gleichem Kennzeichen, auch wenn das Ereignis mehrfach kommt', () => {
    expect(rebase(read, { ...read }, true)).toBe('keep')
    expect(rebase(read, { ...read }, false)).toBe('keep')
  })

  it('lädt einen unveränderten Entwurf still neu oder öffnet eine andere, wenn die Datei weg ist', () => {
    expect(rebase(read, { ...read, hash: 'neu' }, false)).toBe('reload')
    expect(rebase(read, undefined, false)).toBe('gone')
  })

  it('überschreibt einen geänderten Entwurf nicht, sondern meldet den Konflikt', () => {
    expect(rebase(read, { ...read, hash: 'neu' }, true)).toBe('conflict')
    expect(rebase(read, undefined, true)).toBe('conflict')
  })
})

describe('entryStateText', () => {
  const words = {
    notOffered: 'nicht angeboten',
    implicit: 'Standard, weil keine andere',
    noDefault: 'kein Standard',
    overruled: (name: string) => `überstimmt von ${name}`,
    otherDefault: (name: string) => `Standard: ${name}`
  }

  it('sagt je Zustand den Text der Zeile, bei Standard keinen', () => {
    const other = template('o', 'local')
    expect(entryStateText({ kind: 'off' }, words)).toBe('nicht angeboten')
    expect(entryStateText({ kind: 'default' }, words)).toBeUndefined()
    expect(entryStateText({ kind: 'implicit' }, words)).toBe('Standard, weil keine andere')
    expect(entryStateText({ kind: 'overruled', by: other }, words)).toBe('überstimmt von o')
    expect(entryStateText({ kind: 'other', by: other }, words)).toBe('Standard: o')
    expect(entryStateText({ kind: 'other', by: undefined }, words)).toBe('kein Standard')
  })
})

describe('listsReaction', () => {
  const read = template('a', 'repo', { hash: 'alt' })
  const builtin = template('b', 'builtin')
  const items = (all: TemplateLists, extra: SessionTemplate[] = []) => templateList(all, extra)

  it('öffnet ohne offenen Entwurf die erste, außer eine neue ist offen', () => {
    expect(listsReaction(undefined, undefined, false, lists([read]), items(lists([read])))).toEqual({
      kind: 'openFirst'
    })
    expect(listsReaction(undefined, 'new', false, lists([read]), items(lists([read])))).toEqual({ kind: 'none' })
  })

  it('folgt der Datei: gleicher Stand, still neu laden, verschwunden oder Konflikt', () => {
    const same = lists([{ ...read }])
    expect(listsReaction(read, 'repo:a', false, same, items(same))).toEqual({ kind: 'source', template: same.repo[0] })
    const changed = lists([{ ...read, hash: 'neu' }])
    expect(listsReaction(read, 'repo:a', false, changed, items(changed))).toEqual({
      kind: 'open',
      template: changed.repo[0]
    })
    expect(listsReaction(read, 'repo:a', true, changed, items(changed))).toEqual({ kind: 'conflict' })
    expect(listsReaction(read, 'repo:a', false, lists([]), [])).toEqual({ kind: 'openFirst' })
    expect(listsReaction(read, 'repo:a', true, lists([]), [])).toEqual({ kind: 'conflict' })
  })

  it('öffnet nach „Vorlagen anlegen“ statt der Vorgabe die Datei gleicher ID, lokal vor Repo', () => {
    const repo = template('b', 'repo')
    const local = template('b', 'local')
    expect(listsReaction(builtin, 'builtin:b', false, lists([repo], [local]), [])).toEqual({
      kind: 'open',
      template: local
    })
    expect(listsReaction(builtin, 'builtin:b', false, lists([repo]), [])).toEqual({ kind: 'open', template: repo })
    expect(listsReaction(builtin, 'builtin:b', true, lists([repo]), [])).toEqual({ kind: 'none' })
  })

  it('lässt eine Vorgabe offen, solange sie in der Liste steht, sonst die erste', () => {
    const all = lists([])
    const offered = [{ template: builtin, shadowed: false, defaultFor: [] }]
    expect(listsReaction(builtin, 'builtin:b', false, all, offered)).toEqual({ kind: 'none' })
    expect(listsReaction(builtin, 'builtin:b', false, all, [])).toEqual({ kind: 'openFirst' })
  })
})

describe('seedQuestionEntries (session-templates/09)', () => {
  const builtin = [
    template('b-ticket', 'builtin', { entries: ['ticket', 'new-bug'] }),
    template('b-session', 'builtin', { entries: ['session'] })
  ]
  const draft = (entries: SessionTemplate['entries']) => ({
    ...draftOf(template('neu', 'local', { entries }), 'local')
  })

  it('nennt die angebotenen Einstiege, die sonst ihre Vorgaben verlören', () => {
    expect(seedQuestionEntries(draft(['ticket', 'session']), lists([]), builtin)).toEqual(['ticket', 'session'])
    // Ein Einstieg ohne Vorgaben verliert nichts.
    expect(seedQuestionEntries(draft(['ticket', 'new-feature']), lists([]), builtin)).toEqual(['ticket'])
  })

  it('fragt nicht, wenn es schon Datei-Vorlagen gibt, an welchem Ort auch immer', () => {
    expect(seedQuestionEntries(draft(['ticket']), lists([template('x', 'repo')]), builtin)).toEqual([])
    expect(seedQuestionEntries(draft(['ticket']), lists([], [template('x', 'local')]), builtin)).toEqual([])
  })

  it('fragt nicht, wenn die Vorlage nirgends angeboten wird oder nur dort, wo es keine Vorgaben gibt', () => {
    expect(seedQuestionEntries(draft([]), lists([]), builtin)).toEqual([])
    expect(seedQuestionEntries(draft(['new-feature']), lists([]), builtin)).toEqual([])
  })

  it('gilt auch für eine bearbeitete Vorgabe, die dadurch zur Datei wird', () => {
    const edited = { ...draftOf(builtin[0]!, 'repo'), prompt: 'anders' }
    expect(seedQuestionEntries(edited, lists([]), builtin)).toEqual(['ticket', 'new-bug'])
  })
})

describe('runSave (session-templates/09)', () => {
  const content = contentOf(template('a', 'local'))
  const steps: TemplateStep[] = [{ kind: 'write', origin: 'local', id: 'a', content, hash: null }]

  function setup(
    write: Awaited<ReturnType<TemplateIo['write']>> = {
      kind: 'saved',
      template: template('a', 'local', { hash: 'neu' })
    }
  ) {
    const calls: string[] = []
    const fake: TemplateIo = {
      write: async (_origin, id) => (calls.push(`write ${id}`), write),
      remove: async () => ({ kind: 'deleted' })
    }
    const seed = async () => (calls.push('seed'), 'angelegt')
    return { fake, calls, seed }
  }

  it('„Ja“: erst die Vorlage, dann die Vorgaben', async () => {
    const { fake, calls, seed } = setup()
    const result = await runSave(steps, fake, 'yes', seed)
    expect(calls).toEqual(['write a', 'seed'])
    expect(result).toMatchObject({ outcome: { kind: 'saved' }, seeded: { ran: true, result: 'angelegt' } })
  })

  it('„Nein“ und ohne Frage: nur die Vorlage', async () => {
    for (const choice of ['no', undefined] as const) {
      const { fake, calls, seed } = setup()
      const result = await runSave(steps, fake, choice, seed)
      expect(calls).toEqual(['write a'])
      expect(result.seeded).toEqual({ ran: false })
    }
  })

  it('legt bei „Ja“ nichts an, wenn die Vorlage nicht geschrieben ist', async () => {
    for (const write of [{ kind: 'changed' }, { kind: 'exists' }] as const) {
      const { fake, calls, seed } = setup(write)
      const result = await runSave(steps, fake, 'yes', seed)
      expect(calls).toEqual(['write a'])
      expect(result.seeded).toEqual({ ran: false })
    }
  })
})
