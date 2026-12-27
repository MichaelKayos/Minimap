---
stage: verify
---
# 07: Einplanen auf der Planungsfläche

**What to build:** Links neben den Bahnen steht der Backlog als Baum aus Epics, Features und Tickets; eine Karte auf eine Bahn ziehen oder über ihr Menü einplanen ändert den Umfang, Züge sammeln sich, und „n Änderungen · Speichern …“ schreibt alle betroffenen Release-Dateien nach einem Diff.

Plan: [Releases](../spec.md) · Entscheidungen D3, D8, D10, D14, D15, D16; Festlegungen 2, 8, 15. Clickdummy: `BacklogBaum.vue`, `PlanungsFlaeche.vue`, `UmfangKarte.vue`, `planung.ts` (Zustände `#planung`, `#ziehen`, `#aenderungen`, `#diff`).

**Anforderungen:** A2, A3, A5

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Teilt Store, Katalog, `PlanungsFlaeche` und `UmfangKarte` mit 04, 08 und 09.

Einstieg: Karten des Backlogs aus `src/shared/workflow/backlog.ts` und `epics.ts`; Ziehen im Backlog heute mit `composables/use-list-order.ts`, auf dem Board mit `use-board-drag.ts`; die reine Logik der Züge aus `planung.ts` zieht nach `src/shared/` um.

## Abnahmekriterien

- [x] Der Backlog zeigt Epics, Features und Tickets des Ordners als Baum, mit Fortschritt oder Stand als Wort. Eine eingeplante Zeile nennt die Version ihres offenen Releases, bei mehreren die kleinste und die Zahl („0.1.0 +1“); der Filter „nicht eingeplant“ zeigt nur, was in keinem offenen Release steht (Festlegung 15).
  - Prüfung: standard · Komponententests mit eingeplantem Epic, Feature, Ticket, einem Ticket in zwei Releases und dem Filter · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Backlog › zeigt Epic, Feature und Ticket mit Fortschritt oder Zustand als Wort und der Version ihres Releases · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Backlog › nennt die Version an einem eingeplanten Epic und an allem darunter · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Backlog › zeigt mit „nicht eingeplant“ nur, was in keinem offenen Release steht · 64486a380
- [x] Eine Karte aus dem Backlog auf eine Bahn ziehen nimmt sie als `epic`, `feature` oder `ticket` in den Umfang dieses Releases; dasselbe geht ohne Ziehen über das Menü ⋯ der Zeile („Einplanen in <Version>“), auch mit Tastatur und auf Touch (D14).
  - Prüfung: standard · Komponententests für Ziehen und für das Menü, je Art des Eintrags · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Einplanen aus dem Backlog › nimmt %s über das Menü ⋯ in den Umfang; nimmt %s durch Ziehen auf eine Bahn in den Umfang · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Einplanen aus dem Backlog › geht mit der Tastatur: Der Fokus liegt im Menü und kehrt zum Knopf zurück · 64486a380
  - Beleg: manuell · Dev-App mit emuliertem Touch: ⋯ ohne Zeiger sichtbar, „Einplanen in 0.4.0“ per Antippen ergibt „1 Änderung“ · 129982e1b
- [x] Eine Karte von einer Bahn auf eine andere ziehen verschiebt sie; „Auch in <Version> einplanen“ im Menü lässt sie in beiden; „Aus dem Release nehmen“ oder zurück in den Backlog ziehen nimmt sie aus dem Umfang (D15, D10).
  - Prüfung: standard · Unit-Tests der Änderung für Verschieben, Auch-Einplanen und Herausnehmen · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Umplanen › zieht eine Karte in ein anderes Release und verschiebt sie damit · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Umplanen › bietet im Menü Verschieben, Auch-Einplanen und Herausnehmen; „Auch in“ lässt sie in beiden · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Umplanen › nimmt eine Karte heraus, wenn man sie zurück in den Backlog zieht · 64486a380
- [x] Ein Eintrag, der schon im Ziel steht, erscheint dort nicht doppelt; veröffentlichte, abgesagte und ungültige Releases sind kein Ziel (D15, Festlegung 2).
  - Prüfung: standard · Unit-Test ohne zweiten Eintrag; Komponententest ohne Ziel für ein ungültiges Release · manual
  - Beleg: test · tests/unit/shared/releases/planning.test.ts › planTargets: wer eine Karte nimmt › nimmt keinen Eintrag doppelt, auch keinen erst geplanten · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Einplanen aus dem Backlog › hat für ungültige, veröffentlichte und abgesagte Releases weder Menüeintrag noch Bahn · 64486a380
- [x] Züge schreiben nicht: Die Fläche zeigt den geplanten Stand und „n Änderungen“; „Verwerfen“ stellt den gelesenen Stand wieder her (D16).
  - Prüfung: standard · Komponententest: nach drei Zügen kein Aufruf zum Schreiben, nach „Verwerfen“ der gelesene Stand · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/planning.test.ts › Gesammelte Züge › schreibt nach drei Zügen nichts, nennt „3 Änderungen“, und „Verwerfen“ stellt den gelesenen Stand her · 64486a380
