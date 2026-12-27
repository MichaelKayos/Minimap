---
stage: backlog
---
# 39: Kern-Tests ohne Inbox-Fakes

**What to build:** Die Tests des Kerns, die heute die Inbox als Beispiel oder über ihre Fakes nutzen und deshalb in der Probe „Entfernen“ für `inbox` geduldet sind, laufen ohne die Inbox: mit einer Probe-Erweiterung oder einem Fake der Fähigkeit statt der Inbox. Danach braucht der Eintrag `inbox` in `scripts/quality/plugin-removal.json` keine Duldung mehr. Folgeticket aus dem Review der Pläne vom 18. Dezember 2026 (Entscheidung 13 des Nutzers).

**Type:** task

**Blocked by:** 27

**Status:** ready-for-agent

Plan: [22](22-probe-entfernen-automatisiert.md) (Probe „Entfernen“, Schlüssel `except` mit `followUp: "39"`), [26](26-faehigkeiten-statt-einzel-haken.md) und [27](27-pruef-domaene-des-workflows-von-der-inbox-loesen.md) (Fähigkeiten `message-delivery`, `agent-directory`, `review-threads`), Fakes unter `tests/fakes/`.

Nicht Teil des Laufs der Stufen 8 bis 11 (Stufe 12).

## Entscheidungen

1. Umfang sind genau die Einträge mit `followUp: "39"` im Eintrag `inbox` von `scripts/quality/plugin-removal.json`, so wie 22 sie bei der Inventur festlegt (etwa 28 Testdateien). Keine Liste in diesem Ticket, damit sie nicht veraltet.
2. Ein Test, der wirklich die Inbox prüft, zieht in ihre Liste `files` (er fällt mit ihr weg). Ein Test des Kerns, der die Inbox nur als Beispiel nutzt, bekommt eine Probe-Erweiterung aus `tests/fakes/` oder einen Fake der Fähigkeit (26, 27) und importiert nichts mehr aus der Inbox.
3. Es gilt die Testregel aus dem Nachtrag der Spec: In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt. Ausnahme: der Umzug eines Tests in die Liste `files` der Inbox (Datei unverändert verschoben).

## Abnahmekriterien

- [ ] Im Eintrag `inbox` von `scripts/quality/plugin-removal.json` steht kein `except` mit `followUp: "39"` mehr. Prüfweg: Grep nach `"followUp": "39"` in `scripts/quality/plugin-removal.json` ohne Treffer.
- [ ] Die Probe „Entfernen“ ist für `inbox` grün, ohne geduldete fremde Datei außerhalb von `src/`. Prüfweg: `npm run probe:remove -- inbox`, Ausgabe ohne „geduldet“.
- [ ] Kein Test außerhalb der Liste `files` der Inbox importiert aus `src/**/agent-inbox/**`, `src/**/plugins/inbox/**` oder einem Fake der Inbox unter `tests/fakes/`. Prüfweg: Grep, Ergebnis im Kommentar.
- [ ] Die Testregel hält. Prüfweg: `git diff <base> -U0 --diff-filter=MD -- tests/ | grep -E '^-[^-].*\bexpect\('` ohne Treffer, außer für Dateien, die unverändert in die Liste `files` der Inbox gezogen sind.
- [ ] `loadInbox` in `tests/unit/renderer/src/components/frame/EnvironmentView.testutil.ts` lädt die Seite Inbox nicht mehr über `import.meta.glob` (Notbehelf aus 22). Die Tests von `EnvironmentView`, die eine Seite vorab laden, nehmen eine Seite des Kerns oder die Probe-Erweiterung. Prüfweg: Grep nach `import.meta.glob` in der Datei ohne Treffer.
- [ ] `npm run check` und `npm run quality:change` ohne Befund.

## Comments

2026-12-18: Angelegt nach dem Review der Pläne 19 und 22–35 (Entscheidung 13 des Nutzers). Plan folgt, wenn 27 umgesetzt ist.

2026-12-21, Abgleich auf fa5c27469 (PR #289): nicht umgesetzt, nichts abgehakt, `stage` unverändert. In `scripts/quality/plugin-removal.json` stehen weiter 30 Einträge mit `"followUp": "39"`. Die Probe `inbox` ist rot (CI-Lauf 50871030690, „geduldet bis 39: 30 Dateien“, dazu bricht `tests/unit/renderer/src/components/workflow/ReviewChat.return.test.ts`). `EnvironmentView.testutil.ts:67` nutzt noch `import.meta.glob`. Alle sechs Kriterien bleiben offen.
