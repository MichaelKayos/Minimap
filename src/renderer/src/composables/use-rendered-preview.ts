import { computed, onBeforeUnmount, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import { currentLanguage } from './use-i18n'
import { htmlFor, isRenderPending, renderJobOf, type Rendered } from '../preview/file-view'
import { createRenderer } from '../preview/renderer'

/**
 * Die Darstellung des Texts einer Vorschau im Arbeits-Thread: Markdown als HTML,
 * sonst eingefärbter Code. Gemeinsam für `FilePreview.vue` und
 * `TicketCopyPreview.vue` (worktree-management/23). Der Arbeits-Thread endet mit
 * der Ansicht.
 */
export function useRenderedPreview(
  text: Readonly<Ref<string | undefined>>,
  asMarkdown: Readonly<Ref<boolean>>,
  fileName: string,
  /** Ob der Text zu sehen ist; bei HTML in der Vorschau etwa nicht, dann gibt es nichts darzustellen. */
  showsText: Readonly<Ref<boolean>> = computed(() => true)
): { html: ComputedRef<string | undefined>; pending: ComputedRef<boolean> } {
  /** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
  const job = computed(() =>
    showsText.value
      ? renderJobOf({ text: text.value, asMarkdown: asMarkdown.value, fileName, uiLanguage: currentLanguage() })
      : undefined
  )

  /**
   * Das letzte Ergebnis. Ändert sich die Datei, bleibt es stehen, bis das neue da
   * ist. So springt die Ansicht nicht.
   */
  const rendered = shallowRef<Rendered>()
  const html = computed(() => htmlFor(rendered.value, job.value))
  /** Die Darstellung steht noch aus. Beim Code ist so lange der reine Text zu sehen. */
  const pending = computed(() => isRenderPending(rendered.value, job.value))

  const renderer = createRenderer(({ kind }, result) => {
    if (text.value !== undefined) rendered.value = { kind, ...result }
  })
  watch(
    // Auch die Sprache: Die Darstellung fügt eigenen Text ein (Eigenschaften, Bild).
    // Auch der Wechsel zum Quelltext bei HTML: Erst dann gibt es Code einzufärben.
    () => [text.value, asMarkdown.value, showsText.value, currentLanguage()],
    () => {
      // Ist die Datei weg oder kein Text mehr, gilt auch das Dargestellte nicht mehr.
      if (text.value === undefined) rendered.value = undefined
      if (job.value) renderer.render(job.value)
    }
  )
  onBeforeUnmount(() => renderer.close())

  return { html, pending }
}
