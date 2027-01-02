/** Mehrere Sessions mit echtem Git für die Tests von `.claude/skills/session-channel/channel.mjs`: ein Remote, je Rolle ein Klon. */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SCRIPT = join(process.cwd(), '.claude', 'skills', 'session-channel', 'channel.mjs')
export const BRANCH = 'koordination'
export const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...{ GIT_CONFIG_GLOBAL: join(tmpdir(), 'gibt-es-nicht'), GIT_CONFIG_NOSYSTEM: '1' },
  ...{ GIT_AUTHOR_NAME: 'Kim', GIT_AUTHOR_EMAIL: 'kim@example.com' },
  ...{ GIT_COMMITTER_NAME: 'Kim', GIT_COMMITTER_EMAIL: 'kim@example.com' }
}
export const roles = [
  { id: 'leitung', name: 'Leitung', aufgabe: 'Verteilt.', leitung: true },
  { id: 'codex-1', name: 'Codex 1', aufgabe: 'Baut das Lager.' },
  { id: 'codex-2', name: 'Codex 2', aufgabe: 'Baut den Bon.' }
]

export let root = ''
export let repo = ''
export const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env, stdio: 'pipe' }).trim()

export function run(cwd: string, script: string, ...args: string[]) {
  return new Promise<{ code: number | null; out: string; err: string }>((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, env })
    const ran = { out: '', err: '' }
    child.stdout.on('data', (part) => (ran.out += String(part)))
    child.stderr.on('data', (part) => (ran.err += String(part)))
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, ...ran }))
  })
}

export const setUp = (rollen: unknown = roles, more: object = {}, ...args: string[]) => {
  const file = join(root, 'rollen.json')
  writeFileSync(file, JSON.stringify({ vorhaben: 'Umbau Kasse', rollen, ...more }))
  const target = ['--repo', repo, '--branch', BRANCH, '--rollen', file]
  return run(join(root, 'leitung'), SCRIPT, 'einrichten', ...target, ...args)
}

/** Eine Session, angemeldet wie im Prompt: mit dem Befehl vom Branch, abgelegt im Git-Ordner ihres Klons. */
export async function enter(role: string) {
  const cwd = join(root, role)
  if (role !== 'leitung') git(root, 'clone', '-q', repo, role)
  git(cwd, 'fetch', '-q', repo, BRANCH)
  const blob = /git cat-file blob (\w{40}) /.exec(git(cwd, 'show', 'FETCH_HEAD:kanal/PROMPT.md'))?.[1] ?? 'fehlt'
  const script = join(git(cwd, 'rev-parse', '--absolute-git-dir'), 'kanal.mjs')
  writeFileSync(script, git(cwd, 'cat-file', 'blob', blob))
  const first = await run(cwd, script, 'anmelden', '--rolle', role, '--repo', repo, '--branch', BRANCH)
  const call = (command: string, ...args: string[]) => run(cwd, script, command, '--rolle', role, ...args)
  const send = (an: string, art: string, betreff: string, ...more: string[]) =>
    call('senden', '--an', an, '--art', art, '--betreff', betreff, '--text', `Text zu ${betreff}`, ...more)
  return { cwd, first, call, send }
}
/**
 * Ein `git` davor, bei dem der Aufruf `call` (Muster der Shell) mit `message` scheitert, bis die Datei `fertig` liegt;
 * beim ersten Mal legt es sie an, wenn `once`.
 */
export function failingGit(call: string, message: string, once: boolean) {
  const folder = join(root, 'bin')
  mkdirSync(folder)
  const done = join(root, 'fertig')
  const real = execFileSync('which', ['git'], { encoding: 'utf8' }).trim()
  const script = `#!/bin/sh
case " $* " in ${call}) if [ ! -e '${done}' ]; then ${once ? `: > '${done}'` : `echo x >> '${done}s'`}; echo '${message}' >&2; exit 128; fi;; esac
exec '${real}' "$@"
`
  writeFileSync(join(folder, 'git'), script, { mode: 0o755 })
  return `${folder}:${process.env['PATH']}`
}
interface Loss {
  /** Ob der Push ankommt, bevor die Verbindung abreißt. */
  arrives?: boolean
  /** Gleich danach legt jemand anders einen Commit darauf. */
  followed?: boolean
  /** Danach scheitert `git merge-base` einmal an einer Sperre. */
  locked?: boolean
  message?: string
  /** Danach bleibt das Netz weg. */
  offline?: boolean
}
/** Ein `git` davor, dessen erster Push mit einer abgerissenen Verbindung endet. */
export function lostPush({ arrives = true, followed, locked, message, offline }: Loss = {}) {
  const folder = join(root, 'bin')
  mkdirSync(folder)
  const done = join(root, 'verloren')
  const real = execFileSync('which', ['git'], { encoding: 'utf8' }).trim()
  const next = `n=$('${real}' commit-tree "\${ref%%:*}^{tree}" -p "\${ref%%:*}" -m fremd); '${real}' push -q origin "$n:\${ref#*:}"`
  const script = `#!/bin/sh
case " $* " in
  *" ls-remote "*) if [ -e '${done}' ] && ${Boolean(offline)}; then echo 'fatal: Could not resolve host' >&2; exit 128; fi;;
  *" merge-base "*) if ${Boolean(locked)} && [ ! -e '${done}-2' ]; then : > '${done}-2'; echo 'fatal: bad object' >&2; exit 128; fi;;
  *" push "*) if [ ! -e '${done}' ]; then
    : > '${done}'; for ref; do :; done
    ${arrives ? `'${real}' "$@" || exit` : ':'}
    ${followed ? next : ':'}
    echo "${message ?? 'fatal: the remote end hung up unexpectedly'}" >&2; exit 128
  fi;;
esac
exec '${real}' "$@"
`
  writeFileSync(join(folder, 'git'), script, { mode: 0o755 })
  return `${folder}:${process.env['PATH']}`
}
export const idOf = (out: string) => /Gesendet: (\S+)/.exec(out)?.[1] ?? ''

/** Ein leeres Repository und der Klon der Leitung, je Test neu. */
export function openShop() {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-kanal-')))
  const bare = join(root, 'laden.git')
  repo = pathToFileURL(bare).href
  git(root, 'init', '-q', '--bare', '-b', 'main', bare)
  git(root, 'clone', '-q', repo, 'leitung')
  writeFileSync(join(root, 'leitung', 'app.txt'), 'eins\n')
  git(join(root, 'leitung'), 'add', '-A')
  git(join(root, 'leitung'), 'commit', '-q', '-m', 'eins')
  git(join(root, 'leitung'), 'push', '-q', 'origin', 'HEAD:refs/heads/main')
}
export const closeShop = () => rmSync(root, { recursive: true, force: true, maxRetries: 5 })
