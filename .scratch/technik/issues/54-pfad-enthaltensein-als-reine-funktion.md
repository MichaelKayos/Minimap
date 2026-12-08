# 54: Pfad-Enthaltensein als reine Funktion mit Plattform-Tabellen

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

- [ ] Tabellengetriebener Test liest `path-containment.json`: Laufwerksbuchstabe groß/klein, UNC, `\\?\`, `..`, Namen wie `..foo`, anderes Laufwerk, NFC/NFD je Plattform. Die Datei enthält nur JSON-Werte, damit ein späterer Rust-Test sie liest.
- [ ] `folders.test.ts` prüft `isInside` mit echten Ordnern und Links in einem Temp-Ordner, darunter der NFC/NFD-Fall unter Linux.
- [ ] Der Abgleich der Sessions nutzt `cwdMatches`; die vorhandenen Tests zu Sessions bleiben grün.
- [ ] `npm run check` grün.

## Comments
