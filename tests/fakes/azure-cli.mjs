/**
 * Ersatz für `az` in Tests (azure-devops/02): Er spricht mit keinem Dienst. Seine Antworten stehen in `az.json` im
 * Arbeitsordner, je Befehl eine; jeden Aufruf schreibt er mit Argumenten, Arbeitsordner und Umgebung in `calls.jsonl`.
 * Ein Aufruf mit `--resource=<name>` nimmt die Antwort `<name>`, `az rest` die nach `/_apis/` in der Adresse
 * (bei `/_apis/git/` das letzte Wort des Pfads, etwa `threads`, `comments` oder `pullRequests`), sonst zählt das erste
 * Argument. `items` antwortet mit den
 * Work Items, deren Nummern im Body stehen, mit `errorPolicy: 'omit'` steht `null` für jede fehlende Nummer; der Body
 * steht mit im Aufruf.
 * `byTeam` antwortet mit dem Eintrag zu `team=<Kennung>` aus den Argumenten.
 * `hang` startet ein Kind, nennt dessen Nummer in `child.pid` und endet nicht von selbst.
 */
import { spawn } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const valueOf = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const bodyFile = valueOf('in-file') ?? valueOf('body')?.replace(/^@/, '')
const body = bodyFile && JSON.parse(readFileSync(bodyFile, 'utf8'))
appendFileSync('calls.jsonl', `${JSON.stringify({ args, body, cwd: process.cwd(), env: process.env })}\n`)
const answers = JSON.parse(readFileSync('az.json', 'utf8'))
const words = valueOf('url')
  ?.match(/\/_apis\/([^?]+)/)?.[1]
  .split('/')
  .filter((word) => /^[a-z]+$/i.test(word))
const restName = words?.[0] === 'git' ? words.at(-1) : words?.[0]
const isTeams = args[0] === 'devops' && args[1] === 'team'
const named = answers[restName ?? valueOf('resource') ?? (isTeams && 'teams' in answers ? 'teams' : args[0])] ?? {}
const team = args.find((arg) => arg.startsWith('team='))?.slice('team='.length)
const answer = named.byTeam ? (named.byTeam[team] ?? {}) : named

if (answer.hang) {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' })
  writeFileSync('child.pid', String(child.pid))
  setInterval(() => {}, 1000)
} else {
  if (answer.bytes) process.stdout.write('x'.repeat(answer.bytes))
  if (answer.items) {
    const found = body.ids.map((wanted) => answer.items.find(({ id }) => id === wanted) ?? null)
    const value = body.errorPolicy === 'omit' ? found : found.filter((item) => item !== null)
    process.stdout.write(JSON.stringify({ value }))
  }
  if (answer.stdout !== undefined) process.stdout.write(answer.stdout)
  if (answer.stderr !== undefined) process.stderr.write(answer.stderr)
  process.exitCode = answer.exitCode ?? 0
}
