---
stage: verify
---
# 04: Eigener Ribbon-Bereich und Ressourcen

**What to build:** Der Systemmonitor bekommt einen eigenen Knopf im Ribbon mit seiner Seite als Übersicht, zeigt oben den Arbeitsspeicher des Rechners (gesamt, belegt) und was Minimap belegt, und verliert den Weg „← Sessions“ im Kopf.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [spec.md](../spec.md). Wunsch des Nutzers vom 18. Dezember 2026: der Systemmonitor als „first class citizen“.

## Abnahmekriterien

- [x] Ribbon-Bereich `monitor` der Kern-Erweiterung (Symbol „monitor“, am Ende des Ribbons): Klick öffnet die Seite, die Seite ist seine Übersicht; „Gehe zu“ hat den Befehl `go-monitor`. Menü „Diagnose → Systemmonitor“ und Strg+Umschalt+J bleiben.
- [x] Die Seitenleiste des Bereichs zeigt die Abschnitte der Seite (Minimap, Terminals, Nicht von Minimap); ein Eintrag rollt zu seinem Abschnitt. Keine Werte und kein Zähler im Ribbon: gemessen wird weiter nur, solange die Seite sichtbar ist (Q28).
- [x] Oben die Ressourcen als Wort: RAM gesamt, RAM belegt mit Anteil, RAM Minimap (Summe aller Prozesse von Minimap und seiner Terminals), CPU Minimap. Nennt das System den Arbeitsspeicher nicht, steht „nicht verfügbar“. Keine Farbe, keine Schwelle (Q27). Ersetzt die Zeile „Zusammen: …“.
- [x] Belegt ist, was nicht verfügbar ist: Windows und Linux über `os.freemem()` (Linux `MemAvailable`), macOS zählt Dateien im Zwischenspeicher und löschbaren Speicher als verfügbar (`process.getSystemMemoryInfo()`), wie die Aktivitätsanzeige.
- [x] Kein Knopf „← Sessions“ mehr im Kopf der Seite; Zurück (Verlauf) schließt die Seite weiter und beendet das Abo.

## Comments

2026-12-18: Umgesetzt im Branch `worktree-systemmonitor-ribbon`. Lokal `check:fast`: Typecheck und ESLint ohne Befund außer dem fehlenden `fast-check` im geteilten `node_modules` (vorbestehend); 12346 Tests bestanden, 10 rot, alle ohne Bezug und einzeln grün (Zeitüberschreitungen unter Last, `EPERM` beim Symlink unter Windows, `EnvironmentView.keys/ribbon` laufen auch auf `main` lokal in den Hook-Timeout). `quality:change`: der eine neue Doppelblock behoben (`use-shown-build.ts`). Offen: CI-Lauf, E2E `--affected`, Live-Prüfung mit `npm run live`. Kriterien darum noch nicht abgehakt.

2026-12-19: CI grün auf 4d7d39915 (Lauf 50433103140, `checks.yml`, mit main zusammengeführt): Format, Typen, ESLint, Unit-Tests, fallow, Build und E2E Linux der betroffenen Specs. Davor rot (Lauf 50388633973): `process.platform` im Adapter (jetzt `system` aus `hostParts`) und `leiste-anpassen` zählte 9 statt 10 Knöpfe. Nicht live in der App gesehen; macOS-Wert für belegten RAM nur mit Unit-Test geprüft.
