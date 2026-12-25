// Die Umgebung für Läufe von `minimap autopilot` ohne Fenster: ein eigenes HOME mit nachgebautem Claude, das dem Ordner
// vertraut, und ein frisches Git-Projekt ohne Tickets. Kein Lauf berührt ein echtes Profil oder echte Sessions.
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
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

/** Legt das Projekt unter `home` an und gibt seinen Ordner und die Umgebung des Prozesses zurück. */
export async function autopilotProject(home) {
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
  return { root, env: await environment(home, root) }
}
