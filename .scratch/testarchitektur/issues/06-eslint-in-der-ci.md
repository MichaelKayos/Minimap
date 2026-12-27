# 06: ESLint in der CI: Cache und Speicher nach dem Umzug der Typregeln

**What to build:** Messen, ob der Job „ESLint (Linux)“ mit `--cache` richtig und schneller läuft, seit oxlint die typbasierten Regeln prüft, und die widersprüchliche Speicherangabe auflösen.

**Type:** research

**Status:** needs-triage

## Befund

- `.github/workflows/checks.yml:87-88`: „Kein `--cache`: Die Regeln sind typbasiert, ein Cache sähe Änderungen an Typen in anderen Dateien nicht.“ Laut `eslint.config.js:659-667` prüft oxlint die typbasierten Regeln; ESLint braucht Typen nur noch für `minimap/pty-handle-control` in `src/main/**`.
- `.github/workflows/checks.yml:102-104` setzt `NODE_OPTIONS=--max-old-space-size=4096`, „ESLint erreicht … die 2-GiB-Grenze“; `package.json:30` startet ESLint selbst mit `--max-old-space-size=6144`, das die Angabe aus `NODE_OPTIONS` übersteuert.
- Warum es stört: ESLint ist laut Kommentar mit gut 5 Minuten einer der längsten Linux-Jobs; die Gründe für die heutige Form sind veraltet, und lokal wie in der CI gilt ein anderer Speicher, als die Datei sagt.

## Abnahmekriterien

- [ ] Gemessen: Laufzeit und Spitzenspeicher von `npm run lint:eslint` ohne und mit `--cache` (kalt und warm), Werte unter `## Comments`.
  - Prüfung: standard · Zahlen mit Rechner und Datum vorhanden · manual
- [ ] Geklärt, ob ein Cache die Regel `minimap/pty-handle-control` bei Änderungen an Typen in anderen Dateien verfehlen kann; Antwort mit Beleg unter `## Comments`.
  - Prüfung: standard · Beleg (Probe oder Doku von ESLint) vorhanden · manual
- [ ] Ein Folgeticket (task) mit der Empfehlung für Cache und eine einzige Speicherangabe ist angelegt.
  - Prüfung: standard · Ticket vorhanden · manual

## Comments
