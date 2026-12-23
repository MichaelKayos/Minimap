---
stage: verify
---

# 28: Entwicklungsmetriken aus GitHub und Git erfassen

**What to build:** `npm run metriken` und ein wöchentlicher Workflow messen Durchlaufzeiten, CI, Ausfälle von main, Releases, Defekte und Coverage je Woche.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `npm run metriken` schreibt JSON und Markdown mit einer Spalte je Woche und ändert nichts auf GitHub.
- [x] Jede Metrik hat in `docs/metriken.md` Definition und Grenze; nicht Messbares steht mit Grund im Bericht.
- [x] Der Workflow ist für montags und von Hand eingerichtet, nur mit Leserechten.
- [x] `checks.yml` legt auf main die Coverage als Artefakt ab, und der Bericht ist darauf eingerichtet.

## Comments

### 22.12.2026: gebaut, zwei Kriterien erst nach dem Merge prüfbar

Commit 5298a54e8, PR #326: `npm run check:fast` und `npm run quality:change` ohne neuen Befund, `CI grün` bestanden ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51115065745)). `npm run metriken` lief gegen das echte Repository (132 gemergte PRs). E2E lokal nicht gefahren, die App ist unverändert; die Linux-E2E der CI ist grün.

Offen, weil es den Workflow auf `main` und einen Lauf auf `main` braucht:

- Workflow „Entwicklungsmetriken“ einmal von Hand starten.
- Artefakt `metriken-coverage` nach dem ersten Lauf auf `main` prüfen, dann die Coverage im Bericht. Lokal geprüft ist nur die Zusammenfassung einer echten `coverage-final.json`.

Bekannte Grenzen der Metriken: `docs/metriken.md`.

### 22.12.2026: Kriterien angepasst, ins Nachprüfen

Entscheidung des Nutzers: Die Prüfung auf `main` ist ein eigenes Ticket ([30](30-entwicklungsmetriken-nach-dem-merge-pruefen.md)). Die Kriterien 3 und 4 verlangen darum hier nur die Einrichtung. Gelaufen sind der Workflow und das Herunterladen der Coverage noch nicht.
