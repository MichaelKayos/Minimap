import { stat } from 'node:fs/promises'
import { win32 } from 'node:path'
import type { ProviderInstance } from '../../ports/provider-instance'
import { findBinary } from './process'

type Settings = () => { enabled: boolean; file?: string }
type Resolve = (file?: string) => Promise<{ value: string } | { reason: 'incompatible' | 'not-installed' }>
type Direct = Extract<NonNullable<ProviderInstance['terminal']>, { strategy: 'direct' }>

/** Die PTY-Probe gilt bisher nur für Windows x64. Keine Batchdatei und keine Auflösung relativ zum Projekt. */
export async function resolveCodex(platform: string, file?: string): ReturnType<Resolve> {
  if (platform !== 'win32' || process.arch !== 'x64') return { reason: 'incompatible' }
  const path = file ?? (await findBinary())
  if (!path) return { reason: 'not-installed' }
  if (!win32.isAbsolute(path) || win32.basename(path).toLowerCase() !== 'codex.exe') return { reason: 'incompatible' }
  const regular = await stat(path).then(
    (info) => info.isFile(),
    () => false
  )
  return regular ? { value: path } : { reason: 'not-installed' }
}

/** Interaktive CLI mit der Umgebung des Systemterminals. Keine Einstellungen des nativen Servers übernehmen. */
export function codexTerminal(settings: Settings, resolve: Resolve, environment: () => NodeJS.ProcessEnv): Direct {
  const disabled = { reason: 'unavailable' } as const
  async function executable() {
    const before = settings()
    if (!before.enabled) return disabled
    const result = await resolve(before.file)
    const after = settings()
    return after.enabled && before.file === after.file ? result : disabled
  }
  return {
    strategy: 'direct',
    async availability() {
      const result = await executable()
      return 'reason' in result ? result : { value: { models: [] } }
    },
    async launch(_cwd, options, prompt = '') {
      if (options.model || options.effort || prompt.includes('\0')) return { reason: 'invalid' }
      const result = await executable()
      if ('reason' in result) return result
      return {
        value: { file: result.value, args: prompt ? ['--', prompt] : [], env: environment(), startMarker: null }
      }
    }
  }
}
