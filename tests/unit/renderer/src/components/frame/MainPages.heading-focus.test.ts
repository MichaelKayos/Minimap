/**
 * Der Fokus auf der Überschrift einer Seite, deren Code erst beim Öffnen lädt (kosten/06): `MainPages` ist sein
 * einziger Besitzer. Die Seite meldet ihre Überschrift (`usePageHeading`), wenn sie da ist; `MainPages` setzt den
 * Fokus nur, wenn die Seite sichtbar ist und ihn nicht schon hat.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import MainPages from '@src/renderer/src/components/frame/MainPages.vue'
import { usePageHeading } from '@src/renderer/src/composables/use-page-heading'
import { useViewStore } from '@src/renderer/src/stores/view'
import { mountWithApp } from '@tests/unit/mount'

const gate = { release: (): void => undefined }

/** Die Kostenseite lädt erst, wenn der Test das Tor öffnet; ihre Überschrift meldet sie wie `CostsHead`. */
vi.mock('@src/renderer/src/components/costs/CostsPage.vue', async () => {
  await new Promise<void>((resolve) => (gate.release = resolve))
  return {
    __esModule: true,
    default: defineComponent({
      name: 'CostsPage',
      setup() {
        const heading = ref<HTMLElement | null>(null)
        usePageHeading(heading)
        return () => h('section', { class: 'costs-stub' }, [h('h1', { ref: heading, tabindex: -1 }, 'Kosten')])
      }
    })
  }
})

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function openCosts(hidden: boolean) {
  const { wrapper } = mountWithApp(MainPages, { props: { environmentPath: '/projekt', hidden }, attach: true })
  mounted.push(wrapper)
  await useViewStore().navigate({ type: 'costs' })
  await flushPromises()
  // Erst jetzt ist der Code der Seite da: Die Suche nach der Überschrift beim Wechsel fand noch keine.
  gate.release()
  await vi.waitFor(() => {
    if (!wrapper.find('.costs-stub h1').exists()) throw new Error('noch nicht da')
  })
  await flushPromises()
  return wrapper.get('.costs-stub h1').element
}

describe('MainPages: Fokus auf der Überschrift einer nachgeladenen Seite (kosten/06)', () => {
  it('setzt ihn, sobald die Seite ihre Überschrift meldet', async () => {
    const heading = await openCosts(false)
    expect(document.activeElement).toBe(heading)
  })

  it('setzt ihn nicht, solange die Seite unter einem Vollbild verborgen ist', async () => {
    const heading = await openCosts(true)
    expect(document.activeElement).not.toBe(heading)
  })
})
