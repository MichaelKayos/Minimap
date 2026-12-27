import { highlightCode } from './highlight'
import { languageOf } from './language'
import { renderMarkdown, renderMarkdownFile } from './markdown'
import type { RenderJob, RenderResult } from './render-job'
import { reportError } from '../errors/report-error'

/** Was der Arbeits-Thread mit einem Auftrag tut. Scheitert ein Text, fehlt nur sein Ergebnis. */
export async function runJob(job: RenderJob): Promise<RenderResult> {
  try {
    switch (job.kind) {
      case 'markdown':
        if (job.profile === 'ticket')
          return { html: await renderMarkdown(job.text, { frontmatter: true, language: job.uiLanguage }) }
        return await renderMarkdownFile(job.text, job.uiLanguage, job.deferDiagrams)
      case 'code': {
        const language = languageOf(job.fileName)
        return language ? { html: await highlightCode(job.text, language) } : {}
      }
      case 'markdowns': {
        const htmls: (string | undefined)[] = []
        for (const text of job.texts) {
          htmls.push(
            await renderMarkdown(text, { language: job.uiLanguage }).catch((error) => {
              reportError('Nachricht darstellen', error)
              return undefined
            })
          )
        }
        return { htmls }
      }
    }
  } catch (error) {
    reportError('Vorschau darstellen', error)
    return {}
  }
}
