export interface ManualFile {
  title: string
  markdown: string
  /** Adressen aus Markdown auf stabile Artikel-IDs bzw. lokale Bildadressen. */
  links: Record<string, string>
  images: Record<string, string>
}
export interface ManualArticle {
  id: string
  type: 'tutorial' | 'how-to' | 'reference' | 'explanation'
  files: { en: ManualFile; de?: ManualFile }
}

/** Artikel und Bilder erst mit dem Handbuch laden. */
export async function loadManual(): Promise<ManualArticle[]> {
  return (await import('virtual:minimap-manual')).default
}
