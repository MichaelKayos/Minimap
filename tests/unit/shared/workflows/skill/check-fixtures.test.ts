import { describe, expect, it } from 'vitest'
import { checkSkill, workflowSkill, type SkillTarget, type WorkflowSkill } from '@src/shared/workflows/skill'
import { skillCases } from './fixture.testutil'

const languages = ['de', 'en'] as const
const targets: SkillTarget[] = ['claude', 'agents']

function build(definition: unknown, language: 'de' | 'en', target: SkillTarget): WorkflowSkill {
  const skill = workflowSkill({ definition, language, target, standards: ['AGENTS.md'] })
  if ('reason' in skill) throw new Error(skill.reason)
  return skill
}

const cases = skillCases.flatMap(([name, definition]) =>
  languages.flatMap((language) => targets.map((target) => [name, language, target, definition] as const))
)

describe('Eigenschaft: was 29 erzeugt, besteht die Prüfung', () => {
  it.each(cases)('%s (%s, %s) hat keinen Formfehler', (_, language, target, definition) => {
    const skill = build(definition, language, target)
    const check = checkSkill({ files: skill.files, target, folder: skill.name, notes: skill.notes })
    expect(check.errors).toEqual([])
    expect(check.writable).toBe(true)
  })

  it('Links im Namen und in der Beschreibung des Workflows sperren nicht', () => {
    const [, definition] = skillCases[0] ?? ['', {}]
    const record = definition as { name: string; settings?: Record<string, unknown> }
    const link = '[x](docs/a/b/c.md)'
    const changed = { ...record, name: 'Name ' + link, settings: { ...record.settings, description: 'Prüft ' + link } }
    for (const target of targets) {
      const skill = build(changed, 'de', target)
      expect(skill.files[0]?.text).toContain('docs/a/b/c.md')
      expect(checkSkill({ files: skill.files, target, folder: skill.name }).errors).toEqual([])
    }
  })

  it('mindestens ein Skill im Ziel claude trägt disable-model-invocation', () => {
    const marked = skillCases.filter(([, definition]) =>
      build(definition, 'de', 'claude').files[0]?.text.includes('\ndisable-model-invocation: true\n')
    )
    expect(marked.length).toBeGreaterThan(0)
  })

  it('jede Schleife ergibt den Hinweis „Grenze setzen“ (S21)', () => {
    for (const [, definition] of skillCases) {
      const skill = build(definition, 'de', 'agents')
      const loops = skill.notes.filter((note) => note.kind === 'loop').length
      const check = checkSkill({ files: skill.files, target: 'agents', folder: skill.name, notes: skill.notes })
      expect(check.hints.filter((hint) => hint.reason === 'loop-without-limit')).toHaveLength(loops)
    }
  })
})