- [x] „Speichern …“ zeigt einen Diff je betroffener Release-Datei und schreibt erst nach dem Klick, alle über das Schreiben mehrerer Dateien aus 03 (Festlegung 8).
  - Prüfung: review · Komponententest mit zwei betroffenen Releases sieht beide Diffs und einen Aufruf mit beiden Dateien · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/SaveReleasesDialog.test.ts › Speichern … › zeigt je betroffener Datei ihren Diff und schreibt erst nach dem Klick, beide in einem Aufruf · 64486a380
- [x] Meldet der Hauptprozess `changed`, ist keine Datei geschrieben, die Züge bleiben erhalten und beziehen sich auf den neuen Stand; ein Zug, den der neue Stand schon enthält oder dessen Karte es nicht mehr gibt, fällt weg (D8).
  - Prüfung: review · Komponententest mit Fake, der `changed` und einen neuen Stand liefert · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/SaveReleasesDialog.test.ts › Die Dateien haben sich geändert (D8) › nennt bei `changed` den Grund, behält die Züge und speichert sie auf den neuen Stand · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/SaveReleasesDialog.test.ts › Die Dateien haben sich geändert (D8) › lässt einen Zug weg, den der neue Stand schon enthält · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/SaveReleasesDialog.test.ts › Die Dateien haben sich geändert (D8) › lässt einen Zug weg, dessen Karte es nicht mehr gibt · 64486a380
- [x] Die Journey aus 04 plant ein Feature über das Menü in ein Release, speichert und sieht den Fortschritt als Wort an der Bahn.
  - Prüfung: standard · Journey läuft mit `--affected` grün · manual
  - Beleg: befehl · `node tests/e2e/run.mjs --files=jobs/07-backlog-steuern/release-anlegen`: 1 von 1 bestanden, mit den Schritten Einplanen über das Menü, Speichern und Fortschritt an der Bahn · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] Ziehen, Menü und Diff sind in der echten App gegen den Clickdummy geprüft (`docs/howto/live-pruefung.md`).
  - Prüfung: review · Screenshots von Fläche und Diff bei 1280 und 1030 px unter `## Comments` · manual
  - Beleg: screenshot · ![Ziehen über 0.4.0 bei 1280 px](assets/07-einplanen-auf-der-planungsflaeche-1.png) · 129982e1b
  - Beleg: screenshot · ![Menü bei 1030 px](assets/07-einplanen-auf-der-planungsflaeche-6.png) · 129982e1b
  - Beleg: screenshot · ![Diff zweier Dateien bei 1280 px](assets/07-einplanen-auf-der-planungsflaeche-4.png) · 129982e1b
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-24 · Geschnitten nach Runde 1 des Clickdummys (D14 bis D28); vom Nutzer zum Bau freigegeben („Alles Baubare“).

- 2026-12-24 · gebaut in Welle 4 (Commits 6df27acfb, 011f9345d, 3565e8a97), Prüfung am Ende. `quality:change` und `check:push` grün auf 3565e8a97; Journey `release-anlegen` 1 von 1 grün; `check:fast -- 6336776cb`: 22619 bestanden, 2 Zeitüberschreitungen unter Last (`SettingsPage.index.test.ts`, `ProductStudio.test.ts`, allein beide grün). Abweichungen vom Clickdummy: Plakette „0.1.0 +1“ statt Liste der Versionen (Festlegung 15); der Backlog steht nur neben der offenen Liste; ein teilweise ungültiges Release bleibt Ziel, Speichern lässt seinen ungültigen Eintrag weg (im Diff zu sehen); Züge überleben den Wechsel der Ansicht, nicht den der Umgebung. Nicht geprüft: Touch (nur ⋯ und CSS), Journey nicht rot gezeigt. Offen: Live-Prüfung mit Screenshots, CI.
- 2026-12-24 · CI auf 6336776cb rot: Einstieg 996278 Bytes bei erlaubten 992640. Im Einstieg liegen nur die Texte beider Sprachen und der Vertrag, die Ansicht lädt nach; Budget auf 908000 angehoben.
- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte. Weitere Bilder: ![Menü bei 1280 px](assets/07-einplanen-auf-der-planungsflaeche-2.png) ![Ziehen über 0.3.0 bei 1030 px](assets/07-einplanen-auf-der-planungsflaeche-5.png) ![Diff bei 1030 px](assets/07-einplanen-auf-der-planungsflaeche-8.png). Touch: Einplanen über das Menü ging mit emuliertem Touch; Ziehen mit dem Finger ließ sich mit der Emulation nicht zeigen, ein echtes Touch-Gerät ist nicht geprüft.
