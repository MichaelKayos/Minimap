import type { Language } from '../../../shared/i18n'
import type { ManualArticle, ManualFile } from './bundle'

export interface ManualPage extends ManualFile {
  id: string
  type: ManualArticle['type']
  language: Language
  fallback: boolean
}

export interface ManualGroup {
  type: ManualPage['type']
  items: ManualPage[]
}

/** Liste und Linkziele verwenden dieselbe Fassung. Die Auswahl der Ansicht bleibt die sprachunabhängige ID. */
export function selectCatalog(
  articles: readonly ManualArticle[],
  language: Language
): {
  pages: ManualPage[]
  byId: ReadonlyMap<string, ManualPage>
} {
  const pages = articles.map(({ id, type, files }): ManualPage => {
    const local = files[language]
    return { id, type, ...(local ?? files.en), language: local ? language : 'en', fallback: !local }
  })
  return { pages, byId: new Map(pages.map((page) => [page.id, page])) }
}
