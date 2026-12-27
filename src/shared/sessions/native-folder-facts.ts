/**
 * Repository und Gedächtnis des Ordners einer nativen Session (native-agent-sessions/57): das Repository als
 * Webadresse und ob der Anbieter ein Gedächtnis des Projekts hat (Claude Code). Pfade gehen nicht an die
 * Oberfläche; das Gedächtnis öffnet der Hauptprozess selbst (`native.openMemory`).
 */
import * as v from 'valibot'

const repository = v.strictObject({
  name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(300)),
  url: v.pipe(v.string(), v.maxLength(2000), v.startsWith('https://'))
})
export const nativeFolderFacts = v.strictObject({ repository: v.optional(repository), memory: v.boolean() })
export type NativeFolderFacts = v.InferOutput<typeof nativeFolderFacts>
type Repository = v.InferOutput<typeof repository>

const host = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?$/
const segment = /^[a-zA-Z0-9_.~-]+$/

/** Host und Pfad einer Remote-Adresse, ohne Zugangsdaten und Port; `undefined` für lokale und unbekannte Formen. */
function parts(url: string): { host: string; path: string } | undefined {
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(?!\/)(.+)$/.exec(url)
  if (scp && !/^[a-zA-Z]$/.test(scp[1] ?? '')) return { host: scp[1] ?? '', path: scp[2] ?? '' }
  const full = /^(?:https|ssh|git(?:\+ssh)?):\/\/(?:[^@/\s]*@)?([^:/\s]+)(?::\d+)?\/(.+)$/.exec(url)
  if (full) return { host: full[1] ?? '', path: full[2] ?? '' }
  return undefined
}

/**
 * Die Webadresse eines Repositorys aus seiner Remote-Adresse (`git remote get-url`): HTTPS, SSH und die Kurzform
 * `git@host:owner/repo`, jeweils mit oder ohne `.git`. Ergebnis immer `https://host/pfad`, Name ist der Pfad.
 * Unverschlüsseltes `http://`, lokale Pfade, alles mit fremden Zeichen und was das Schema zu lang findet ergeben nichts.
 */
export function repositoryOf(remote: string | undefined): Repository | undefined {
  const found = remote ? parts(remote.trim()) : undefined
  if (!found || !host.test(found.host)) return undefined
  const segments = found.path
    .replace(/\/+$/, '')
    .replace(/\.git$/, '')
    .split('/')
  if (segments.length < 2 || segments.some((part) => !segment.test(part) || part === '.' || part === '..'))
    return undefined
  const name = segments.join('/')
  const result = { name, url: 'https://' + found.host.toLowerCase() + '/' + name }
  // Zu lang für den Vertrag: lieber kein Repository, als dass die ganze Antwort (auch das Gedächtnis) fehlt.
  return v.is(repository, result) ? result : undefined
}
