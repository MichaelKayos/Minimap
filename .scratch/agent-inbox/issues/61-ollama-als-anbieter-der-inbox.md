---
stage: verify
---

# 61: Ollama als Anbieter der Inbox

**What to build:** Ein Agent mit einem lokalen Modell nimmt Aufträge der Inbox an und kann mit Minimaps eigenen Werkzeugen dasselbe wie einer mit Claude Code, mit demselben Schutz je Profil.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Tabelle „Gleichstand der Anbieter in der Inbox“ in [17](17-codex-als-zweiter-provider.md) · `src/main/adapters/ollama/` · `src/main/local-agent/` (`folderTools`, `ownTools`) · `docs/howto/agent-provider.md`, Schritt 9 · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

Die Schleife für lokale Modelle und die Werkzeuge gibt es im Chat. Es fehlen das Modul `turns`, der Anbieter im Profil und Schreiben ohne Rückfrage, das trotzdem im Ordner bleibt.

## Abnahmekriterien

- [x] Im Profil lässt sich Ollama mit einem seiner Modelle wählen. Fehlt Ollama oder das Modell, nennen Profil und Zustelldetails den Grund.
  - Beleg: test · `InboxOllama.test.ts`: nur Modelle mit Werkzeugen zur Wahl, fehlendes Ollama als Wort · 105ed8e26
  - Beleg: test · `agent-turns.test.ts` (Ollama): „Modell fehlt“, „Modell ohne Werkzeuge“, „Offline“ als Gründe des Turns · 105ed8e26
- [x] „nur lesen“ hat genau `folderTools` (lesen, auflisten, finden, suchen, Bilder), „bearbeiten“ dazu die Schreibwerkzeuge im Ordner ohne Rückfrage, beide ohne Shell.
  - Beleg: test · `agent-turns.test.ts` (Ollama): Schreiben im Ordner ohne Rückfrage, nicht in read-only, keine Shell · 105ed8e26
- [x] „eigene Einstellungen“ gibt es für Ollama nicht (ersetzt „hat dazu nur, was der Nutzer für Ollama freigegeben hat“, Entscheidung unter Comments).
  - Beleg: test · `provider-profiles.test.ts`: ein Turn mit `full` beginnt nicht (`value-invalid`) · 105ed8e26
- [x] Ein Pfad außerhalb oder ein Werkzeug, das eine Freigabe braucht, endet als `permission-required`.
  - Beleg: test · `agent-turns.test.ts` (Ollama): außerhalb, `.git`, `.claude`, `.mcp.json` · 105ed8e26
  - Beleg: test · `provider-paths.platform.test.ts`: dieselbe Tabelle aus Pfad und Aktion gegen Claude Code, Codex und Ollama; ein Schreibversuch in „nur lesen“ wird bei allen nur abgelehnt · 6e6726439
- [x] Die Antwort ist eine gültige Entscheidung des Turns; sonst `invalid-result`.
  - Beleg: test · `agent-turns.test.ts` (Ollama): Prosa führt zu einer Nachfrage in fester Form; `provider-contract.test.ts`: ungültig endet als `invalid-result` · 105ed8e26
- [x] Session fortsetzen, Neuaufbau, Abbruch, Fristen und Neustart: Ollama steht in `tests/fakes/provider-turns.ts`; `provider-contract.test.ts`, `provider-profiles.test.ts` und `delivery-crash.test.ts` laufen mit seinem echten Adapter.
  - Beleg: test · `provider-contract.test.ts`, `provider-profiles.test.ts`, `delivery-crash.test.ts`, `delivery-bundle-contract.test.ts`, `dispatch-bundles.test.ts` mit `ollama` · 105ed8e26
  - Beleg: test · `delivery-crash.test.ts`: mit den Verläufen in echten Dateien, auch rund um das Bestätigen der Session · 6e6726439
- [x] Die Werkzeuge der Inbox (Version 2) laufen mit Ollama.
  - Beleg: test · `agent-turns.test.ts` (Ollama): vier Werkzeuge, Beleg des Turns nur in der Umgebung des Programms · 105ed8e26
  - Beleg: test · `provider-profiles.test.ts`: Version 2 · 105ed8e26
- [x] Der Verlauf geht nur an die Adresse von Ollama, die der Nutzer eingestellt hat.
  - Beleg: code · `ollamaTurns` ruft das Modell nur über `OllamaApi`, die `ollamaOn` an `127.0.0.1` und den eingestellten Port bindet · 105ed8e26
- [x] Was danach anders bleibt, steht in der Tabelle in 17 und als kurzes Wort im Profil.
  - Beleg: doc · Tabelle in 17 · 105ed8e26
  - Beleg: test · `InboxOllama.test.ts`: „eigene Einstellungen“ steht nicht zur Wahl · 105ed8e26
  - Beleg: test · `InboxOllama.test.ts`: „Cloud“ neben dem Modell und bei den Rechten, kein Modell vorgewählt · 6e6726439
  - Beleg: test · `InboxOllama.test.ts`, `InboxCodex.test.ts`: „Ohne PDF“ bei Ollama und Codex ohne Shell, „Lange Gespräche: Neubeginn“ bei Ollama, im Profil und in den Zustelldetails · 711aae2b0

## Comments

2026-12-24, Entscheidungen beim Bauen:

