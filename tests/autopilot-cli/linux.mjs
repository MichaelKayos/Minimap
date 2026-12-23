// Linux-Paketprobe ohne Display: echter Hauptprozess, Git und Statusabfrage,
// eigenes HOME mit nachgebautem Claude. Es gibt keine abholbaren Tickets.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'
import electron from 'electron'
import { installFakeClaude } from '../fake-claude/install.mjs'

async function environment(home, root) {
  const bin = await installFakeClaude(home)
  const claude = join(home, '.claude')
  await mkdir(claude)
  const trusted = JSON.stringify({ projects: { [root]: { hasTrustDialogAccepted: true } } })
  await writeFile(join(claude, '.claude.json'), trusted)
  // Bash liest im Login die systemweite PATH-Vorgabe vor dem eigenen Profil.
  await writeFile(join(home, '.bash_profile'), 'export PATH="$HOME/bin:$PATH"\n')
  const env = {
    HOME: home,
    PATH: bin + ':/usr/bin:/bin',
    SHELL: '/bin/bash',
    LANG: 'C.UTF-8',
    XDG_CONFIG_HOME: join(home, 'config'),
    XDG_CACHE_HOME: join(home, 'cache'),
    CLAUDE_CONFIG_DIR: claude
  }
  return env
}

function readyEvent(line) {
  if (!line.trim()) return false
  console.log(line)
  const value = JSON.parse(line)
  assert.equal(value.version, 1)
  return value.event === 'ready'
}

async function measureAndInterrupt(child) {
  const lines = createInterface({ input: child.stdout })
  let ready = false
  for await (const line of lines) {
    if (!readyEvent(line) || ready) continue
    ready = true
    await delay(5000)
    const status = await readFile('/proc/' + child.pid + '/status', 'utf8')
    const memory = /^VmRSS:\s+(\d+) kB/m.exec(status)
    assert.ok(memory)
    console.log('Hauptprozess ohne Sessions, RSS in KiB:', memory[1])
    child.kill('SIGINT')
  }
  return ready
}

async function probe(home) {
  const root = join(home, 'projekt')
  execFileSync('git', ['init', '-q', root])
  execFileSync('git', [
    '-C',
    root,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.com',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'Test'
  ])
  const env = await environment(home, root)
  const child = spawn(electron, ['.', 'autopilot', root, '--json', '--ozone-platform=headless'], {
    env,
    stdio: ['ignore', 'pipe', 'inherit']
  })
  const closed = once(child, 'close')
  const timeout = setTimeout(() => child.kill('SIGKILL'), 60000)
  try {
    const ready = await measureAndInterrupt(child)
    const [code, signal] = await closed
    assert.ok(ready, 'Kein Start ohne Display')
    assert.equal(signal, null)
    assert.equal(code, 0)
    const calls = await readFile(join(env.CLAUDE_CONFIG_DIR, 'fake-calls.jsonl'), 'utf8')
    assert.match(calls, /"agents"/)
    assert.doesNotMatch(calls, /"--bg"/)
  } finally {
    clearTimeout(timeout)
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await closed
  }
}

const home = await mkdtemp(join(tmpdir(), 'minimap-ohne-fenster-'))
try {
  await probe(home)
} finally {
  await rm(home, { recursive: true, force: true })
}
