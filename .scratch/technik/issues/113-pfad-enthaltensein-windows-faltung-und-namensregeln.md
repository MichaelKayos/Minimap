# 113: Pfad-Enthaltensein: Windows-Faltung, fehlende Zeilen, Namensregeln

**What to build:** `containsPath` faltet unter Windows mit `toLowerCase`. NTFS nutzt eine eigene Tabelle, sodass etwa `K` (U+212A) und `k` als gleich gelten, obwohl es zwei Ordner sind: dieselbe Art Lücke wie NFC/NFD in `54`. Dazu fehlen Zeilen in der Tabelle, und Namen aus dem Explorer werden nicht geprüft.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.2. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `src/shared/path-containment.ts:38`: nur ASCII falten (A bis Z) oder die Identität der Vorfahren vergleichen (Gerät und Inode bzw. Datei-ID). Ein Ordner mit eingeschalteter Groß-/Kleinschreibung wird nicht behandelt; festhalten, was gilt.
- macOS ist heute exakt in der Schreibung: für die Sicherheit richtig, aber `cwdMatches` kann Sessions verfehlen. Prüfen und entscheiden.
- Neue Zeilen in `path-containment.json`: `\\.\`, `\\?\Volume{…}`, Punkt oder Leerzeichen am Ende, `:` im Namen (Datenstrom), 8.3-Namen, bloßes `C:`, Trenner am Ende, `//` unter POSIX.
- Namensregeln in `resolve` für alle Einträge, nicht nur für Pfade des Boards (`shared/workflow/paths.ts:5-8`): kein `:` unter Windows, keine reservierten Namen, kein Punkt oder Leerzeichen am Ende. Sonst legt das Speichern von `a.md:x` unter Windows einen alternativen Datenstrom an.
- `O_NOFOLLOW` ist unter Windows `?? 0` (`read.ts:34`, `text-files.ts:81`): Der Schutz der letzten Komponente gilt nur unter POSIX. Unter `## Comments` festhalten, was unter Windows stattdessen schützt, oder ergänzen.

## Abnahmekriterien

- [ ] Die Tabelle enthält die genannten Zeilen, und die Tests sind grün.
- [ ] Test: `K` (U+212A) und `k` gelten unter `win32` nicht als derselbe Ordner.
- [ ] Test: Ein Eintrag mit `:`, einem reservierten Namen oder Punkt am Ende wird unter `win32` abgewiesen.
- [ ] Was unter Windows nicht geprüft werden konnte, steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.2.
