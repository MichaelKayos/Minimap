---
stage: verify
---

# 168: Öffnungsgründe und Sichtbarkeit einer Umgebung im Kern zusammenführen

**What to build:** Ein EnvironmentService je Profil führt den Lebenszyklus einer Umgebung aus Fenster, Serverstart, Client-Zugriff und gebundener Arbeit zusammen. Der bestehende Auflöser erzeugt und beendet weiterhin die Fachdienste.

**Type:** task

**Status:** ready-for-agent

**Plan:** [EnvironmentService](../specs/environment-service.md) · [Zielarchitektur](../../../docs/architecture.md#zielarchitektur) · [PR #34](https://github.com/Luis85/Minimap-Fork/pull/34)

## Umfang

Zuständigkeit, Lebensdauer und Widerruf sind in [ADR 0073](../../../docs/adr/0073-environmentservice-je-profil.md) mit E418 bis E420 bestätigt. Die Öffnungswege aus agenten-zugriff/47 und den Auflöser aus agenten-zugriff/54 weiterverwenden. Einträge im Session-Register, die Laufzeit der Plugins, das Beenden des Kerns und Entscheidungen über Rechte bleiben bei ihren bisherigen Besitzern.

## Abnahmekriterien

- [x] Zwei gleichzeitige Öffnungen desselben realen Ordners, auch über einen Verweis, erzeugen genau einen Satz Quellen und Dienste. Zwei Worktrees mit verschiedenen realen Pfaden bleiben getrennt.
  - Prüfung: review · Fenster und Serverstart in beiden Reihenfolgen, zweite Freigabe desselben Halters ohne Wirkung. · manual
  - Beleg: test · Vitest environment-service und open-without-window.platform prüfen gleichzeitige Namen, beide Reihenfolgen, getrennte Wurzeln und idempotente Freigaben. · 9f2d0344a7
- [x] Beim Wechsel von einer reinen Client-Öffnung zu einer menschlichen Auswahl ändert sich nur die Sichtbarkeit. Ohne menschliche Auswahl erscheint der Ordner weder auf dem Gerät noch in der Wiederherstellung.
  - Prüfung: critical · Zwei Clients, ein Fenster und getrennte Profile prüfen. Ein vor Ende der Ordnerprüfung widerrufener Zugriff öffnet nichts. · manual
  - Beleg: test · Vitest environment-service, agent-api-wiring und serve-core.remote prüfen getrennte Profile, Widerruf während der Ordnerprüfung und menschliche Auswahl. · 9f2d0344a7
- [x] Nach dem letzten Fenster halten eine ausdrückliche Öffnung ohne Fenster und laufende umgebungsgebundene Arbeit die Umgebung jeweils unabhängig offen. Bei Widerruf endet der Zugriff sofort und nur der Öffnungsgrund dieses Clients entfällt. Andere Clients und angenommene Arbeit bleiben geschützt. Ein einfacher Lesezugriff hält die Umgebung nicht dauerhaft offen.
  - Prüfung: critical · Während einer laufenden Aufgabe Fenster schließen, Client widerrufen, Aufgabe beenden und Anzahl der verbliebenen Quellen prüfen. · manual
  - Beleg: test · Vitest serve-core.tokens, retained-work, folder-work und environment-service prüfen zwei Clients, letzte Freigabe mit laufender Arbeit, spätere Ruhe und kurzlebige Lesezugriffe. · 9f2d0344a7
- [x] Das letzte Ende bricht das Signal der alten Öffnung ab. Bei sofortigem Wiederöffnen bleiben neue Dienste und Beiträge von verspäteten Antworten oder Freigaben unberührt.
  - Prüfung: review · Zehn Wechsel mit laufendem Aufruf, aktiver Beobachtung und verspätetem Abbau. Danach Dienst- und Wächterbestand mit der Ausgangslage vergleichen. · manual
  - Beleg: test · Vitest environment-service prüft zehn Wechsel mit offenen Aufrufen und Abos. Alle elf Instanzen enden einmal, ohne die nächste Quelle zu beenden. · 9f2d0344a7
- [x] Öffner, Fensterregister und Auflöser führen keine zweite Liste der offenen Umgebungen. Die bisherigen Antworten für fehlende Umgebungen, deaktivierte Erweiterungen und fehlende Rechte bleiben erhalten.
  - Prüfung: review · Die fachlichen Tests des Öffners und Auflösers sowie die Serverproben für Ordner, Geräte und Plugins gemeinsam ausführen. · manual
  - Beleg: test · Vitest environment-services, extension-host-parts, serve-core.status und serve-core prüfen die Übergänge, Rechte und Plugin-Grenzen. Alle 335 Linux-E2E-Fälle bestanden. · 9f2d0344a7

## Comments

01.01.2027 · Entwurf auf `456b312106`. Die Tests unter `tests/unit/main/environment/` und `tests/unit/main/app/serve-core.*` bilden den Ausgangspunkt. Abnahmen für Wächter und Index bleiben in dateien/95 und 96. Rücknahme und Monitor bleiben in workflow-board/75 und 77. Die bisherigen Blocker gelten unverändert.


01.01.2027 · Umsetzung in [#34](https://github.com/Luis85/Minimap-Fork/pull/34). [Öffnungsgründe und Dienstlebenszeiten](../../../tests/unit/main/environment/environment-service.test.ts), [Abbruch der Arbeitsprüfung](../../../tests/unit/main/environment/retained-work.test.ts), [Ordnergrenzen](../../../tests/unit/main/quit/folder-work.test.ts) und [Widerruf über die CLI](../../../tests/unit/main/app/serve-core.tokens.test.ts) ergänzen die bisherigen Proben. Der erste lokale Lauf meldete `Test timed out in 5000ms` und `live: 1` vor Ende der neuen Arbeitsprüfung in `app/environment-services.test.ts`. Die Tests für den letzten Halter warten jetzt auf das Ende der Öffnung. Abnahme nach lokalem Prüflauf und grüner Entwurfs-CI.

01.01.2027 · [Erster Implementierungslauf](https://github.com/Luis85/Minimap-Fork/actions/runs/53165493651) auf `389c2778d2`. Format, Typen, oxlint, ESLint, Build, PTY und alle 335 Linux-E2E-Fälle bestanden. [Betroffene Unit-Tests](https://github.com/Luis85/Minimap-Fork/actions/runs/53165493651/job/164638338383) meldeten in fünf Fällen von `serve-core.test.ts` zum Beenden mit ungespeicherten Änderungen `expected "vi.fn()" to be called once, but got 0 times` bzw. `expected "vi.fn()" to be called 1 times, but got 0 times`. Die simulierte Seite stand im Fensterregister, ohne wie ein echtes Fenster `onEnvironmentOpen` zu melden. Die Probe meldet sie jetzt auch im Tray an. Lokal überschritt der Rastertest mit 20 Sessions während der Typprüfung die Grenze von 500 ms (1.612 ms). [In der CI bestand derselbe Test](https://github.com/Luis85/Minimap-Fork/actions/runs/53165493651/job/164638902340).

01.01.2027 · [Entwurf grün auf `9f2d0344a7`](https://github.com/Luis85/Minimap-Fork/actions/runs/53168698958). Die drei Unit-Läufe meldeten zusammen 12.182 bestandene und 13 übersprungene Tests. Alle 335 Linux-E2E-Fälle, Build, PTY, Format, Typen und statische Prüfungen bestanden. Lokal bestanden `npm run typecheck`, `check:push` im Modus für kleine Rechner und `quality:change -- --base feature/plugin-service` ohne gesicherten neuen Befund. Coverage war lokal geschätzt.

Lokale Gegenproben auf dem Vierkernrechner

- `check:fast` lief noch mit dem alten Fensterersatz an. Alle 46 Tests von `serve-core.test.ts` bestanden nach der Korrektur. Einzeln wiederholt bestanden 287 von 291 Tests aus den 13 betroffenen Dateien. Die drei Vue-Typprüfungen mit `Test timed out in 15000ms` bestanden mit 60 Sekunden. Der Pflicht-Check in `serve-core.checks.test.ts:333` meldete auf #33 und #34 `Timed out in waitFor!`. Er bestand in einer temporären Kopie mit zehn Sekunden Wartezeit.
- `node tests/e2e/run.mjs --affected=feature/plugin-service` ergab 331 von 335. Der Azure-Abbruch und das Beenden des Kerns bestanden einzeln mit einem Hilfsprozess zum Aufräumen beendeter Kindprozesse. Auch einzeln überschritt das Raster mit 20 Sessions die 500-ms-Grenze (#34 999 ms, #33 1.214 ms). Bei der Rückkehr zur Fortschrittsliste am Handy lag Schritt 60 auf beiden Zweigen außerhalb des sichtbaren Bereichs (`viewport ratio 0`). Keine Grenzwerte oder Erwartungen im Projekt geändert.
- Die Entwurfs-CI deckt Linux mit simulierten Anbietern ab. Die Prüfung zur Freigabe und plattformspezifische Läufe bleiben separat.

01.01.2027 · [Abgleich sessions/108 und 109](https://github.com/Luis85/Minimap-Fork/pull/34#issuecomment-8286266672). Die Fenster-Rückfrage bleibt beim Aufrufer. Der EnvironmentService erteilt keine Berechtigung und übernimmt keinen Projektabgleich der Session-Starts. Ein lokaler Test der Änderungen aus #30 (`fe2df0703d`) und #34 ab der gemeinsamen fachlichen Basis #33 (`456b312106`) erhält nach dem Zurücknehmen der Umstellung von `composer` sowohl `windowAction(operation.id, call)` für den Besitzer als auch die Sperre bei Widerruf. Beim späteren Merge ist die frühere Rücknahme der Entwurfsdokumente in #30 zu beachten.
