import { draftRevision, savedOptions, type DraftAccess, type SavedDraft } from '../../src/shared/sessions/native-draft'
import { narrowerAccess } from '../../src/shared/sessions/native-values'

type Options = Parameters<typeof savedOptions>[0]
/** Ein leerer Entwurf, wie das Chatfeld ihn sichert; ohne `access` ist gewählt, was in `options` steht. */
export function draftChosen(
  options: Options,
  access: DraftAccess | undefined = narrowerAccess(options, options)
): SavedDraft {
  return { ...draftPreset(options), revision: draftRevision('r', access) }
}
/** Derselbe Entwurf, ohne dass der Nutzer einen Zugriff gewählt hat. */
export const draftPreset = (options: Options): SavedDraft => ({
  ...{ text: '', quote: '', references: [], items: [] },
  options: savedOptions(options),
  revision: draftRevision('r', undefined)
})
/** Aus einer Fassung, die die Wahl nicht festhielt. */
export const draftBefore = (options: Options): SavedDraft => ({ ...draftPreset(options), revision: 'alt' })
