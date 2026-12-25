// Das TypeDoc-Plugin der Code-Dokumentation (`npm run code-doku`, docs/howto/code-dokumentieren.md). Es ergänzt, was
// TypeDoc von sich aus nicht liest oder nicht zeigt:
// - den Kopfkommentar jeder Datei als Text ihres Moduls, ohne `@packageDocumentation` in Tausenden Dateien,
// - die Komponenten (`.vue`) als Module mit Kopfkommentar, Props und Emits,
// - je Ordner eine Übersicht mit dem ersten Satz jedes Moduls,
// - Titel und Gruppen der Dokumente aus docs/,
// - Links aus dem Text (links.mjs).
// Die Darstellung steht in theme.mjs und theme.css.
import { readFileSync } from 'node:fs'
import { dirname, relative } from 'node:path/posix'
import {
  Comment,
  Converter,
  DeclarationReflection,
  DocumentReflection,
  MinimalSourceFile,
  normalizePath,
  ReferenceType,
  ReflectionKind,
  SourceReference,
  UnknownType
} from 'typedoc'
import { commentText, fileHeader, firstSentence, vueScript } from '../lib/doc-comments.mjs'
import { linkIndex, linkParts, repositoryLinks } from './links.mjs'
import { registerTheme } from './theme.mjs'

/** Ordner, deren Unterordner je ein eigener Bereich sind: `src/main/adapters/electron`, nicht `src/main/adapters`. */
const SPLIT = /^src\/(?:main\/(?:adapters|ipc)|renderer\/src\/(?:components|plugins))\//

/** Der Bereich einer Datei: ihr Ordner, gekürzt auf die Ebene, auf der die Architektur die Bereiche trennt. */
function areaOf(file) {
  const depth = (file.startsWith('src/renderer/') ? 4 : 3) + (SPLIT.test(file) ? 1 : 0)
  return dirname(file).split('/').slice(0, depth).join('/')
}

/** „21. Dezember 2026“ am Zeilenanfang (der Kopf jeder ADR) läse Markdown als Liste ab Punkt 21. */
const LEADING_DATE = /^(\d{1,2})\.(?= \p{Lu}\p{Ll}+ \d{4})/gmu

/** Die Gruppe eines Dokuments aus docs/ in der Navigation. */
function documentGroup(file) {
  if (file.startsWith('docs/adr/')) return 'Entscheidungen'
  if (file.startsWith('docs/howto/')) return 'Rezepte'
  return 'Leitfäden'
}

function documentTitle(file, text) {
  const heading = /^#\s+(.+)$/m.exec(text)?.[1]?.replace(/[`*]/g, '').trim()
  const number = /^docs\/adr\/(\d{4})-/.exec(file)?.[1]
  if (!heading) return undefined
  return number && !heading.includes(number) ? `${number} ${heading}` : heading
}

/** Wofür ein Modul da ist: sein Kopfkommentar, bei nur einem Mitglied sonst dessen Kommentar. */
function purposeOf(module) {
  const [only, ...others] = module.children ?? []
  const own = module.comment ?? (others.length === 0 ? (only?.comment ?? only?.signatures?.[0]?.comment) : undefined)
  return Comment.combineDisplayParts(own?.summary)
}

/** Der Block hinter `defineProps<` oder `defineEmits<` bis zur passenden Klammer. */
function typeArgument(code, macro) {
  const start = code.indexOf(`${macro}<`)
  if (start === -1) return undefined
  let depth = 0
  for (let index = start + macro.length; index < code.length; index += 1) {
    if (code[index] === '<') depth += 1
    if (code[index] === '>' && code[index - 1] !== '=') depth -= 1
    if (depth === 0) return code.slice(start + macro.length + 1, index).trim()
  }
  return undefined
}

function componentMarkdown(code) {
  return [
    ['Props', typeArgument(code, 'defineProps')],
    ['Emits', typeArgument(code, 'defineEmits')]
  ]
    .filter(([, type]) => type)
    .map(([title, type]) => `\n\n**${title}**\n\n\`\`\`ts\n${type}\n\`\`\``)
    .join('')
}

/** Das Plugin für `root` (Wurzel des Repositorys) mit den `components` (`.vue`, Pfade ab der Wurzel); `blob` ist die
 * Adresse des Quelltexts auf GitHub, `broken` sammelt Links der Dokumente ins Leere. */
