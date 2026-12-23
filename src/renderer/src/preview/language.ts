/** Welche Sprache von Shiki zu einem Dateinamen passt. */
import { bundledLanguagesInfo } from 'shiki/langs'

/** Jede Kennung und jeder Kurzname von Shiki, klein geschrieben. */
const byAlias = new Map(
  bundledLanguagesInfo.flatMap(({ id, aliases = [] }) =>
    [id, ...aliases].map((alias) => [alias.toLowerCase(), id] as const)
  )
)

/** Endungen, die Shiki nicht als Kurznamen kennt. */
const byExtension: Record<string, string> = {
  mjs: 'javascript',
  cjs: 'javascript',
  htm: 'html',
  plist: 'xml',
  svg: 'xml',
  h: 'c',
  m: 'objective-c',
  hpp: 'cpp',
  cc: 'cpp',
  command: 'shellscript',
  conf: 'ini',
  config: 'ini'
}

/** Dateien, die ihre Sprache nicht in der Endung tragen. */
const byName: Record<string, string> = {
  dockerfile: 'docker',
  makefile: 'make',
  '.zshrc': 'shellscript',
  '.zshenv': 'shellscript',
  '.zprofile': 'shellscript',
  '.bashrc': 'shellscript',
  '.bash_profile': 'shellscript',
  '.profile': 'shellscript',
  '.env': 'dotenv',
  '.gitconfig': 'ini',
  '.editorconfig': 'ini',
  '.npmrc': 'ini'
}

/** Die Sprache zu einer Kennung wie in einem Code-Block, etwa `ts`. */
export function languageOfAlias(alias: string): string | undefined {
  const key = alias.toLowerCase()
  return byAlias.get(key) ?? (Object.hasOwn(byExtension, key) ? byExtension[key] : undefined)
}

/** `undefined`: Die Datei erscheint ohne Syntaxfarben. */
export function languageOf(fileName: string): string | undefined {
  const name = fileName.toLowerCase()
  if (Object.hasOwn(byName, name)) return byName[name]
  if (name.startsWith('.env.')) return 'dotenv'
  const dot = name.lastIndexOf('.')
  return dot < 0 ? undefined : languageOfAlias(name.slice(dot + 1))
}

const names = new Map(bundledLanguagesInfo.map(({ id, name }) => [id, name] as const))

/** Der Anzeigename einer Sprache zu einer Kennung wie `ts`, etwa „TypeScript“; unbekannt bleibt die Kennung. */
export function languageName(alias: string): string {
  const id = languageOfAlias(alias)
  return (id && names.get(id)) ?? alias
}
