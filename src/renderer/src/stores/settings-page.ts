import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { SectionId } from '../settings/settings-sections'
import type { TemplateUseId } from '../../../shared/template-variables/types'
import { VARIABLE_ANCHOR, type TemplatesTab } from '../workflow/templates-tabs'

/**
 * Die Seite „Einstellungen“ (app-rahmen/84): welcher Abschnitt gezeigt wird, was im Filter steht, zu welcher Zeile ein
 * Treffer springt und ob der Fokus in den Filter soll (Strg+, bzw. Cmd+,). Gliederung, Auswahlfeld und Seite lesen und
 * setzen den Abschnitt hier; er ist kein Schritt für Zurück und Vor und bleibt für das nächste Öffnen.
 */
export const useSettingsPageStore = defineStore('settings-page', () => {
  const section = ref<SectionId>('general')
  const query = ref('')
  /** Die Zeile (`data-setting`), zu der der letzte Treffer springt; die Seite löst sie einmal ein. */
  const target = ref<{ setting: string }>()
  /** Die Zeile einer Erweiterung, die die Liste aufklappt und deren Abschnitt den Fokus bekommt (erweiterungen/32). */
  const expand = shallowRef<{ readonly id: string }>()
  /** Der Fokus soll in den Filter; der sichtbare Filter löst das einmal ein. */
  const filterFocus = ref(false)
  /**
   * Reiter und Filter des Katalogs in Workflow › Vorlagen (cli-aufrufe/38). Sie stehen hier, weil die Seite das Ziel
   * einlöst, bevor der Abschnitt lädt: Ein Ziel `variable-<id>` wechselt beim Öffnen auf „Variablen“ und leert den
   * Filter, damit die Zeile da ist (Q40).
   */
  const templatesTab = ref<TemplatesTab>('templates')
  const variableFilter = ref<{ query: string; use: TemplateUseId | '' }>({ query: '', use: '' })

  /** Zeigt einen Abschnitt; mit `setting` springt die Seite zu dieser Zeile und markiert sie kurz. */
  function open(next: SectionId, setting?: string): void {
    section.value = next
    target.value = setting === undefined ? undefined : { setting }
    if (next === 'workflow-templates' && setting?.startsWith(VARIABLE_ANCHOR)) {
      templatesTab.value = 'variables'
      variableFilter.value = { query: '', use: '' }
    }
  }

  /** Die offene Zeile, nur einmal. */
  function takeTarget(): string | undefined {
    const setting = target.value?.setting
    target.value = undefined
    return setting
  }

  /** Zeigt die Liste der Erweiterungen mit der Zeile von `id` offen (`opens: { settings: true }`). */
  function openExtension(id: string): void {
    open('extensions')
    expand.value = { id }
  }

  function requestFilter(): void {
    filterFocus.value = true
  }

  /** Ob der Fokus in den Filter soll, nur einmal. */
  function takeFilter(): boolean {
    const wanted = filterFocus.value
    filterFocus.value = false
    return wanted
  }

  return {
    section,
    query,
    target,
    filterFocus,
    expand,
    templatesTab,
    variableFilter,
    open,
    openExtension,
    takeTarget,
    requestFilter,
    takeFilter
  }
})
