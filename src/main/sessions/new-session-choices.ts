import type { AbsolutePath } from '../../shared/brands'
import type { NewSessionChoices } from '../../shared/new-session'
import { resolveFolder } from '../environment'
import { toChoices, type SessionChoices } from '../ports/session-choices'
import type { EnvironmentFiles } from '../ports/environment-files'
export { toChoices }

/** Ohne gemerkten Eintrag steht überall „Standard“; `full` liest sie nie, die Datei lässt sich von Hand ändern. */
export function rememberedChoices(data: SessionChoices, environmentPath: AbsolutePath): NewSessionChoices {
  const read = data.load(environmentPath)
  const { profile, ...choices } = 'reason' in read ? toChoices(undefined) : read.value
  return profile && profile !== 'full' ? { ...choices, profile } : choices
}

/**
 * `full` gilt nur für den einen Start (bei Claude wie bei Gemini, Q11). Gemerkt bleibt dann das Profil von vorher,
 * sonst fiele der Schnellstart auf „Standard“ zurück.
 */
export function rememberChoices(data: SessionChoices, environmentPath: AbsolutePath, choices: NewSessionChoices) {
  if (choices.profile !== 'full') return data.save(environmentPath, toChoices(choices))
  const previous = data.load(environmentPath)
  if ('reason' in previous) return previous
  const kept = previous.value.profile === 'full' ? undefined : previous.value.profile
  return data.save(environmentPath, toChoices({ ...choices, profile: kept }))
}

/** „Zurücksetzen“ im Dialog: Ab jetzt gilt überall wieder „Standard“ (U10). */
export function forgetChoices(data: SessionChoices, environmentPath: AbsolutePath) {
  return data.save(environmentPath, undefined)
}

/**
 * Womit Schnellstart und Dialog beginnen. Fehlt der gemerkte Startordner
 * inzwischen, gilt die Umgebung.
 */
export async function startChoices(
  data: SessionChoices,
  files: EnvironmentFiles,
  environmentPath: AbsolutePath
): Promise<NewSessionChoices> {
  const choices = rememberedChoices(data, environmentPath)
  const folderExists = await resolveFolder(files, environmentPath, choices.folder)
  return folderExists ? choices : { ...choices, folder: '' }
}
