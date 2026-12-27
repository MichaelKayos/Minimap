import { onBeforeUnmount, shallowRef, watch } from 'vue'
import type { NativeBlock } from '../../../shared/sessions/native-blocks'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { blockKey, blockSources, inertHtml } from '../sessions/native-block-view'
import type { NativeRow } from '../sessions/native-timeline'
import { currentLanguage } from './use-i18n'

/**
 * Zeichnet die fertigen Inhaltsblöcke eines Verlaufs im Arbeits-Thread der Vorschau, mit derselben geprüften
 * Darstellung wie Dokumente.
 */
export function useNativeBlockHtml(rows: () => readonly NativeRow[]) {
  const htmls = shallowRef<Record<string, string | null>>({})
  const jobKeys = new WeakMap<RenderJob, string[]>()
  const renderer = createRenderer((job, result) => {
    const keys = jobKeys.get(job)
    if (!keys) return
    htmls.value = Object.fromEntries(
      keys.map((key, index) => {
        const html = result.htmls?.[index]
        return [key, html === undefined ? null : inertHtml(html)]
      })
    )
  })
  watch(
    () => ({ language: currentLanguage(), sources: blockSources(rows()) }),
    ({ language, sources }, previous) => {
      if (previous && previous.language === language && JSON.stringify(previous.sources) === JSON.stringify(sources))
        return
      if (!sources.length) {
        htmls.value = {}
        return
      }
      const job: RenderJob = {
        kind: 'markdowns',
        profile: 'chat',
        texts: sources.map(([, text]) => text),
        uiLanguage: language
      }
      jobKeys.set(
        job,
        sources.map(([key]) => key)
      )
      renderer.render(job)
    },
    { immediate: true }
  )
  onBeforeUnmount(() => renderer.close())
  /** `undefined`: noch nicht gezeichnet; `null`: ohne Darstellung, der Quelltext bleibt. */
  return (block: NativeBlock): string | null | undefined => htmls.value[blockKey(block)]
}