export const codeDoku =
  ({ root, components, blob, broken }) =>
  (app) => {
    registerTheme(app)
    /** Reflection (Modul oder Dokument) → Pfad ab der Wurzel. */
    const files = new Map()
    const inRepository = (path) => relative(root, normalizePath(path))

    const parsed = (project, markdown, file) =>
      app.converter.parseRawComment(new MinimalSourceFile(markdown, normalizePath(`${root}/${file}`)), project.files)
        .content

    /**
     * Der Katalog der Texte (`Messages`, abgeleitet aus `typeof de`) als Name statt mit allen Einträgen: Ausgeschrieben
     * stünden Tausende Texte an jeder Funktion, die ihn nimmt.
     */
    const isTexts = (entry) =>
      entry?.children?.some(({ sources }) => sources?.[0]?.fullFileName.includes('/src/shared/i18n/de/'))

    function foldTexts(project) {
      const catalogue = project.children
        ?.find((module) => files.get(module) === 'src/shared/i18n/index.ts')
        ?.children?.find(({ name }) => name === 'Messages')
      for (const reflection of Object.values(project.reflections)) {
        const parts = reflection.type?.type === 'intersection' ? reflection.type.types : [reflection.type]
        const entries = parts.map((type) => (type?.type === 'reflection' ? type.declaration : undefined))
        if (!entries.every(isTexts)) continue
        // Der ganze Katalog ist der Kern und die Teile der Kern-Erweiterungen, also eine Schnittmenge.
        const whole = catalogue && entries.length > 1
        reflection.type = whole
          ? ReferenceType.createResolvedReference('Messages', catalogue, project)
          : new UnknownType('Messages[…]')
        for (const entry of entries) project.removeReflection(entry)
      }
    }

    function describeDocuments(project) {
      for (const document of project.documents ?? []) {
        const path = project.files.getReflectionPath(document)
        if (!path) continue
        const file = inRepository(path)
        files.set(document, file)
        document.name = documentTitle(file, readFileSync(path, 'utf8')) ?? document.name
        for (const part of document.content) part.text = part.text.replace(LEADING_DATE, '$1\\.')
        document.frontmatter['group'] = documentGroup(file)
        document.frontmatter['url'] = file.replace(/\.md$/, '')
      }
    }

    /** `main/git/read` für `src/main/git/read.ts`, der Ordner für seine `index.ts`; Komponenten behalten `.vue`. */
    const moduleName = (file) => file.replace(/^src\//, '').replace(/(?:(?<=.)\/index)?\.ts$/, '')

    function describeModules(project) {
      for (const module of project.children ?? []) {
        const path = project.files.getReflectionPath(module) ?? module.sources?.[0]?.fullFileName
        if (!path) continue
        const file = inRepository(path)
        files.set(module, file)
        module.name = moduleName(file)
        const header = fileHeader(readFileSync(path, 'utf8'))
        if (header) module.comment = new Comment(parsed(project, commentText(header), file))
      }
    }

    function addComponents(project) {
      for (const file of components) {
        const path = normalizePath(`${root}/${file}`)
        const script = vueScript(readFileSync(path, 'utf8'))
        const header = script && fileHeader(script.code)
        const markdown = `${header ? commentText(header) : ''}${script ? componentMarkdown(script.code) : ''}`
        const module = new DeclarationReflection(moduleName(file), ReflectionKind.Module, project)
        module.comment = new Comment(parsed(project, markdown, file))
        module.sources = [new SourceReference(path, 1, 0)]
        project.addChild(module)
        project.registerReflection(module, undefined, path)
        files.set(module, file)
      }
    }

    /** Der Name eines Bereichs in der Navigation: `main/git`, für die Oberfläche `renderer/git-bar`. */
    const areaName = (area) => area.replace(/^src\//, '').replace(/^renderer\/src/, 'renderer')

    function addAreas(project) {
      const areas = new Map()
      for (const [module, file] of files) {
        if (!module.kindOf(ReflectionKind.Module)) continue
        const area = areaOf(file)
        areas.set(area, [...(areas.get(area) ?? []), { module, file }])
      }
      for (const [area, modules] of [...areas].sort(([a], [b]) => a.localeCompare(b))) {
        const entry = modules.find(({ file }) => file === `${area}/index.ts`)
        const rows = modules
          .sort((a, b) => a.file.localeCompare(b.file))
          .flatMap(({ module, file }) => {
            const summary = firstSentence(purposeOf(module)).replaceAll('|', '\\|')
            const target = { kind: 'inline-tag', tag: '@linkcode', text: file.slice(area.length + 1), target: module }
            return [{ kind: 'text', text: '\n| ' }, target, ...parsed(project, ` | ${summary} |`, file)]
          })
        const content = [
          { kind: 'text', text: `# ${areaName(area)}\n\n` },
          ...(entry?.module.comment?.summary ?? []),
          { kind: 'text', text: `\n\n| Modul | Aufgabe |\n| --- | --- |` },
          ...rows
        ]
        const document = new DocumentReflection(areaName(area), project, content, {
          group: 'Bereiche',
          url: `bereiche/${areaName(area)}`,
          count: modules.length
        })
        project.addChild(document)
        project.registerReflection(document, undefined, normalizePath(`${root}/${area}`))
        files.set(document, area)
      }
    }

    // Vor den Gruppen und Links von TypeDoc (höhere Priorität zuerst).
    app.converter.on(
      Converter.EVENT_RESOLVE_BEGIN,
      ({ project }) => {
        describeDocuments(project)
        describeModules(project)
        foldTexts(project)
        addComponents(project)
        addAreas(project)
      },
      1000
    )

    app.converter.on(
      Converter.EVENT_RESOLVE_END,
      ({ project }) => {
        const index = linkIndex(project, files)
        const local = (file, parts) => repositoryLinks({ index, project, root, blob, file, broken }, parts)
        if (project.readme) project.readme = linkParts(index, local('docs/code-doku.md', project.readme), project)
        for (const reflection of Object.values(project.reflections)) {
          if (reflection.isDocument()) {
            reflection.content = linkParts(index, local(files.get(reflection), reflection.content), reflection)
          }
          if (!reflection.comment) continue
          reflection.comment.summary = linkParts(index, reflection.comment.summary, reflection)
          for (const tag of reflection.comment.blockTags) tag.content = linkParts(index, tag.content, reflection)
        }
      },
      -1000
    )
  }
