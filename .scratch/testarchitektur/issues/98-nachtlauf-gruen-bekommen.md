---
stage: verify
---

# 98: Nachtlauf grün bekommen

**What to build:** Jeder heute rote Fall des Nachtlaufs ist behoben, in Quarantäne mit Ticket oder als erledigt geschlossen; danach bedeutet Rot wieder etwas.

**Type:** task

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md)

**Anforderungen:** A9

Am 23.12.2026 sind 23 Issues mit dem Label `nachtlauf` offen: Rauchtest im Browser, E2E unter Windows, Probe „Entfernen“ für fünf Erweiterungen, „Plattform-Tests (windows)“ und Einzelfälle. macOS-Jobs brachen zuletzt nach 15 Minuten ab. `npm run nachtlauf:tickets` übernimmt die Issues als Tickets.

## Abnahmekriterien

- [x] Zu jedem offenen Issue `nachtlauf` gibt es ein Ticket oder einen Grund zum Schließen
  - Prüfung: review · Liste unter Comments · manual
- [x] Warum macOS-Jobs nach 15 Minuten abbrachen, steht im Ticket
  - Prüfung: standard · Lauf-ID und Ursache · manual
- [ ] Drei Nachtläufe hintereinander sind grün oder rot nur wegen Fällen in Quarantäne
  - Prüfung: standard · drei Lauf-IDs · manual

## Comments

### Stand 2026-12-23

Letzte Läufe: E2E 51275308653 und Flakes 51289839017 rot, Prüfungen 51266419208 grün.

| Issue | Fall | Stand |
| --- | --- | --- |
| 320 | `native-overview`: Agenten- und Terminal-Session teilen | Test suchte den entfernten Knopf `test-path` (cli-aufrufe/10) und „Aktuelle Anordnung“ (app-rahmen/93); behoben |
| 283 | `native-chat`: Tastatur | Ticket 93; Test angepasst, Ursache vermutet |
| 127 | Shell übersteht das Neuladen (Windows) | Aufräumen traf eine startende Shell; behoben. Vorher lokal 4 von 6 Durchgängen rot (3 mit dieser Meldung, einer ohne erfasste Meldung), danach 10 von 10 grün |
| 316 | Rauchtest im Browser (macOS) | Folge von 320 und 283; im nächsten Nachtlauf prüfen |
| 299 | Wenn das Anhängen scheitert | nicht in den letzten Läufen; Ticket 90 |
| 270, 254, 251, 158, 128 | Einzelfälle | nicht in den letzten Läufen; Tickets 92, 84, 83, 81, 82 |
| 309 bis 314 | Plattform-Tests (windows), Probe „Entfernen“ | Prüfungen vom 23.12. grün; am 23.12. geschlossen |
| 293, 294, 318, 319, 321, 322, 323 | Einzelfälle und Sammelissue | nicht in den letzten Läufen; am 23.12. geschlossen |

- Noch in keinem Nachtlauf, aber auf `main` immer rot: zwei Fälle in `smoke.web.mjs`, die die mit app-rahmen/92 entfallene „Detailansicht“ suchten. Auf den losen Tab umgestellt.
- Browsersuite lokal in Chromium: 83 von 88 grün vor dieser Umstellung; die zwei Smoke-Fälle danach grün, drei `clickdummy-static`-Fälle brauchen den statischen Build, den ich lokal nicht gebaut habe.
- macOS nach 15 Minuten: „macOS / Testbuild“ bekam in dem Lauf nie einen Runner zugewiesen (Name des Runners leer) und wurde abgebrochen. Ursache ist die Warteschlange von GitHub, nicht der Test.

**2026-12-23.** Ins Nachprüfen: Offen sind drei Nachtläufe hintereinander. Der Nachtlauf auf dem Branch (Lauf 51435464039) hatte unter Linux und Windows keinen roten Fall, unter macOS zwei.

Neu gesehen, Lauf 51435464039, Versuch 6, „macOS / Electron (3/3)“ (80 von 82 bestanden): `interview-fuehren.e2e.mjs` und `persona-anlegen.e2e.mjs` scheitern nach dem Neustart der App mit `TimeoutError: locator.click: Timeout 30000ms exceeded`, weil „Idee ausarbeiten“ und „Research“ in der Seitenleiste nie erscheinen. Einzeln wiederholt waren beide grün. Die Issues 245 und 247 nennen dieselben Fälle mit einem anderen Fehler (App-Start unter Windows).

Ursache, nachgestellt: Nach dem Neustart steht kurz ein vorläufiger Tab „Sessions“ vorn, mit offener Seitenleiste. Holt die App dann das Studio zurück, klappt es sie unter 1440 px ein. `restartAndOpenProject` (`tests/e2e/support/nordlicht.mjs`) hielt schon den vorläufigen Tab für bereit; `sidebarTab` sah die Leiste offen und klickte nicht. Behoben: Der Helfer wartet, bis wieder der Tab vorn steht, der vor dem Neustart vorn stand. Beleg: Mit um 3 Sekunden verzögertem `app.layout` scheiterten ohne die Änderung beide Fälle mit derselben Meldung, mit ihr bestanden beide.

Zweite Stelle, Lauf 51519455307, Versuch 3, „macOS / Weitere Electron-Stufen“: `real/studio-entwurf.e2e.mjs` öffnet das Projekt selbst wieder und lief in dieselbe Lücke. Behoben und ebenso nachgestellt. Mit der ersten Änderung waren in diesem Lauf alle drei Teile der macOS-E2E grün.

Danach war der volle Nachtlauf von Hand (Lauf 51531420682, `2d3850994`) auf allen drei Systemen grün, zwei macOS-Jobs erst im zweiten Versuch, vorher ohne Runner. Er zählt nicht zu den drei geplanten Nachtläufen.
