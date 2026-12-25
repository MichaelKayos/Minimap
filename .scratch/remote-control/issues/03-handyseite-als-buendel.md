---
stage: verify
---

# 03: Handyseite als Vue-Bündel

**What to build:** Die Handyseite kommt als gebautes Vue-Bündel mit Tokens, Texten und Komponenten der App und kann alles, was die heutige Seite kann.

**Type:** task

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 6

**Anforderungen:** A1, A3

## Hinweise zum Bau

- Entwurf: `prototype/ausbau/`, Zustand `sessions` und `chat`. Listen, die erst spätere Tickets füllen (PRs, Neue Session), noch nicht zeigen.
- Heute: `src/main/adapters/remote-control/` (`page.ts`, `phone-controls.ts`, `index.ts`).
- Zuschnitt: eigener Vite-Bau nach `out/phone` nach `electron-vite build`, kein zweiter Renderer-Eingang (der Bericht `index` des Einstiegsbudgets würde mehrdeutig). Ort `src/renderer/src/phone/`, eigene Zone in `.fallowrc.jsonc`. Entwicklungs- und E2E-Lauf brauchen den Bau auch.
- Der Server liefert nur eine feste Liste gebauter Dateien. Die Richtlinie braucht zusätzlich `style-src 'self'` und `font-src 'self'`; `'unsafe-inline'` fällt möglichst weg.
- `MarkdownView` greift bei Links und entfernten Bildern auf `window.minimap` und Stores zu. Auf dem Handy darf davon nichts werfen oder nachladen.
- Das Zugangstoken liegt heute in `localStorage` des Handys; ESLint verbietet das im Renderer, die Ausnahme braucht eine Begründung.

## Abnahmekriterien

- [x] Koppeln, Sessionliste, Chat, Freigaben, Rückfragen und Terminaltasten gehen wie vorher.
  - Prüfung: critical · jeder heutige Ablauf hat einen Test an der neuen Seite · manual
  - Beleg: test · tests/unit/renderer/src/phone/PhoneApp.test.ts („tauscht den Code aus dem QR-Code gegen einen Zugang und merkt ihn“, „gruppiert nach Status und zählt am Reiter, wer dich braucht“, „zeigt die Nachrichten und schickt einen Auftrag an den gezeigten Stand“, „erteilt eine Freigabe erst nach der Rückfrage“, „beantwortet eine Frage %s“, „sendet Tasten; Enter und Strg+C erst nach der Rückfrage“) · 19248692c
  - Beleg: test · tests/e2e/jobs/18-vom-handy-weiterarbeiten/session-vom-handy-starten.e2e.mjs („Die Session vom Handy antwortet dort und steht am Rechner; ohne Kopplung zeigt das Handy nichts mehr“) · 19248692c
- [x] Die Seite lädt im gepackten Programm und im Entwicklungsmodus vom lokalen Server, ohne Zugriff ins Internet.
  - Prüfung: standard · Start aus dem Paket und aus dem Dev-Lauf · manual
  - Beleg: manuell · AppImage aus dem Test-Build (Lauf 51627749865) und `npm run dev` unter Linux in einem Netz ohne Internet gestartet: Seite, Skript, Stile, Manifest und Symbol 200 vom lokalen Server, `/sessions` ohne Anmeldung 401 · d436ca3fc
- [x] Die Inhaltsrichtlinie der Seite wird nicht gelockert: kein Inline-Skript, kein eval.
  - Prüfung: critical · Test der Antwort-Header · manual
  - Beleg: test · tests/unit/main/adapters/remote-control/page-files.test.ts („antwortet immer mit genau dieser Inhaltsrichtlinie: ohne Skript und Stil in der Seite, ohne eval“) · 19248692c
- [x] Bei 320 px Breite ist nichts abgeschnitten, Tippziele sind mindestens 44 px hoch.
  - Prüfung: standard · Bilder bei 320 und 390 px · manual
  - Beleg: manuell · Bilder jeder Ansicht bei 320, 390 und 1000 px durchgesehen; Tippziele mit mindestens 44 px in `src/renderer/src/phone/` · 19248692c
- [x] `page.ts` und seine Hilfen sind entfernt.
  - Prüfung: standard · kein toter Code laut fallow · manual
  - Beleg: befehl · `quality:static` und „Coverage und fallow“ ohne Befund, Prüfungen, Lauf 51623072847 · 19248692c

## Comments

- Gebaut in Welle 1 (2a82aeeca, f4c902fc7, 0df6e1c36, 79c9cc366), Prüfung am Ende. Offen: Start aus dem Paket, echtes Handy, WebKit.
- Start der gebauten App (`npm run build`, `--test-remote-control`, eigenes Netz): Seite, Skript, Stile, Manifest 200 mit der erwarteten Richtlinie, `/sessions` ohne Anmeldung 401. Der Start aus dem Paket (asar) steht noch aus.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Der Start aus dem Paket fehlt noch, darum bleibt das Ticket in dieser Spalte. Lokal scheiterte der Paketbau an den verknüpften `node_modules`.
- 2026-12-24: Start aus dem Linux-Paket und aus dem Dev-Lauf nachgeholt, alle Kriterien belegt. Unter macOS und Windows prüft die Paketprüfung, dass die Handyseite im Paket liegt; aufgerufen wurde sie dort nicht.
