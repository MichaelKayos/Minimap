---
stage: verify
---

# 10: Freigabe mit Kriterien

**What to build:** Der Reiter „Freigabe“ der Seite eines Releases zeigt die Freigabekriterien mit Stand: mit Ticket kommt er von dort, ohne Ticket hakt man von Hand ab; Kriterien lassen sich hinzufügen und entfernen, jede Änderung nach dem Diff.

Plan: [Releases](../spec.md) · Entscheidungen D8, D18, D23; Festlegungen 3, 10. Clickdummy: Reiter „Freigabe“ in `ReleaseSeite.vue` (Zustand `#freigabe`).

**Anforderungen:** A6

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Wartet auf 08 nur wegen der gemeinsamen Seite eines Releases.

## Abnahmekriterien

- [x] Eine reine Funktion in `src/shared/` gibt je Kriterium den Stand: mit Ticket „erfüllt“, wenn es erledigt ist, sonst seinen Stand wie im Umfang, „nicht gefunden“ für ein Ticket, das es nicht gibt; ohne Ticket `done`, fehlend offen (Festlegung 10).
  - Prüfung: standard · Unit-Tests je Fall · manual
  - Beleg: test · tests/unit/shared/releases/criteria.test.ts › Stand je Kriterium › %s · 64486a380
  - Beleg: test · tests/unit/shared/releases/criteria.test.ts › Stand je Kriterium › ein Eintrag der Datei ohne `ticket` und ohne `done` ist offen · 64486a380
- [x] Der Reiter listet die Kriterien mit Titel, Ticket-Bezug und Stand als Wort und nennt die Summe („5 von 7 erfüllt“); der Reiter trägt die Zahl der offenen.
  - Prüfung: standard · Komponententest mit erfüllten, laufenden, offenen und nicht gefundenen Kriterien · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Liste › nennt je Kriterium Titel, Ticket und Stand als Wort, die Summe und am Reiter die offenen · 64486a380
- [x] Ein Kriterium ohne Ticket lässt sich abhaken und wieder öffnen; geschrieben wird `done` erst nach dem Diff (D8). Ein Kriterium mit Ticket hat kein Kästchen.
  - Prüfung: standard · Komponententest hakt ab, sieht den Diff und einen Aufruf nur mit `criteria` · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Von Hand abhaken › schreibt `done` erst nach dem Diff, mit einem Aufruf nur mit `criteria` · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Von Hand abhaken › öffnet wieder; zurück auf dem gelesenen Stand gibt es nichts zu speichern · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Liste › nennt je Kriterium Titel, Ticket und Stand als Wort, die Summe und am Reiter die offenen · 64486a380
- [x] „Kriterium hinzufügen …“ fragt Titel und wahlweise ein Ticket (Suche über die Tickets des Ordners); ein Kriterium lässt sich entfernen; beides nach dem Diff.
  - Prüfung: standard · Komponententests für Hinzufügen mit und ohne Ticket und für Entfernen · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Hinzufügen und entfernen › fügt ein Kriterium ohne Ticket an · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Hinzufügen und entfernen › fügt ein Kriterium mit dem gesuchten Ticket an, auch einem erledigten · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Hinzufügen und entfernen › entfernt ein Kriterium nach dem Diff; der Fokus geht auf das nächste, zuletzt auf „Kriterium hinzufügen …“ · 64486a380
