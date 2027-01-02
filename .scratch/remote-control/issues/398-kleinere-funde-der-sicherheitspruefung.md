---
stage: verify
---

# 398: Kleinere Funde der Sicherheitsprüfung zu 368

**What to build:** Ein Gerät sieht nur, was seine Projekte und Rechte jetzt erlauben, und die Geräteliste nennt jede gemerkte Erlaubnis.

**Type:** bug

**Status:** needs-triage

Verwandt: 368 (Erlaubnisse am Server), 369 (ein Weg für App und Server), 370 (Dateien mit Zugangsdaten)

## Befund

Gemeldet von der Nachprüfung der Cloud auf `ecb54f3015`; von der Umsetzung noch nicht nachgestellt. Nach dem Merge von #372, vor 0.1.0.

## Abnahmekriterien

- [x] Berichte aus einem geschlossenen Ordner sind für kein Gerät sichtbar (`pages.ts`). Dieser Punkt zuerst, er zeigt Inhalte.
  - Prüfung: critical · Test mit geschlossenem Ordner, für App und Server · standard
  - Beleg: Der heutige Code sperrt sie schon, jetzt belegt für Liste, Seite, Datei, Ticket und Chat, auch wenn der Ordner während des Lesens schließt: `tests/unit/main/remote-control/pages.test.ts`. App und Server nutzen denselben Zusammenbau
- [x] Bestätigt ein zweites Gerät „Alles erlauben“, steht die Erlaubnis bei ihm: Es zählt, wer zuletzt bestätigt hat.
  - Prüfung: critical · Test mit zwei Geräten und Entzug · standard
  - Beleg: `tests/unit/main/remote-control/left-allowances.test.ts`
- [x] Nach einem Entzug gibt Minimap kein schon fertiges Ergebnis der Sessionliste mehr heraus, heute rund 3 s lang.
  - Prüfung: critical · Test mit Entzug direkt nach dem Lesen · standard
  - Beleg: `tests/unit/main/adapters/remote-control/slow-reads.test.ts`, auch bei Entzug während des Lesens

## Comments

- 29.12.2026, Umsetzung: Auf Wunsch der Projektleitung angelegt.
- 29.12.2026, Projektleitung: Zwei Funde aus der Nachprüfung der Cloud (`ecb54f3015` bis `811857b4c6`), beide P3:
  - `src/main/agent-api/device-terminal-client.ts:14`: Beim Entzug mitten im Senden meldet das Tor `access-revoked`, nur `no-access` wird zu `forbidden`. Das Handy bekommt `gone` statt des richtigen Grundes.
  - Fällt der Entzug zwischen Einfügen und Enter, bleibt der Text im Terminal stehen. Vertretbar; ein Satz dazu genügt.
- 29.12.2026, Projektleitung: Zwei weitere P3 der Cloud aus der Nachprüfung zu 369 (`888e2f6b2e`):
  - `src/main/ipc/routes/native.ts:67`: Beim abgelehnten Start den Autostart der Freigabe auslassen.
  - `src/main/sessions/sessions.ts:346`: CLI-Sessions in einem Ordner, den nur ein Client-Token öffnete, stehen in keiner Liste am Handy. Dort soll `chosenEnvironments` zählen, sonst kann ein Client eine Session vor dem Handy verbergen.
- 29.12.2026, Projektleitung: Drei P3 der Cloud zu 374 und 379 (`4820cc7763`):
  - `use-recent.ts:26-48`: Meldet der Rechner „gibt es nicht“, bleibt der Eintrag liegen und erscheint beim nächsten Öffnen kurz wieder.
  - `PageList.vue`: „Berichte erlauben“ ist nur ohne Verbindung gesperrt, nicht bis zur neuen Antwort.
  - `OpenPage.vue` und Berichtsliste: Scheitert das Neuladen, steht der alte Stand ohne Hinweis da.
- 29.12.2026, Projektleitung: Aus der Prüfung der Cloud zu 373 hierher verschoben: Hat ein Pull Request mehr als 3000 Dateien, steht heute „nicht verfügbar“ da. Das klingt nach einer Störung; stattdessen den wahren Grund nennen.
- 01.01.2027, Projektleitung und Umsetzung: Kriterium zu Erlaubnissen aus der Zeit vor 368 gestrichen. Sie nennen kein Gerät und sind von denen am Rechner nicht zu unterscheiden; zurücknehmen lassen sie sich im Chat. Beim zweiten Gerät zählt, wer zuletzt bestätigt hat, ohne neues Dateiformat.
- 01.01.2027, Umsetzung: Aus den Kommentaren gebaut: Entzug mitten im Senden heißt am Handy „nicht erlaubt“; ein abgelehnter Serverstart beginnt keine Freigabe; Sessions in einem Ordner, den nur ein Client-Token öffnete, stehen am Handy; „Berichte erlauben“ ist bis zur neuen Antwort gesperrt, und ein alter Stand trägt einen Hinweis. Der liegen gebliebene Eintrag in `use-recent.ts` war schon behoben. Offen: der wahre Grund bei mehr als 3000 Dateien. Er braucht ein neues Feld am Pull Request und damit eine neue Fassung der Agenten-API.
- 01.01.2027, Umsetzung: Unabhängige Sicherheitsprüfung ohne P0 und P1. Behoben: Auch nach dem Schließen eines Projekts ist nichts schon Fertiges daraus mehr abholbar; „Berichte erlauben“ bleibt gesperrt, wenn ein späteres Laden scheitert. Bekannt: Ist „Beim Start von Minimap aktivieren“ an und scheitert `minimap serve --remote` an einem verschwundenen Ordner oder der lokalen Tür, beginnt die eingestellte Freigabe, bis der Server endet.
