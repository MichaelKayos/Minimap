/** Merkt sich in einer JSON-Datei je Umgebung die Wahl aus dem Dialog. */
import { efforts, models, permissionModes, type NewSessionChoices } from '../../shared/new-session'
import { resolveFolder } from '../environment/folders'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Nach dem Pfad der Umgebung. */
const readAll = (data: AppData): Record<string, unknown> => asObject(data.read(APP_FILES.newSession))

const oneOf = <T extends string>(allowed: readonly T[], value: unknown): T | undefined =>
  allowed.find((candidate) => candidate === value)

/** Übernimmt nur, was der Dialog auch anbietet. */
export function toChoices(value: unknown): NewSessionChoices {
  const entry = (value ?? {}) as Partial<Record<keyof NewSessionChoices, unknown>>
  return {
    folder: typeof entry.folder === 'string' ? entry.folder : '',
    model: oneOf(models, entry.model),
    effort: oneOf(efforts, entry.effort),
    permissionMode: oneOf(permissionModes, entry.permissionMode)
  }
}

/** Ohne gemerkten Eintrag steht überall „Standard“. */
export function rememberedChoices(data: AppData, environmentPath: string): NewSessionChoices {
  const choices = toChoices(readAll(data)[environmentPath])
  // Auch beim Lesen: Die Datei lässt sich von Hand ändern.
  return choices.permissionMode === 'bypassPermissions'
    ? { ...choices, permissionMode: undefined }
    : choices
}

/**
 * `bypassPermissions` gilt nur für den einen Start. Gemerkt bleibt dann der
 * Modus von vorher, sonst fiele der Schnellstart auf „Standard“ zurück.
 */
export function rememberChoices(
  data: AppData,
  environmentPath: string,
  choices: NewSessionChoices
): void {
  const next = toChoices(choices)
  if (next.permissionMode === 'bypassPermissions') {
    next.permissionMode = rememberedChoices(data, environmentPath).permissionMode
  }
  data.setKey(APP_FILES.newSession, environmentPath, next)
}

/** „Zurücksetzen“ im Dialog: Ab jetzt gilt überall wieder „Standard“ (U10). */
export function forgetChoices(data: AppData, environmentPath: string): void {
  if (!(environmentPath in readAll(data))) return
  data.setKey(APP_FILES.newSession, environmentPath, undefined)
}

/**
 * Womit Schnellstart und Dialog beginnen. Fehlt der gemerkte Startordner
 * inzwischen, gilt die Umgebung.
 */
export async function startChoices(data: AppData, files: EnvironmentFiles, environmentPath: string): Promise<NewSessionChoices> {
  const choices = rememberedChoices(data, environmentPath)
  const folderExists = await resolveFolder(files, environmentPath, choices.folder)
  return folderExists ? choices : { ...choices, folder: '' }
}