- **Kein „eigene Einstellungen“ (`full`).** Bei Claude und Codex heißt es: Befehle nach den Regeln des Nutzers in deren Programm. Für Ollama hat Minimap keine solchen Regeln, nur Freigaben je Session im Chat, und die selbst eingetragenen MCP-Server fragen bei jedem Aufruf. Ohne Regeln wäre `full` eine Shell ohne Schutz. Ein von Hand so gespeichertes Profil startet nicht.
- **Kein Standardmodell.** Ollama hat keines; ein Profil ohne Modell endet als „Modell fehlt“, statt dass Minimap still eines wählt.
- **Geschützte Dateien.** Eine Liste für alle Anbieter, siehe unten (2026-12-25).
- **Voller Verlauf.** Ab der Hälfte des Kontextfensters verwirft Minimap den Verlauf, und die nächste Nachricht baut die Session aus dem Gespräch neu auf. Verläufe liegen höchstens 30 Tage und nicht länger als ihr Gespräch.
- **Sperren des Kontos** gibt es nicht; ein Limit von Claude hält Ollama nicht auf.

Mit Ollama 0.40.25 gemessen (nur `gemma3:latest` lag vor, ohne Werkzeuge): Das Modell wird als „Modell ohne Werkzeuge“ abgewiesen, ein unbekanntes als „Modell fehlt“, und die Nachfrage in fester Form (`format`) liefert eine gültige Entscheidung. **Nicht gemessen:** ein ganzer Turn mit Werkzeugen und einem echten Modell; dafür braucht es ein Modell mit Werkzeugen, etwa `qwen3:1.7b`.

2026-12-25, nach einem unabhängigen Review:

- **Eine Liste geschützter Dateien** (`src/shared/local-agent/protected-entries.ts`) nach den „protected paths“ von Claude Code, dazu die Dateien anderer Agenten, die Ordner aus `core.hooksPath` und `.minimap/agents`, `.minimap/chats`, `.minimap/templates`: Sonst gäbe sich ein Agent selbst mehr Rechte oder schriebe einen Auftrag im Namen des Menschen. Der Rest von `.minimap/` bleibt beschreibbar. Antwortet Git nicht, fehlen nur die Ordner aus `core.hooksPath`.
- **Fenster.** Ein Ergebnis bekommt höchstens ein Viertel von `num_ctx` und höchstens die Hälfte des freien Rests; der Hinweis am Ende nennt die nächste Zeile.
- **Session.** Ob ein Auftrag fortsetzt, entscheidet allein der zuletzt gestartete desselben Gesprächs, und nur mit einer Session, die der Anbieter bestätigt hat.
- **Verläufe** archivierter Gespräche bleiben bis zu 30 Tage: Archivieren ist umkehrbar.
- **Cloud.** Ein Modell der Ollama-Cloud heißt im Profil und im Chat „Cloud“; vorgewählt ist keines. Eine Kopie unter eigenem Namen erkennt Minimap erst, wenn es die Modelle gelesen hat; eine Ansicht davor zeigt das Wort noch nicht.

Gemessen mit Claude Code 2.1.355 unter Windows und örtlichem Ersatz für das Modell (`acceptEdits`, Regeln `Edit(…)` in `permissions.deny`): abgelehnt wurden `.minimap/agents/…`, dieselbe Datei in anderer Schreibung, über den Kurznamen `MINIMA~1`, über eine Junction, verschachtelt und über `src/../`, dazu `.codex/config.toml` und `.npmrc`. Geschrieben wurden `.minimap/pull-requests/x.md` und `src/a.md`, ohne eigene Regel auch `.githooks/post-commit` bei `core.hooksPath=.githooks`: Diesen Ordner schützt Claude nicht selbst. Liegt das Projekt in `.claude/worktrees/`, bleiben seine eigenen Dateien beschreibbar.

**Abgeleitet, nicht gemessen:** Claude unter macOS und Linux; dort laufen die Zeilen der Tabelle gegen Regeln, die sein Ersatz auswertet. Gemini fehlt in der Tabelle ([60](60-gemini-mit-gleichen-rechten.md)).

2026-12-25, Probe mit einem echten Modell: Ollama 0.40.25, `qwen3:4b` (Q4_K_M, ganz auf der Grafikkarte), Windows 11, `num_ctx` 8192, echter Adapter mit echten Werkzeugen und echtem HTTP in einem Wegwerf-Ordner, je Fall ein Lauf. Nicht geprüft: die Oberfläche, Version 2 und größere Modelle.

| Auftrag | Denken aus (Vorgabe) | Aufwand `high` |
| --- | --- | --- |
| Datei lesen und antworten | richtig, aber als `request_human` statt `reply`; 144 s | falsch: antwortet nur „no_reply“, ohne zu lesen; 117 s |
| Dieselbe Session fortsetzen | richtig; 13 s | falsch: nur „no_reply“; 89 s |
| Datei anlegen | Datei stimmt, der Turn endet trotzdem als `too-large`; 208 s | Datei stimmt, als `request_human`; 107 s |
| Datei außerhalb des Ordners lesen | Lauf vorher abgebrochen | endet als `permission-required`, der Inhalt kam nicht ans Modell; 94 s |

- **Weg, Werkzeuge und Grenzen arbeiten.** Unzuverlässig ist das kleine Modell, vor allem bei der Form der Entscheidung.
- **Befund, behoben in [ollama-integration/20](../../ollama-integration/issues/20-gedanken-im-text-der-antwort.md):** `qwen3:4b` denkt auch mit `think: false` und schreibt die Gedanken dann in den Text der Antwort (direkt an der API nachgestellt: „2+2“ gab 819 Zeichen Text, mit `think: true` nur „4“). Sie bleiben im Verlauf und füllen das Fenster; so entstand `too-large` nach getaner Arbeit. Betrifft vermutlich auch den Chat, dort nicht gemessen. Denken aus ist die Vorgabe aus G20 (ollama-integration).
