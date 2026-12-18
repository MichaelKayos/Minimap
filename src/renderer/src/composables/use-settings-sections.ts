import { onMounted, watch, type ShallowRef } from 'vue'
import {
  isSettingsGroup,
  SETTINGS_GROUPS,
  settingsGroupId,
  visibleGroup,
  type GroupTop
} from '../settings/settings-groups'
import { useSettingsPageStore } from '../stores/settings-page'

/** Ab wo von oben ein Abschnitt als sichtbar gilt: ein Drittel der Höhe des Scrollbereichs. */
const VISIBLE_LINE = 1 / 3

/**
 * Die Abschnitte der Seite „Einstellungen“ (app-rahmen/75): Ein Sprung (`openSettings` mit
 * Gruppe) rollt zum Abschnitt und gibt seinem `h2` den Fokus; beim Rollen merkt der Store,
 * welche Gruppe sichtbar ist, für die Gliederung in der Seitenleiste. Das Rollen, das der
 * Sprung selbst auslöst, lässt seine Gruppe markiert (app-rahmen/76): Kann die Seite sie
 * nicht bis zur Linie rollen, gälte sonst eine Nachbargruppe. `body` ist der Scrollbereich
 * der Seite. Gibt den Zuhörer für sein `scroll` zurück.
 */
export function useSettingsSections(body: Readonly<ShallowRef<HTMLElement | null>>): { onScroll(): void } {
  const store = useSettingsPageStore()
  /** Der letzte Sprung und wo sein Abschnitt danach steht; weg, sobald man selbst rollt. */
  let pin: GroupTop | undefined

  /** Wo jeder Abschnitt beginnt, vom oberen Rand des Scrollbereichs. */
  function tops(scroller: HTMLElement): GroupTop[] {
    const origin = scroller.getBoundingClientRect().top
    return [...scroller.querySelectorAll<HTMLElement>('section[data-group]')].flatMap((section) => {
      const group = section.dataset['group'] ?? ''
      return isSettingsGroup(group) ? [{ group, top: section.getBoundingClientRect().top - origin }] : []
    })
  }

  /** Löst einen offenen Sprung ein. */
  function consume(): void {
    const group = store.take()
    const scroller = body.value
    const heading = group && scroller?.querySelector<HTMLElement>(`#${settingsGroupId(group)}-heading`)
    if (!scroller || !heading) return
    heading.closest('section')?.scrollIntoView({ block: 'start' })
    heading.focus({ preventScroll: true })
    pin = tops(scroller).find((top) => top.group === group)
  }

  function onScroll(): void {
    const scroller = body.value
    if (!scroller) return
    const atEnd = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
    const visible = visibleGroup(tops(scroller), scroller.clientHeight * VISIBLE_LINE, atEnd, pin)
    if (visible !== pin?.group) pin = undefined
    store.visible = visible ?? store.visible
  }

  onMounted(() => {
    // Ohne Sprung steht die Seite oben.
    if (!store.jump) store.visible = SETTINGS_GROUPS[0]
    consume()
  })
  watch(() => store.jump, consume, { flush: 'post' })

  return { onScroll }
}
