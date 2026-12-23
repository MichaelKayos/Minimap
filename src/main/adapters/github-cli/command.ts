import { execFile } from 'node:child_process'
import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'
import { promisify } from 'node:util'
export type GitHubCall = (args: string[]) => Promise<unknown>
// Nur feste Installationsorte. Das Projekt ist weder Suchpfad noch Arbeitsordner der CLI.
function executable() {
  const paths = ['/usr/local/bin/gh', '/opt/homebrew/bin/gh', '/usr/bin/gh']
  const programFiles = process.env['ProgramFiles']
  if (sep === '\\')
    return programFiles && /^[a-z]:\\/i.test(programFiles) ? join(programFiles, 'GitHub CLI', 'gh.exe') : undefined
  return paths.find((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
}
function cliEnvironment() {
  const env: NodeJS.ProcessEnv = {
    GH_PROMPT_DISABLED: '1',
    GH_NO_UPDATE_NOTIFIER: '1',
    GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
    GH_ACCESSIBLE_PROMPTER: '0',
    GH_HOST: 'github.com'
  }
  for (const name of [
    'SystemRoot',
    'WINDIR',
    'HOME',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'XDG_CONFIG_HOME',
    'GH_CONFIG_DIR',
    'LANG',
    'TMPDIR',
    'TEMP',
    'TMP',
    'DBUS_SESSION_BUS_ADDRESS',
    'XDG_RUNTIME_DIR'
  ])
    env[name] = process.env[name]

  return env
}

export const systemGh: GitHubCall = async (args) => {
  try {
    const path = executable()
    if (!path) return
    const env = cliEnvironment()
    const { stdout } = await promisify(execFile)(path, args, {
      cwd: homedir(),
      windowsHide: true,
      env,
      timeout: 25000,
      maxBuffer: 2 * 1024 * 1024,
      encoding: 'utf8'
    })
    if (args[0] === 'auth') return true
    const value: unknown = JSON.parse(stdout)
    return value
  } catch {
    return undefined
  }
}
