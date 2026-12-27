/**
 * Für welche Ordner die Kontoauswahl eines Projekts gilt (mehrere-konten/18, D19): für den Ordner selbst, alles darin,
 * die Worktrees, die Minimap daneben anlegt (`<Ordner>.worktrees`), und jeden anderen Worktree des Projekts, wo immer er
 * liegt (mehrere-konten/21, D23), auch wenn einer davon als eigene Umgebung offen ist. Gelten mehrere, lässt nur zu, was
 * alle zulassen. Rein, damit Start und Oberfläche dasselbe sagen.
 */
import { containsPath, samePath, type PathPlatform } from '../path-containment'
import type { AccountDefaults } from '../provider-settings'

type Choice = NonNullable<AccountDefaults['folderAccounts']>
/**
 * Alle gespeicherten Ordner stehen mit ihrem echten Pfad da (so öffnet Minimap ein Projekt). Verglichen wird darum nur
 * Text: Ein Projekt auf einem Laufwerk, das nicht antwortet, hält kein anderes auf.
 */
export type ProjectChoices = readonly (readonly [folder: string, choice: AccountDefaults['folderAccounts']])[]
/** Der Platz eines Ordners im Hauptprojekt; `undefined`: Worktree eines unbekannten Projekts. */
interface Places {
  counterpart(path: string): string | undefined
}
/** `unknown`: Zu welchem Projekt ein Worktree gehört, lässt sich nicht feststellen; dann gilt kein Konto (D24). */
export type FoundChoice = Choice | 'unknown' | undefined

const covers = (folder: string, path: string, platform: PathPlatform) =>
  containsPath(folder, path, platform) || containsPath(`${folder}.worktrees`, path, platform)

/** Die Ordner, an denen eine Auswahl für `path` gelten kann; `undefined`: nicht feststellbar. */
function placesOf(choices: ProjectChoices, path: string, platform: PathPlatform, places: Places) {
  const there = places.counterpart(path)
  if (there !== undefined) return there === path ? [path] : [path, there]
  // Nennt schon der Pfad ein Projekt mit Auswahl, ist es bekannt.
  return choices.some(([folder]) => covers(folder, path, platform)) ? [path] : undefined
}

/** Die Konten, die an allen genannten Orten gelten; `undefined`: keine Auswahl, also alle. */
export function choiceAt(
  choices: ProjectChoices,
  paths: readonly string[],
  platform: PathPlatform,
  places: Places,
  counts: (folder: string) => boolean = () => true
): FoundChoice {
  // Ohne Auswahl gibt es nichts zu schützen: Dann liest Minimap auch keine Git-Dateien.
  if (!choices.length) return undefined
  const all: string[] = []
  for (const path of paths) {
    const found = placesOf(choices, path, platform, places)
    if (!found) return 'unknown'
    all.push(...found)
  }
  const applies = (folder: string) => all.some((path) => covers(folder, path, platform))
  return choices
    .filter(([folder]) => counts(folder) && applies(folder))
    .map(([, choice]) => choice)
    .reduce<Choice | undefined>(
      (chosen, next) => (chosen && next ? chosen.filter((id) => next.includes(id)) : (next ?? chosen)),
      undefined
    )
}

/** Was andere Ordner für diesen vorgeben, ohne seine eigene Auswahl: Hier lässt es sich nicht ändern. */
export const inheritedChoice = (
  choices: ProjectChoices,
  root: string,
  platform: PathPlatform,
  places: Places
): FoundChoice => choiceAt(choices, [root], platform, places, (folder) => !samePath(folder, root, platform))

/** Das Standardkonto, das ein Worktree vom selben Ordner im Hauptprojekt übernimmt (D23); sonst nichts. */
export function inheritedDefault<T>(
  defaults: readonly (readonly [folder: string, account: T])[],
  root: string,
  platform: PathPlatform,
  places: Places
): T | undefined {
  if (!defaults.length) return undefined
  const there = places.counterpart(root)
  if (there === undefined || samePath(there, root, platform)) return undefined
  return defaults.find(([folder]) => samePath(folder, there, platform))?.[1]
}
