import { computed, shallowRef } from 'vue'
import { menuEntries } from '../../../shared/commands'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { ribbonAreaCommands, ribbonResetCommands, ribbonShowCommands } from '../../../shared/ribbon-menu-commands'
import { api } from '../app/api'
import { areaName } from '../frame/ribbon'
import { toMenuItems, type MenuItem } from '../menus/menu-items'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useMessages } from './use-i18n'
import type { RibbonLayout } from './use-ribbon-layout'

interface OpenMenu {
  /** Der Bereich unter dem Zeiger; ohne ihn bleiben Einblenden und Zurücksetzen. */
  area: RibbonArea | undefined
  x: number
  y: number
}

/** Das Kontextmenü des Ribbons (app-rahmen/77): ausblenden, verschieben, einblenden, zurücksetzen. */
export function useRibbonMenu(layout: RibbonLayout) {
  const t = useMessages()
  const register = usePluginRegisterStore()
  const menu = shallowRef<OpenMenu>()

  function areaItems(area: RibbonArea): MenuItem[] {
    const at = layout.visible.value.indexOf(area)
    const state = { first: at === 0, last: at === layout.visible.value.length - 1 }
    return toMenuItems(menuEntries(ribbonAreaCommands, t.value, state, api.host.id), {
      'ribbon-hide': () => layout.setHidden(area, true),
      'ribbon-up': () => layout.place(area, at - 1),
      'ribbon-down': () => layout.place(area, at + 2)
    })
  }

  const showItems = (): MenuItem[] =>
    layout.hidden.value.flatMap((area) =>
      toMenuItems(
        menuEntries(
          ribbonShowCommands,
          t.value,
          areaName(t.value.sidebar.ribbon.areas, area, register.userAreas),
          api.host.id
        ),
        {
          'ribbon-show': () => layout.setHidden(area, false)
        }
      )
    )

  const resetItems = (): MenuItem[] =>
    layout.customised.value
      ? toMenuItems(menuEntries(ribbonResetCommands, t.value, undefined, api.host.id), {
          'ribbon-reset': layout.reset
        })
      : []

  /** Die Abschnitte untereinander, zwischen zweien ein Strich. */
  function itemsFor(area: RibbonArea | undefined): MenuItem[] {
    return [area ? areaItems(area) : [], showItems(), resetItems()]
      .filter((section) => section.length > 0)
      .flatMap((section, at) => section.map((item, index) => ({ ...item, separated: at > 0 && index === 0 })))
  }

  const items = computed(() => (menu.value ? itemsFor(menu.value.area) : []))

  /** Öffnet das Menü; ohne Einträge (neben den Bereichen, nichts geändert) bleibt es zu. */
  function open(area: RibbonArea | undefined, x: number, y: number): void {
    menu.value = itemsFor(area).length > 0 ? { area, x, y } : undefined
  }

  /** Schließt es und nennt den Bereich, für den es offen war. */
  function close(): RibbonArea | undefined {
    const area = menu.value?.area
    menu.value = undefined
    return area
  }

  return { menu, items, open, close }
}
