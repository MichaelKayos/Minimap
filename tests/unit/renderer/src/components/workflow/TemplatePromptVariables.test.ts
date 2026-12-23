/**
 * Die Variablen unter dem Prompt einer Vorlage (cli-aufrufe/38, Q35): bekannte als Verweis auf den Katalog, bekannte,
 * die hier nicht gelten, als Verweis mit „gilt hier nicht“, Bausteine mit „Baustein“, Unbekanntes mit „unbekannt“ in Rot.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { TemplateEntry } from '@src/shared/workflow/templates'
import TemplatePromptVariables from '@src/renderer/src/components/workflow/TemplatePromptVariables.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => mounted?.unmount())

function list(prompt: string, entries: TemplateEntry[] = ['ticket'], language: 'de' | 'en' = 'de') {
  const { wrapper } = mountWithApp(TemplatePromptVariables, { language, props: { prompt, entries } })
  mounted = wrapper
  return wrapper
}

const items = (wrapper: ReturnType<typeof list>) => wrapper.findAll('li').map((item) => item.text())

describe('Variablen unter dem Prompt (cli-aufrufe/38)', () => {
  it('bekannt, gilt hier nicht, Baustein, unbekannt: je Name einmal, in der Folge im Text', () => {
    const wrapper = list('{{datei}} {{tickets}} {{baustein:warten}} {{tiket-titel}} {{datei}}')
    expect(wrapper.get('.caption').text()).toBe('Variablen')
    expect(items(wrapper)).toEqual([
      '{{datei}}',
      '{{tickets}}gilt hier nicht',
      '{{baustein:warten}}Baustein',
      '{{tiket-titel}}unbekannt'
    ])
    expect(wrapper.get('.state.error').text()).toBe('unbekannt')
    expect(wrapper.findAll('.state.error')).toHaveLength(1)
  })

  it('ein Verweis meldet die Variable, auch wenn sie hier nicht gilt', async () => {
    const wrapper = list('{{branch}} {{tickets}}')
    const links = wrapper.findAll('button.link')
    expect(links).toHaveLength(2)
    await links[0]!.trigger('click')
    await links[1]!.trigger('click')
    expect(wrapper.emitted('reveal')).toEqual([['branch'], ['tickets']])
  })

  it('folgt den Einstiegen: `{{epic}}` gilt nur mit „Session im Epic“', () => {
    expect(items(list('{{epic}}', ['ticket']))).toEqual(['{{epic}}gilt hier nicht'])
    expect(items(list('{{epic}}', ['epic-session']))).toEqual(['{{epic}}'])
  })

  it('ohne Platzhalter keine Liste; englische Wörter', () => {
    expect(list('Nur Text').find('.prompt-variables').exists()).toBe(false)
    expect(items(list('{{foo}} {{tickets}}', ['ticket'], 'en'))).toEqual([
      '{{foo}}unknown',
      '{{tickets}}not valid here'
    ])
  })
})