- [x] An einem veröffentlichten oder ungültigen Release ist die Liste nur zu lesen (D9).
  - Prüfung: standard · Komponententest ohne Kästchen und ohne „Kriterium hinzufügen …“ · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Nur lesen (D9) › %s: Stand ohne Kästchen und ohne Knöpfe · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseCriteria.test.ts › Nur lesen (D9) › eine Datei, die ungültig wird, zeigt nur ihren Grund, ohne Reiter, Kästchen und Hinzufügen · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] „Veröffentlichen …“ nennt die Summe der Freigabekriterien („2 von 5 Kriterien erfüllt“) und listet die nicht erfüllten mit Stand als Wort; es sperrt nicht, und ohne Kriterien steht nichts da (D29).
  - Prüfung: standard · Komponententest des Dialogs mit offenen, mit nur erfüllten und ohne Kriterien; Bild des Dialogs · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Die Freigabekriterien (D29) › nennt die Summe und nur die nicht erfüllten, je mit Ticket und Stand als Wort, nur zu lesen · f8a61044f
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Die Freigabekriterien (D29) › sperrt nicht: Mit offenen Kriterien wird genauso veröffentlicht · f8a61044f
  - Beleg: screenshot · ![Dialog Veröffentlichen mit offenen Freigabekriterien](assets/10-freigabe-mit-kriterien-3.png) · f8a61044f
- [x] Der Reiter ist in der echten App gegen den Clickdummy geprüft.
  - Prüfung: review · Screenshot unter `## Comments` · manual
  - Beleg: screenshot · ![Reiter Freigabe bei 1280 px](assets/10-freigabe-mit-kriterien-1.png) · 129982e1b
  - Beleg: screenshot · ![Reiter Freigabe bei 1030 px](assets/10-freigabe-mit-kriterien-2.png) · 129982e1b
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-24 · Geschnitten nach Runde 1 des Clickdummys (D14 bis D28); vom Nutzer zum Bau freigegeben („Alles Baubare“).
- 2026-12-25 · gebaut in Welle 8 (Commits 6152cc6b2, 868821069, 8a340d99f, 780600de4), Prüfung am Ende. Auf 780600de4 grün: `quality:change`, `check:push -- --voll`; `check:fast -- 60d64557c` grün auf 8a340d99f (danach nur ein Katalogtext), auf 780600de4 vier rote Tests in `ollama/loop.test.ts` und `agent-inbox/mcp.test.ts` (fremd, allein wiederholt grün). Live geprüft bei 1280 und 1030 px (abhaken, entfernen, hinzufügen, Diff, speichern), Bilder noch nicht im Ticket. Reiterleiste `ReleaseTabs` (Schlüssel, Text, Zahl der offenen), Dialogart `add-criterion`. Abweichungen vom Clickdummy: am Reiter die Zahl der offenen statt „5/7“; „Freigabe“ auch an abgeschlossenen Releases, nur zu lesen; je Kriterium ein Knopf zum Entfernen; Kennung vor dem Titel; „nicht gefunden“ mit Warnsymbol. Entscheidungen: ein Diff je Seite (Name, Datum, Status, Kriterien); abgesagt nur zu lesen; bei Änderung von außen bleiben fremde Änderungen an `criteria`; gleiches Kriterium nicht doppelt; Ticketsuche höchstens 50 Treffer. Zu wissen: von Hand geschriebene ungültige Einträge in `criteria` fallen beim Speichern weg (der Diff zeigt es). Offen: keine Journey, Bilder ins Ticket, CI.
- 2026-12-25 · Übrige Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“). Offen, wartet auf die Entscheidung des Nutzers: Kriterium 7 (der Reiter trägt die Zahl der offenen, der Clickdummy „5/7“).
- 2026-12-25 · Der Nutzer hat entschieden (D29, D31): Der Dialog „Veröffentlichen …“ nennt die Kriterien, ohne zu sperren (neues Kriterium); der Reiter trägt die Zahl der offenen, nicht „5/7“ wie im Clickdummy.
- 2026-12-25 · D29 gebaut (f8a61044f), beide offenen Kriterien belegt (CI-Lauf des Entwurfs „Entwurf grün“ auf 77966729a). Weitere Tests zu D29: „nennt nur die Summe, wenn alle erfüllt sind“, „schweigt ohne Kriterien“. Abweichungen vom Clickdummy: Zahl der offenen am Reiter (D31), „2 von 5 erfüllt“ als Summe, ein Knopf zum Entfernen je Zeile. Die Reiter „Freigabe“ und „Meldungen“ eines veröffentlichten Releases zeigen weiter den lebendigen Stand der Tickets; D30 betrifft nur den Fortschritt.
