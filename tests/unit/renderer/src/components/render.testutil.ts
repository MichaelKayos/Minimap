/**
 * Rendert eine Komponente ohne DOM zu HTML (`vue/server-renderer`), zum Prüfen des Markups in Tests.
 * Ohne Scope-Attribute (`data-v-…`) und Kommentare, jedes Tag auf eigener Zeile.
 * `setup` richtet die App vorher ein, etwa mit `app.provide`.
 */
import { createSSRApp, h, type App, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

export async function renderHtml(
  component: Component,
  props: Record<string, unknown>,
  setup?: (app: App) => void
): Promise<string> {
  const app = createSSRApp({ render: () => h(component, props) })
  setup?.(app)
  const html = await renderToString(app)
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/ data-v-[0-9a-f]+(="")?/g, '')
    .replace(/></g, '>\n<')
}
