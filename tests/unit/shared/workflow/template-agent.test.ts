import { it, expect } from 'vitest'
import { parseTemplate, serializeTemplate } from '@src/shared/workflow/templates'
import { targets } from '@src/shared/provider-settings'
import { acceptsTemplate, type TemplateAgent } from '@src/shared/workflow/template-agent'

const source = (input: string) =>
  parseTemplate('review', 'repo', '---\nname: Prüfung\nentries: [session]\n' + input + '\n---\nBitte prüfen.')
it('liest alte Vorlagen unverändert und lehnt zusätzliche Startbefehle ab', () => {
  expect(source('')).not.toHaveProperty('agent')
  expect(source('agent: {"mode":"portable","requires":["read-only"],"command":"x"}')).toBeUndefined()
  expect(
    source('agent: {"mode":"configured","target":{"instanceId":"x","kind":"terminal"},"options":{"file":"x"}}')
  ).toBeUndefined()
})
it('nennt den Anbieter, nie ein Konto (mehrere-konten/08)', () => {
  const target = { instanceId: 'claude:4b0c7f0e-6f0e-4b52-9a43-0d8c6b1f7a11', kind: 'native' }
  expect(source('agent: ' + JSON.stringify({ mode: 'bound', target }))).toBeUndefined()
  expect(
    source('agent: ' + JSON.stringify({ mode: 'bound', target: targets.claudeChat, account: 'claude' }))
  ).toBeUndefined()
})
it('liest und schreibt portable, gebundene und konfigurierte Vorlagen verlustfrei', () => {
  for (const agent of [
    { mode: 'portable', requires: ['read-only'] },
    { mode: 'bound', target: targets.chat },
    { mode: 'configured', target: targets.chat, model: 'm', effort: 'low', profile: 'read-only' }
  ] satisfies TemplateAgent[]) {
    const template = source('agent: ' + JSON.stringify(agent))
    expect(template?.agent).toEqual(agent)
    expect(parseTemplate('review', 'local', serializeTemplate(template!))?.agent).toEqual(agent)
  }
})
it('lässt keine unbestätigten Leserechte oder andere Vorgaben beim Zielwechsel durch', () => {
  const portable: TemplateAgent = { mode: 'portable', requires: ['read-only'] }
  expect(acceptsTemplate(portable, targets.background)).toBe(false)
  expect(acceptsTemplate(portable, targets.chat)).toBe(true)
  expect(acceptsTemplate({ mode: 'bound', target: targets.chat }, targets.direct)).toBe(false)
  expect(
    acceptsTemplate(
      { mode: 'configured', target: targets.chat, model: 'm', effort: 'low', profile: 'read-only' },
      targets.direct
    )
  ).toBe(false)
})
