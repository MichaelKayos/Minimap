# 01: Clickdummy: Knopf und Dialog „Autopilot“

**Früher:** `always-on-agents/01`

**What to build:** Ein klickbarer Clickdummy (Skill `ui-clickdummy`) zeigt den Knopf „Autopilot“ im Kopf von „Alle Sessions“ in seinen Zuständen, den Dialog „Autopilot“ und eine automatisch gestartete Session im Raster.

**Type:** prototype

**Status:** resolved

Plan: [spec.md](../../always-on-agents/spec.md), Abschnitte „Entscheidungen“ und „Dialog ‚Autopilot‘“.

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/autopilot-dialog/prototype/autopilot/` im echten Stil der App, mit echten Daten dieses Repos.
- [x] Knopf vor „Beendet (n)“ mit den Zuständen „Autopilot aus“, „Autopilot · 1 läuft · 4 bereit“ und „Autopilot angehalten“ (Q20).
- [x] Dialog mit Ein/Aus, Auslöserspalte, Features oder Epics, Gleichzeitigkeit (1–4), Vorlage je Einstieg (`auto-ticket`, `auto-bug-ticket`), Modell, Effort und Berechtigungsmodus ohne „Alles erlauben“ (Q15, Q16, Q26).
- [x] Im Dialog die laufenden, wartenden und hängengebliebenen Tickets, bei hängengebliebenen „Erneut starten“ (Q13), und die letzten Läufe mit Ergebnis als Wort (Q21).
- [x] Zustand „angehalten · 3 Starts gescheitert“ (Q14).
- [x] Session-Karte und Session-Baum mit dem Zusatz „automatisch“ an der Herkunft (Q17).
- [x] Keine erklärenden Hinweissätze oder Tooltips.

## Comments

**2026-12-10, Runde 1:** [Clickdummy](../prototype/autopilot/clickdummy.html), [README](../prototype/autopilot/README.md) mit Hash-Links. Festgelegt vom Nutzer: echte Bereiche dieses Repos, Dialog mit zwei Reitern („Tickets“ zuerst, „Einstellungen“), alle Abläufe aus diesem Ticket.

- Geprüft per Bildschirmfoto (`impeccable shot`) bei 1280, 1030 und 700 px: Raster an/aus, Dialog „Tickets“ (normal, angehalten, Viele), „Einstellungen“ mit Auswahl der Features.
- Durchgeklickt in happy-dom (Skript, kein echter Browser): aus → Dialog → einschalten → Ticket wird abgeholt (Kachel, Protokoll); drei gescheiterte Starts → „angehalten“; „Fortsetzen“; „Erneut starten“; Reiter „Einstellungen“, „Ausgewählte“, Auswahl eines Features; ausschalten.
- `impeccable detect`: nur Werte, die aus der App kopiert sind (`#355484`, `#ffc4c6`, `#b5c7e4`, `#a9bde6`, Radius 5 px des Reiterschalters).
- Offene Punkte für die Runde mit dir stehen im README unter „Offen“.

**2026-12-10, Runde 2 (Review mit impeccable, dann Verbesserung und Politur):** Design-Review und Detektor liefen als zwei getrennte Agents. Ergebnis vorher: 23/40 Punkte, 21 Findings, davon 4 P1 (F3, F4, F5, F10). Detektor: nur Werte aus der App, dazu der Kontrast des Platzhalters 3,9:1.

Geändert:
- **Farbe nur als Status:** Fehler und „angehalten“ rot, „an“ neutral, Blau nur neben „läuft“.
- **Einstellungen:** gelten erst mit „Übernehmen“/„Verwerfen“; „Aus Spalte“ nur Ready/Build.
- **Hängengeblieben:**
  - Steht zuerst.
  - Zweizeilig, mit Ursache, Zeit und aufklappbarer Ausgabe.
  - „Erneut starten“ zeigt „Startet …“.
- **In Arbeit:** *braucht dich* zuerst; ein frisch abgeholtes Ticket trägt „gerade“.
- **Sessions:** heißen „#07 Titel“ wie `sessionName`; neue Kacheln kommen hinten an.
- **Wortlaut:** „n in Ready“ statt „n bereit“; Knopf und Untertitel nutzen eine Formel („n von m läuft“).
- **Feature-Auswahl:** Felder unter einem Epic bleiben aktiv; „n ausgewählt · m in Ready“.
- **Vorlagen:** nach Quelle gruppiert.
- **Dialog:** feste Höhe; Fokus, Scrollstand und „Blockiert“ bleiben beim Neuzeichnen.
- **Pfeile:** Symbol `i-down` statt Unicode.
- **Platzhalter:** in `--muted` wie `fields.css`.
- **Zeilen:** ohne Hover-Grund.

Geprüft:
- Bildschirmfotos bei 1280, 1030 und 700 px.
- Abläufe in happy-dom: einschalten, abholen, 3 Fehlstarts, Ausgabe, Retry gescheitert und erfolgreich, fortsetzen, Übernehmen/Verwerfen, Epic-Auswahl.
- Detektor danach nur noch mit dem Radius des Reiterschalters (aus der App) und dem Standardrahmen des Browsers an Radiofeldern.

Vorschläge und offene Spec-Fragen stehen im README.

**2026-12-10, Entscheidungen des Nutzers nach Runde 2:** alle vier Vorschläge übernommen, dazu Auslöserspalte nie die Zielspalte, „Erneut starten“ sofort und ohne Zählung, Aufgeben im Reiter „Worktrees“ (Spec Q31–Q37).

**2026-12-10, abgenommen:** Der Nutzer hat den Clickdummy nach Runde 2 abgenommen. Entscheidungen in der Spec (Q1–Q37). `npm run check` nicht gelaufen: Geändert sind nur Dateien unter `.scratch/` und `GLOSSARY.md`, kein Code.
