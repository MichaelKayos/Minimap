---
stage: verify
---
# 04: Migration und Startvorlagen

**What to build:** Ohne Repo- und lokale Vorlagen nutzt Minimap einen eingebauten Satz (Herkunft „Vorgabe“) aus sechs Startvorlagen und drei Vorlagen aus den bisherigen Prompts; der Reiter „Vorlagen“ legt ihn als Dateien an.

**Type:** task

**Blocked by:** 02, 03

**Status:** claimed

## Abnahmekriterien

- [x] Gibt es weder Repo- noch lokale Vorlagen, gilt ein eingebauter Satz mit Herkunft „Vorgabe“ in der Sprache der App (de/en): Neue Session (Standard für `feature-session`), Grilling (`/grilling`), Umsetzen (`/tdd`, Zielspalte Nachprüfen), Review (`/code-review`), Bug-Diagnose (`/diagnosing-bugs`, Standard für `bug-ticket` und `new-bug`), Recherche (`/research`), dazu Ticket bearbeiten (Standard für `ticket` und `new-ticket`), Feature klären (Standard für `new-feature`) und Feature testen.
- [x] Ticket bearbeiten, Feature klären und Feature testen übernehmen den Text aus `prompt`, `featurePrompt` und `boardPrompt` der Workflow-Konfiguration, wenn dort einer steht.
- [x] Bietet keine Datei-Vorlage einen Einstieg an, gilt dafür die eingebaute Vorgabe; kein Einstieg bleibt ohne Vorlage.
- [x] Eine Funktion legt den eingebauten Satz als Dateien an, wahlweise in `.minimap/templates/` oder lokal; vorhandene Dateien bleiben unangetastet. Danach werden `prompt`, `featurePrompt` und `boardPrompt` nicht mehr gelesen und nicht mehr in `workflow.json` geschrieben.
- [x] Tests decken den eingebauten Satz, die Übernahme der alten Prompts, die Vorgabe für leere Einstiege und das Anlegen ab.

## Comments

Umgesetzt und geprüft (`npm run typecheck`, `npm run lint`, `npm test` laufen durch, 1494 bestanden, 14 übersprungen). Neue Tests: `src/shared/workflow/builtin-templates.test.ts` (neun Vorlagen in beiden Sprachen, Standard und Einstiege je Einstieg, Zielspalte, Übernahme der alten Prompts, Fallback für leere Einstiege), `src/main/workflow/templates.test.ts` (Plan schreibt nichts, Anlegen, kein Überschreiben, Verweis aus dem Ordner hinaus, Verweis als Datei), `src/main/workflow/workflow.test.ts` (Schlüssel fehlen mit `withPrompts: false`).

Entscheidungen:
- `builtinTemplates(language, source, adoptPrompts = true)` in `src/shared/workflow/builtin-templates.ts`; Namen und Beschreibungen im Katalog (`workflow.templates.builtin`), die Texte in der Datei (gehen an `claude`, Ausnahme im Wächter für feste Texte).
- Alte Schlüssel: Der Renderer-Store nimmt `prompt`, `featurePrompt`, `boardPrompt` nur als Quelle des eingebauten Satzes, solange es keine Datei-Vorlage gibt. `repoConfigText`/`writeRepoConfig` lassen die Schlüssel weg (`withPrompts: false`), sobald es Datei-Vorlagen gibt (Repo oder lokal); das prüft die Route beim Speichern. Beim Anlegen des Satzes übernimmt dieser die alten Prompts immer, auch wenn schon andere Dateien da sind, damit eigene Prompts nicht verloren gehen. Der Pfad zum Starten der Session liest `config.prompt` & Co. weiter (Ticket 05 stellt um); fehlen die Schlüssel in der Repo-Datei, gilt dort bis dahin die Vorgabe der Sprache.
- `{{ticket}}` gilt jetzt auch beim Ticket (Pfad, wie `{{datei}}`), damit Grilling und Recherche für Tickets und Features denselben Text nutzen können. Ticket 05 muss es beim Füllen von Ticket-Einstiegen beibehalten.
- Anlegen: `planBuiltinTemplates` / `seedBuiltinTemplates` in `src/main/workflow/templates.ts`, IPC `workflow.planTemplates` / `workflow.seedTemplates`, Store `seedTemplates(origin)` / `planTemplates(origin)`. Je Vorlage `create` oder `skip` mit Grund `exists`, `refused`, `failed`.
- „Umsetzen“ hat Einstiege `ticket` und `new-ticket`; „Review“ nur `ticket`; Bug-Tickets bekommen nur „Bug-Diagnose“ (wie in der Spezifikation). Grilling und Recherche haben keine Zielspalte.

Nicht geprüft: nichts davon in der laufenden App zu sehen (keine Oberfläche); Verweis-Tests laufen nur, wenn das System Junctions anlegen darf (unter Windows ja, Datei-Symlinks teils übersprungen). Ob `claude` einen Prompt mit `/skill` am Anfang als Befehl ausführt, ist offen (Ticket 05).
