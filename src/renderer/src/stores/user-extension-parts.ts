/**
 * Die Hüllen der Beiträge einer Nutzer-Erweiterung zu den Behältern des Rahmens (erweiterungen/29): die Liste eines
 * Ribbon-Bereichs in der Seitenleiste und der eigene Abschnitt in den Einstellungen. Eine Hülle steht da, bevor Code
 * der Erweiterung läuft (Q17); ihr Bündel lädt erst, wenn sie gebraucht wird: die Liste beim ersten Öffnen ihres
 * Bereichs, der Abschnitt beim Aufklappen (er hängt sich erst dann ein). Dann zeigt sie die Komponente des Bündels mit
 * dem Kontextobjekt als Prop `context`, wie eine Seite (`ExtensionPage.vue`); lädt sie nicht, sagt ein Wort, warum.
 *
 * Kein Store, aber in seiner Schicht: Der Store `user-extensions` baut die Hüllen in den Teil (`userSlotOf`), und ein
 * Store importiert keine Komponente. Darum sind die Hüllen Render-Funktionen ohne `.vue`-Datei.
 */
import { defineComponent, h, markRaw, shallowRef, watch, type Component } from 'vue'
import type { Refused } from '../../../shared/file-problem'
import { stateWord } from '../extensions/extension-view'

/** Ein geladener Teil: die Komponente mit dem Kontextobjekt, oder warum nicht. */
type Loaded = { readonly impl: unknown; readonly context: object } | Refused<string>

interface HullOptions {
  /** Lädt den Teil (über `withStarted`, ein Fehlschlag markiert die Erweiterung). */
  readonly load: () => Promise<Loaded>
  /** Ob die Hülle laden soll: die Liste erst, wenn ihr Bereich gewählt ist; ohne Angabe sofort. */
  readonly wanted?: () => boolean
  /** Die Klasse des Worts bei einem Fehlschlag. */
  readonly kind: 'list' | 'section'
}

/** Eine Hülle: lädt einmal, wenn sie gebraucht wird, und reicht `focusList()` an die Komponente weiter. */
function hull({ load, wanted = () => true, kind }: HullOptions): Component {
  return markRaw(
    defineComponent({
      name: kind === 'list' ? 'ExtensionSidebarList' : 'ExtensionSettingsSection',
      setup(_, { expose }) {
        const shown = shallowRef<{ component: Component; context: object } | { word: string }>()
        const inner = shallowRef<{ focusList?: () => void }>()
        expose({ focusList: () => inner.value?.focusList?.() })
        let started = false
        watch(
          wanted,
          async (now) => {
            if (!now || started) return
            started = true
            const found = await load()
            shown.value =
              'reason' in found || !found.impl || !['object', 'function'].includes(typeof found.impl)
                ? { word: stateWord({ kind: 'failed', reason: 'load-failed' }) }
                : { component: markRaw(found.impl as Component), context: found.context }
          },
          { immediate: true }
        )
        return () => {
          const value = shown.value
          if (!value) return null
          if ('word' in value) return h('p', { role: 'status', class: `extension-${kind}-state` }, value.word)
          return h(value.component, { context: value.context, ref: inner })
        }
      }
    })
  )
}

/** Die Hülle der Liste eines Ribbon-Bereichs; sie lädt, sobald der Bereich gewählt ist. */
export const listHull = (load: HullOptions['load'], wanted: () => boolean): Component =>
  hull({ load, wanted, kind: 'list' })

/** Die Hülle des eigenen Abschnitts in den Einstellungen; sie lädt, sobald sie sich einhängt (beim Aufklappen). */
export const sectionHull = (load: HullOptions['load']): Component => hull({ load, kind: 'section' })
