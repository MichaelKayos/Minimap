/** Merkt sich in einer JSON-Datei je Umgebung die Wahl aus dem Dialog. */
import { efforts, models, permissionModes, type NewSessionChoices } from '../shared/new-session'
import { resolveFolder } from './folders'
import { asObject, readJsonFile, writeJsonFile } from './json-file'

/** Nach dem Pfad der Umgebung. */
const readAll = (file: string): Record<string, unknown> => asObject(readJsonFile(file))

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
export function rememberedChoices(file: string, environmentPath: string): NewSessionChoices {
  const choices = toChoices(readAll(file)[environmentPath])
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
  file: string,
  environmentPath: string,
  choices: NewSessionChoices
): void {
  const next = toChoices(choices)
  if (next.permissionMode === 'bypassPermissions') {
    next.permissionMode = rememberedChoices(file, environmentPath).permissionMode
  }
  writeJsonFile(file, { ...readAll(file), [environmentPath]: next })
}

/** „Zurücksetzen“ im Dialog: Ab jetzt gilt überall wieder „Standard“ (U10). */
export function forgetChoices(file: string, environmentPath: string): void {
  const all = readAll(file)
  if (!(environmentPath in all)) return
  const { [environmentPath]: _forgotten, ...rest } = all
  writeJsonFile(file, rest)
}

/**
 * Womit Schnellstart und Dialog beginnen. Fehlt der gemerkte Startordner
 * inzwischen, gilt die Umgebung.
 */
export async function startChoices(file: string, environmentPath: string): Promise<NewSessionChoices> {
  const choices = rememberedChoices(file, environmentPath)
  const folderExists = await resolveFolder(environmentPath, choices.folder)
  return folderExists ? choices : { ...choices, folder: '' }
}
