import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { loadManual } from '@src/renderer/src/manual/bundle'
import { useManualStore } from '@src/renderer/src/stores/manual'
import ManualHelp from '@src/renderer/src/components/manual/ManualHelp.vue'

it.each([
  ['sessions', 'Hilfe zum Sessionstatus', 'Session status help'],
  ['first', 'Hilfe zum Feature Backlog', 'Feature backlog help'],
  ['move', 'Hilfe zum Verschieben von Tickets', 'Help moving tickets']
] as const)('öffnet den mitgelieferten Artikel %s direkt mit einem benannten Knopf', async (article, de, en) => {
  const pages = await loadManual()
  expect(pages.some((page) => page.id === article)).toBe(true)
  for (const language of ['de', 'en'] as const) {
    const { wrapper, pinia } = mountWithApp(ManualHelp, { props: { article }, language })
    const manual = useManualStore(pinia)
    manual.select('review')
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe(language === 'de' ? de : en)
    expect(button.attributes('type')).toBe('button')
    await button.trigger('click')
    expect(manual.visible).toBe(true)
    expect(manual.current).toBe(article)
    wrapper.unmount()
  }
})
