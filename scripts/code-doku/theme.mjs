// Die Darstellung der Code-Dokumentation: eine Seite je Modul mit allen Mitgliedern in der Folge des Quelltexts, dazu
// Karten der Bereiche auf der Startseite. Farben, Schriften und Maße stehen in theme.css.
import { DefaultTheme, DefaultThemeRenderContext, JSX, ReflectionKind, StructureRouter } from 'typedoc'

const h = JSX.createElement
const NAME = 'minimap'

/** Anker einer Überschrift wie auf GitHub, damit ein Link in docs/ an beiden Orten trifft. */
const githubSlug = (title) =>
  title
    .trim()
    .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '')
    .replaceAll(' ', '-') || '_'

/** Eine Seite je Modul und Dokument statt je Symbol: Ein Modul liest man am Stück, und es bleiben einige Tausend Seiten. */
class ModuleRouter extends StructureRouter {
  /** @override */
  getPageKind(target) {
    if (!('kindOf' in target) || !target.kindOf(ReflectionKind.Module | ReflectionKind.Document)) return undefined
    return super.getPageKind(target)
  }

  /** @override */
  getSlugger(target) {
    return Object.assign(super.getSlugger(target), { serialize: githubSlug })
  }

  /** Dokumente liegen unter ihrem Pfad im Repository: Ein neuer Titel ändert ihre Adresse nicht. @override */
  getIdealBaseName(target) {
    return target.isDocument() ? String(target.frontmatter['url'] ?? target.name) : super.getIdealBaseName(target)
  }
}

/** @type {[folder: string, title: string, text: string][]} */
const LAYERS = [
  ['main', 'Hauptprozess', 'Dateien, Terminals, Agenten und Fenster: alles, was Node und Electron braucht.'],
  ['shared', 'Geteilt', 'Entscheidungen als reine Funktionen und der Vertrag zwischen den Prozessen.'],
  ['renderer', 'Oberfläche', 'Komponenten, Stores und Composables in Vue.'],
  ['preload', 'Preload', 'Die Brücke, die der Oberfläche den Vertrag gibt.'],
  ['extension-host', 'Erweiterungs-Host', 'Der eigene Prozess der Erweiterungen.']
]

function areaCards(context) {
  const areas = (context.page.project.documents ?? []).filter((document) => document.frontmatter['count'])
  return h(
    'div',
    { class: 'doku-layers' },
    LAYERS.map(([folder, title, text]) => {
      const own = areas.filter(({ name }) => name === folder || name.startsWith(`${folder}/`))
      if (own.length === 0) return null
      return h(
        'section',
        { class: 'doku-layer' },
        h('h2', null, title),
        h('p', null, text),
        h(
          'ul',
          null,
          own.map((area) =>
            h(
              'li',
              null,
              h('a', { href: context.urlTo(area) }, area.name.slice(folder.length + 1) || folder),
              h('span', { 'aria-label': 'Module' }, String(area.frontmatter['count']))
            )
          )
        )
      )
    })
  )
}

/** Kopf eines Moduls: der Pfad der Datei als Link zum Quelltext über dem Namen. Dokumente tragen ihre eigene Überschrift. */
function pageHeader(model) {
  if (!model.kindOf(ReflectionKind.Module)) return h(JSX.Fragment, null)
  const source = model.sources?.[0]
  const slash = model.name.lastIndexOf('/')
  return h(
    'div',
    { class: 'tsd-page-title' },
    source ? h('a', { class: 'doku-source', href: source.url }, source.fileName) : null,
    h('h1', null, model.name.slice(slash + 1))
  )
}

class MinimapContext extends DefaultThemeRenderContext {
  constructor(router, theme, page, options) {
    super(router, theme, page, options)
    const { moduleMemberSummary, header } = this
    // Verweise auf andere Module bleiben eine Zeile; eigene Mitglieder stehen ganz auf der Seite ihres Moduls.
    this.moduleMemberSummary = (member) =>
      member.isReference() || this.router.hasOwnDocument(member) ? moduleMemberSummary(member) : this.member(member)
    this.header = (page) =>
      page.model.isProject() && page.url !== 'index.html' ? header(page) : pageHeader(page.model)
  }
}

const GUIDES = ['Leitfäden', 'Rezepte', 'Entscheidungen']

const guideNodes = (documents, url) =>
  GUIDES.map((group) => ({
    text: group,
    children: documents
      .filter(({ frontmatter }) => frontmatter['group'] === group)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'))
      .map((document) => ({ text: document.name, path: url(document) }))
  })).filter(({ children }) => children.length > 0)

/** Der Knoten des Ordners `names` unter `tree`; fehlende entstehen. */
const folderNode = (tree, names) =>
  names.reduce((parent, text) => {
    const own = parent.children.find((child) => child.text === text && child.children)
    if (own) return own
    const added = { text, children: [] }
    parent.children.push(added)
    return added
  }, tree)

/** Ordner vor Dateien, beide nach Namen. */
function ordered(nodes) {
  nodes.sort((a, b) => Number(!a.children) - Number(!b.children) || a.text.localeCompare(b.text))
  for (const { children } of nodes) if (children) ordered(children)
  return nodes
}

function sourceNodes(project, url) {
  const tree = { children: [] }
  for (const area of project.documents ?? []) {
    if (area.frontmatter['count']) folderNode(tree, area.name.split('/')).path = url(area)
  }
  for (const module of project.children ?? []) {
    const names = module.name.replace(/^renderer\/src\//, 'renderer/').split('/')
    // Das Modul einer index.ts heißt wie ihr Ordner und steht darin als `index`.
    const isFolder = module.sources?.[0]?.fileName.endsWith('/index.ts')
    const [parent, text] = isFolder ? [names, 'index'] : [names.slice(0, -1), names.at(-1)]
    folderNode(tree, parent).children.push({ text, path: url(module) })
  }
  return ordered(tree.children)
}

class MinimapTheme extends DefaultTheme {
  /** @override */
  getRenderContext(page) {
    return new MinimapContext(this.router, this, page, this.application.options)
  }

  /** Links zuerst die Dokumente, darunter der Quelltext als Ordner; ein Ordner mit Übersicht führt zu ihr. @override */
  buildNavigation(project) {
    const url = (reflection) => this.router.getFullUrl(reflection)
    return [...guideNodes(project.documents ?? [], url), ...sourceNodes(project, url)]
  }
}

export function registerTheme(app) {
  app.renderer.defineRouter(NAME, ModuleRouter)
  app.renderer.defineTheme(NAME, MinimapTheme)
  app.renderer.hooks.on('content.end', (context) =>
    context.page.url === 'index.html' ? areaCards(context) : h(JSX.Fragment, null)
  )
}
