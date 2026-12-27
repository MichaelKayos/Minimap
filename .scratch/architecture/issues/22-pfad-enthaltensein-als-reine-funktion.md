---
stage: verify
---

# 22: Pfad-Enthaltensein als reine Funktion mit Plattform-Tabellen

**Früher:** `technik/54`

**What to build:** Die Prüfung „liegt dieser Pfad in der Umgebung“ wird eine reine Funktion in `src/shared` mit der Plattform als Parameter und einer JSON-Tabelle als Test. Sie trennt die Sicherheitsprüfung vom nachsichtigen Abgleich eines Session-Ordners, die heute beide `isInside` nutzen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D6. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `src/shared/path-containment.ts`: `containsPath(root, candidate, platform: 'posix' | 'darwin' | 'win32'): boolean` für kanonische Pfade. posix: exakt. darwin: NFC. win32: `/` und `\`, Groß-/Kleinschreibung gefaltet, Laufwerksbuchstabe, UNC, `\\?\`-Präfix entfernt.
- `cwdMatches(environment, cwd, platform): boolean`: der nachsichtige Abgleich mit NFC-Faltung für `sessions/session-list.ts:97` und `sessions/index.ts:145`. Keine Sicherheitsprüfung.
- `folders.isInside` (`src/main/folders.ts:30-34`) ruft `containsPath` mit der Plattform des Prozesses. `compose.ts` wird dafür nicht angefasst.
- **Verhaltensänderung (Sicherheit):** Unter Linux und Windows gelten NFC und NFD nicht mehr als derselbe Ordner. Heute zählt ein Link in der Umgebung, der auf den Nachbarordner mit der anderen Normalisierung zeigt, als „innen“.

## Dateien

- `src/shared/path-containment.ts` (+ Test)
- `src/shared/fixtures/path-containment.json`
- `src/main/folders.ts`, neu `src/main/folders.test.ts`
- `src/main/sessions/session-list.ts`, `src/main/sessions/index.ts`

## Risiken

- Sessions, deren `cwd` anders normalisiert ist als der Ordner (macOS), müssen weiter zur Umgebung gehören: dafür ist `cwdMatches` da, mit eigenen Fällen in der Tabelle.

## Abnahmekriterien

- [x] Tabellengetriebener Test liest `path-containment.json`: Laufwerksbuchstabe groß/klein, UNC, `\\?\`, `..`, Namen wie `..foo`, anderes Laufwerk, NFC/NFD je Plattform. Die Datei enthält nur JSON-Werte, damit ein späterer Rust-Test sie liest.
- [x] `folders.test.ts` prüft `isInside` mit echten Ordnern und Links in einem Temp-Ordner, darunter der NFC/NFD-Fall unter Linux.
- [x] Der Abgleich der Sessions nutzt `cwdMatches`; die vorhandenen Tests zu Sessions bleiben grün.
- [x] `npm run check` grün.

## Comments

- Umgesetzt. `containsPath` und `cwdMatches` in `src/shared/path-containment.ts`, dazu `pathPlatformFor(id)`. `npm run check` grün (3703 Tests).
- Aufrufer: Die Sicherheitsprüfungen gehen weiter über `folders.isInside`, das jetzt `containsPath` ruft: `folders.resolveFolder`, `explorer/canvas-file.ts`, `explorer/save.ts`, `explorer/entries.ts`, `explorer/delete.ts`, `workflow/read.ts`, `workflow/write.ts`. Den Arbeitsordner einer Session gleichen `sessions/session-list.ts` (`sessionsInside`) und `sessions/index.ts` (`cwdInEnvironment`) mit `cwdMatches` ab.
- Plattform des Prozesses: `process.platform` ist per Lint nur in `src/main/adapters/platform/index.ts` erlaubt, und das Plattform-Objekt kommt nur aus `compose.ts`. Darum exportiert `adapters/platform/index.ts` zusätzlich `pathPlatform` (aus `pathPlatformFor(process.platform)`); `folders.ts` und die beiden Session-Module importieren diesen Wert. `compose.ts` bleibt unberührt. Die Datei steht nicht in der Liste des Tickets.
- `containsPath` normalisiert `.` und `..` selbst (wie vorher `path.relative`) und lehnt relative Pfade ab. Vorher löste `relative` sie gegen das Arbeitsverzeichnis des Prozesses auf; alle Aufrufer übergeben absolute Pfade.
- Windows: Groß-/Kleinschreibung wird wie bei `path.win32.relative` mit `toLowerCase` gefaltet, nicht mit der Großschreib-Tabelle von NTFS. Gerätepfade (`\\.\`) gelten als nicht absolut. Die Windows- und macOS-Fälle sind nur über die Tabelle geprüft, nicht auf echten Systemen.
- Geänderter Test außerhalb der Liste: `src/main/explorer/entries.test.ts` erwartete, dass NFD und NFC überall gleich zählen. Er prüft jetzt das neue Verhalten (gleich nur unter macOS).
- Der NFC/NFD-Fall mit echten Ordnern und Links in `folders.test.ts` läuft nur unter Linux (macOS legt den zweiten Ordner nicht an).
