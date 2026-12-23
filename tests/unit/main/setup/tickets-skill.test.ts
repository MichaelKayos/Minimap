/**
 * Der Standard-Skill `minimap-tickets` in der Einrichtung (setup-onboarding/07) mit dem Fake der
 * Umgebungsdateien: ohne Haken nichts, mit Haken beide Ordner mit Marker (danach *aktuell*), ein
 * fremder Ordner gleichen Namens bleibt Byte für Byte.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { readSkillMarker } from '@src/shared/workflows/skill'
import { TICKETS_SKILL_ID, ticketsSkill } from '@src/shared/setup/tickets-skill'
import { createWorkflowSkills, standardSkillFolders } from '@src/main/workflows'
import { ticketsSkillItems, writeTicketsSkill } from '@src/main/setup/tickets-skill'
import { memoryFiles } from '@tests/fakes/memory-files'
import { createSerially } from '@src/shared/util/serially'

const ROOT = absolutePath('/projekt')
const PLAN = { root: '.scratch', agentFile: 'AGENTS.md' } as const
const CLAUDE = '.claude/skills/minimap-tickets'
const AGENTS = '.agents/skills/minimap-tickets'
const FOREIGN = '---\nname: minimap-tickets\ndescription: "Von Hand."\n---\n\nEigener Text\r\n'

function setup(entries: Record<string, string> = {}) {
  const files = memoryFiles({ 'AGENTS.md': '# Agenten\n', ...entries })
  const choice = (ticketsSkill: boolean) => ({
    ticketsSkill,
    standardSkills: standardSkillFolders(files),
    language: 'de' as const
  })
  const text = (path: string) => {
    const bytes = files.contents().get(path)
    return bytes && new TextDecoder().decode(bytes)
  }
  const paths = () => [...files.contents().keys()].sort()
  return { files, choice, text, paths }
}

describe('Standard-Skill in der Einrichtung (setup-onboarding/07)', () => {
  it('ohne Haken plant und schreibt sie nichts unter .claude/ und .agents/', async () => {
    const { choice, paths } = setup()
    const before = paths()
    expect(await ticketsSkillItems(ROOT, choice(false), PLAN)).toEqual([])
    expect(await writeTicketsSkill(ROOT, choice(false), PLAN)).toEqual({ created: [] })
    expect(paths()).toEqual(before)
  })

  it('mit Haken zeigt der Plan beide neuen Ordner und schreibt sie mit Marker; danach sind sie aktuell', async () => {
    const { choice, text, files } = setup()
    expect(await ticketsSkillItems(ROOT, choice(true), PLAN)).toEqual([
      { path: CLAUDE, kind: 'skill', action: 'create' },
      { path: AGENTS, kind: 'skill', action: 'create' }
    ])
    expect(await writeTicketsSkill(ROOT, choice(true), PLAN)).toEqual({ created: [CLAUDE, AGENTS] })
    for (const folder of [CLAUDE, AGENTS])
      expect(readSkillMarker(text(`${folder}/SKILL.md`) ?? '')).toEqual({ workflow: TICKETS_SKILL_ID, version: '1' })
    expect(text(`${CLAUDE}/SKILL.md`)).toBe(text(`${AGENTS}/SKILL.md`))
    const states = await standardSkillFolders(files).plan(ROOT, {
      id: TICKETS_SKILL_ID,
      version: '1',
      name: 'minimap-tickets',
      // Neu erzeugt, nicht von der Platte: aktuell heißt gleiche Bytes wie das, was Minimap schreiben würde.
      files: ticketsSkill('de', { project: 'projekt', tickets: '.scratch', agentFile: 'AGENTS.md' })
    })
    expect(states.map(({ status }) => status)).toEqual([{ state: 'current' }, { state: 'current' }])
    // Ein zweiter Lauf findet sie aktuell, lässt sie (`skip`) und schreibt nichts.
    expect(await ticketsSkillItems(ROOT, choice(true), PLAN)).toEqual([
      { path: CLAUDE, kind: 'skill', action: 'skip' },
      { path: AGENTS, kind: 'skill', action: 'skip' }
    ])
    expect(await writeTicketsSkill(ROOT, choice(true), PLAN)).toEqual({ created: [] })
  })

  it('lässt einen fremden Ordner gleichen Namens Byte für Byte und schreibt das andere Ziel', async () => {
    const { choice, text } = setup({ [`${CLAUDE}/SKILL.md`]: FOREIGN, [`${CLAUDE}/notes.md`]: 'Notiz\n' })
    expect(await ticketsSkillItems(ROOT, choice(true), PLAN)).toEqual([
      { path: CLAUDE, kind: 'skill', action: 'skip' },
      { path: AGENTS, kind: 'skill', action: 'create' }
    ])
    expect(await writeTicketsSkill(ROOT, choice(true), PLAN)).toEqual({ created: [AGENTS] })
    expect(text(`${CLAUDE}/SKILL.md`)).toBe(FOREIGN)
    expect(text(`${CLAUDE}/notes.md`)).toBe('Notiz\n')
  })

  it('entfernt sich wie ein Workflow-Skill (workflows/31): nur die Ordner mit seinem Marker', async () => {
    const { files, choice, text } = setup({ '.claude/skills/eigener/SKILL.md': FOREIGN })
    await writeTicketsSkill(ROOT, choice(true), PLAN)
    const skills = createWorkflowSkills({ files, published: () => Promise.resolve(undefined) }, ROOT)
    const status = await skills.status({ id: TICKETS_SKILL_ID, version: '1', language: 'de' })
    const removable = 'removable' in status ? status.removable : []
    expect(removable.map(({ target, folder }) => [target, folder])).toEqual([
      ['claude', 'minimap-tickets'],
      ['agents', 'minimap-tickets']
    ])
    const targets = removable.map(({ target, folder, removeToken }) => ({ target, folder, token: removeToken }))
    expect(await skills.remove({ id: TICKETS_SKILL_ID, targets, replace: false })).toEqual({
      results: [
        { target: 'claude', ok: true },
        { target: 'agents', ok: true }
      ]
    })
    expect(text(`${CLAUDE}/SKILL.md`)).toBeUndefined()
    expect(text(`${AGENTS}/SKILL.md`)).toBeUndefined()
    expect(text('.claude/skills/eigener/SKILL.md')).toBe(FOREIGN)
  })

  it('meldet einen Fehler beim Schreiben mit dem Ordner; das Ziel bleibt, wie es war', async () => {
    const { files, choice, paths } = setup()
    const before = paths()
    const failing = new Proxy(files, {
      get: (target, property, receiver) =>
        property === 'createExclusive'
          ? () => Promise.resolve({ reason: 'denied' })
          : (Reflect.get(target, property, receiver) as unknown)
    })
    const result = await writeTicketsSkill(
      ROOT,
      { ...choice(true), standardSkills: standardSkillFolders(failing) },
      PLAN
    )
    expect(result).toEqual({
      created: [],
      failed: { path: CLAUDE, reason: 'error', skill: 'write-failed' }
    })
    expect(paths()).toEqual(before)
  })
})

describe('Eine Warteschlange mit den Skills der Bibliothek', () => {
  it('schreibt erst, wenn ein vorher begonnenes Schreiben im selben Projekt fertig ist', async () => {
    const { files, paths } = setup()
    const serially = createSerially()
    let release = () => {}
    const blocker = serially(ROOT, () => new Promise<void>((resolve) => (release = resolve)))
    const skill = {
      id: TICKETS_SKILL_ID,
      version: '1',
      name: 'minimap-tickets',
      files: ticketsSkill('de', { project: 'projekt', tickets: '.scratch', agentFile: 'AGENTS.md' })
    }
    const writing = standardSkillFolders(files, serially).write(ROOT, skill)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(paths().filter((path) => path.includes('minimap-tickets'))).toEqual([])
    release()
    await blocker
    expect((await writing).map((entry) => entry.outcome)).toEqual(['written', 'written'])
  })
})
