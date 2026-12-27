import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS, type SchemaSteps } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { legacyStore } from './legacy-store'
import { SECTION_KINDS, TEMPLATES, type TemplateId, type TemplateSection } from '@src/shared/work-contexts/templates'

/** Erlaubt, die Vorlagen nach dem Anlegen zu ändern: bestehende Stände dürfen das nicht merken. */
const override = vi.hoisted(() => ({ sections: undefined as undefined | (() => TemplateSection[]) }))
vi.mock('@src/shared/work-contexts/templates', async (original) => {
  const real = await original<typeof import('@src/shared/work-contexts/templates')>()
  return {
    ...real,
    templateSections: (template: TemplateId) => override.sections?.() ?? real.templateSections(template)
  }
})

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const goal = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'goal', text: 'Git-Leiste' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }

function storeAt(path: string, steps: SchemaSteps = SCHEMA_STEPS): WorkContextStore {
  const execute = workContextDatabase(path, steps)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}

async function seeded(store: WorkContextStore, template?: TemplateId, entries = [goal]) {
  const bound = await store.bind(facts)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const made = await store.create(bound.value.projectId, {
    operationId: crypto.randomUUID(),
    title: 'Stand',
    entries,
    provenance: { origin: 'user' },
    ...(template && { template })
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  return { projectId: bound.value.projectId, id: made.value.id }
}

const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Struktur und Vorlagen im Bestand (Ticket 54)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-structure-'))
    path = join(directory, 'db.sqlite')
    override.sections = undefined
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it.each(TEMPLATES)('legt die Vorlage %s mit allen elf Abschnittsarten und ihren Rechten an', async (template) => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, template)
    const sections = valueOf(await store.structure(projectId, id))
    expect(sections.map((item) => item.kind).sort()).toEqual([...SECTION_KINDS].sort())
    expect(sections[0]).toEqual({ section: 'goal', kind: 'goal', hidden: false, base: true })
    expect(sections.filter((item) => item.hidden).length).toBe(template === 'free' ? 10 : 0)
    const rights = valueOf(await store.access(projectId, id))
    expect(rights.grants).toEqual([])
    expect(rights.sections.find((item) => item.section === 'tests')).toEqual({
      section: 'tests',
      role: 'edit',
      confirm: false,
      export: false
    })
    expect(rights.sections.find((item) => item.section === 'requirements')).toEqual({
      section: 'requirements',
      role: 'suggest',
      confirm: true,
      export: true
    })
    await store.close()
  })

  it('ordnet die Abschnitte je Vorlage verschieden an', async () => {
    const store = storeAt(path)
    const feature = await seeded(store, 'feature')
    const bugfix = await seeded(store, 'bugfix')
    const order = async ({ projectId, id }: { projectId: string; id: string }) =>
      valueOf(await store.structure(projectId, id)).map((item) => item.section)
    expect((await order(feature)).slice(0, 2)).toEqual(['goal', 'open-tasks'])
    expect((await order(bugfix)).slice(0, 3)).toEqual(['goal', 'blockers', 'tests'])
    await store.close()
  })

  it('erhält Identität, Inhalt und Rechte über Umbenennen, Verschieben, Aus- und Einblenden und Neustart', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'feature')
    const rights = valueOf(await store.access(projectId, id))
    await store.setSection(projectId, id, { section: 'goal', name: 'Worum es geht', hidden: false, base: true })
    await store.moveSection(projectId, id, 'goal', 3)
    await store.setSection(projectId, id, { section: 'goal', name: 'Worum es geht', hidden: true, base: true })
    await store.close()

    const restarted = storeAt(path)
    const hidden = valueOf(await restarted.structure(projectId, id))
    expect(hidden[3]).toEqual({ section: 'goal', kind: 'goal', name: 'Worum es geht', hidden: true, base: true })
    expect(hidden).toHaveLength(11)
    await restarted.setSection(projectId, id, { section: 'goal', name: 'Worum es geht', hidden: false, base: true })
    await restarted.close()

    const again = storeAt(path)
    expect(valueOf(await again.structure(projectId, id))[3]).toMatchObject({ section: 'goal', hidden: false })
    expect(valueOf(await again.read(projectId, id)).entries).toEqual([goal])
    expect(valueOf(await again.access(projectId, id))).toEqual(rights)
    expect(valueOf(await again.history(projectId, id))).toHaveLength(1)
    await again.close()
  })

  it('Ausblenden ändert keine Rechte: ein freigegebener Agent liest den ausgeblendeten Abschnitt weiter', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'feature')
    await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    await store.setSection(projectId, id, { section: 'goal', hidden: true, base: true })
    const read = valueOf(await store.read(projectId, id, { recipient: agent, at: 9000 }))
    expect(read.entries).toEqual([goal])
    await store.close()
  })

  it('legt eigene Abschnitte privat, ohne Grundkontext, Export und Automatik an', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'research')
    const sections = valueOf(await store.addSection(projectId, id, 'Persönliche Notizen'))
    const own = sections.at(-1)
    expect(own).toEqual({
      section: expect.stringMatching(/^own-[0-9a-f]{32}$/),
      kind: 'custom',
      name: 'Persönliche Notizen',
      hidden: false,
      base: false
    })
    const right = valueOf(await store.access(projectId, id)).sections.find((item) => item.section === own?.section)
    expect(right).toEqual({ section: own?.section, role: 'private', confirm: true, export: false })
    await store.close()
  })

  it('Grundkontext ist getrennt von Zugriff und Export: Ändern lässt die Rechte stehen', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'feature')
    const before = valueOf(await store.access(projectId, id))
    await store.setSection(projectId, id, { section: 'decisions', hidden: false, base: false })
    expect(valueOf(await store.access(projectId, id))).toEqual(before)
    expect(valueOf(await store.structure(projectId, id)).find((item) => item.section === 'decisions')?.base).toBe(false)
    await store.close()
  })

  it('übernimmt einen Abschnitt aus der Zeit vor Ticket 54 erst beim Ändern, mit seinen Rechten', async () => {
    const store = storeAt(path)
    const notes = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a02', section: 'notes', text: 'Alt' }
    const { projectId, id } = await seeded(store, undefined, [notes])
    expect(valueOf(await store.structure(projectId, id))).toEqual([])
    await store.setSectionRight(projectId, id, { section: 'notes', role: 'read', confirm: true, export: true })
    const renamed = valueOf(
      await store.setSection(projectId, id, { section: 'notes', name: 'Notizen', hidden: false, base: false })
    )
    expect(renamed).toEqual([{ section: 'notes', kind: 'custom', name: 'Notizen', hidden: false, base: false }])
    expect(valueOf(await store.access(projectId, id)).sections).toEqual([
      { section: 'notes', role: 'read', confirm: true, export: true }
    ])
    await store.close()
  })

  it('lässt bestehende Stände unverändert, wenn sich eine Vorlage später ändert', async () => {
    const store = storeAt(path)
    const old = await seeded(store, 'feature')
    const before = {
      sections: valueOf(await store.structure(old.projectId, old.id)),
      rights: valueOf(await store.access(old.projectId, old.id))
    }
    await store.close()
    override.sections = () => [
      {
        section: 'tests',
        hidden: true,
        base: false,
        right: { section: 'tests', role: 'private', confirm: true, export: false }
      }
    ]
    const restarted = storeAt(path)
    expect(valueOf(await restarted.structure(old.projectId, old.id))).toEqual(before.sections)
    expect(valueOf(await restarted.access(old.projectId, old.id))).toEqual(before.rights)
    const fresh = await seeded(restarted, 'feature')
    expect(valueOf(await restarted.structure(fresh.projectId, fresh.id))).toEqual([
      { section: 'tests', kind: 'tests', hidden: true, base: false }
    ])
    await restarted.close()
  })

  it('hebt einen Bestand der Fassung 3 an: Inhalte und Rechte bleiben, ohne Struktur', async () => {
    const right = { section: 'goal', role: 'edit' as const, confirm: true, export: false }
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 3), facts, [goal], right)
    const store = storeAt(path)
    expect(valueOf(await store.structure(projectId, id))).toEqual([])
    expect(valueOf(await store.read(projectId, id)).entries).toEqual([goal])
    expect(valueOf(await store.access(projectId, id)).sections).toEqual([right])
    await store.close()
    const check = new DatabaseSync(path)
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
  })

  it('lehnt Struktur anderer Projekte und ungültige Eingaben ab', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'feature')
    const other = crypto.randomUUID()
    expect(await store.structure(other, id)).toEqual({ reason: 'not-found' })
    expect(await store.moveSection(other, id, 'goal', 0)).toEqual({ reason: 'not-found' })
    expect(await store.addSection(projectId, id, '   ')).toEqual({ reason: 'invalid' })
    expect(await store.setSection(projectId, id, { section: 'Groß', hidden: false, base: false })).toEqual({
      reason: 'invalid'
    })
    await store.close()
  })
})
