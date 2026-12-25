# 18: Azure DevOps verbinden, trennen und abrufen im Katalog

**What to build:** Verbinden, Trennen und Abrufen sind Operationen des Katalogs. Verbinden und Trennen nimmt das Tor nur vom Fenster an; abrufen darf auch ein Agent mit `control`, über die Verbindung, die der Mensch bestätigt hat. Der Kern hält ihre Regeln, nicht die Seite.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, agenten-zugriff/44, workflow-board/68, 17

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 116, 122, 123, 136, 146, 186, 215, 278, 287

**Anforderungen:** A2, A4, A11, A23

Die Anforderungen sind die des Plans der Zielarchitektur, nicht die des Plans „Azure DevOps lesen“ (`../specs/azure-devops-lesen.md`).

Einträge (7): `azure-devops.connect`, `azure-devops.cancel`, `azure-devops.disconnect`, `azure-devops.fetch`, `azure-devops.cancel-fetch`; fensterprivat bleiben `azure-devops.choose-team` (Ansichtsgedächtnis, E122) und `azure-devops.answer-overwrite` (Dialog, A2). Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-azure-devops.md), Gruppe AZ-2. Präfix der Operationen: `azure-devops.*` (E146).

**Entschieden (AD1, E287):** Ein Agent mit `control` darf das Backlog abrufen, nur über die vom Menschen auf diesem Rechner bestätigte Verbindung und ohne von Hand geänderte Dateien anzufassen. Verbinden und Trennen bleiben beim Menschen (A23, E123; AD3 und AD4 der Einordnung).

agenten-zugriff/44 steht als Blocker, weil es für Verbinden und Trennen das Merkmal „nur der Mensch“ am Tor durchsetzt, agenten-zugriff/38 wegen des Fortschritts als Strom. Geteilte Dateien mit 17: `src/main/ipc/plugins/azure-devops/index.ts`, `src/main/azure-devops/`, `src/shared/contract/azure-devops.ts`.

## Abnahmekriterien

- [ ] Die fünf Einträge sind Operationen des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle. Die Route des Fensters ruft den Handler durch das Tor; einen zweiten Weg gibt es nicht. Die zwei fensterprivaten stehen in der geschlossenen Liste aus app-rahmen/132.
  - Prüfung: standard · Test je Operation durch das Tor als `owner`; `azure-devops.fetch` und `azure-devops.cancel-fetch` dazu über die CLI gegen einen Kern ohne Fenster; Regeltest aus app-rahmen/132 · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] `azure-devops.connect`, `azure-devops.cancel-connect` und `azure-devops.disconnect` tragen das Merkmal „nur der Mensch“ (A23): Jeder andere Aufrufer bekommt auch mit `control` einen geschlossenen Grund und keine Zugriffsanfrage, und `az` startet nicht.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer; Test zählt die Aufrufe am Port `AzureDevOps` · manual
- [ ] `azure-devops.fetch` und `azure-devops.cancel-fetch` tragen das Merkmal nicht und verlangen `control` im Ordner (E287). Darunter antwortet das Tor mit seinem Grund, und `az` startet nicht. Ohne bestätigte Verbindung bekommt auch ein Aufrufer mit `control` nur den Grund; bestätigen kann er sie nicht.
  - Prüfung: critical · Test je Stufe und Art von Aufrufer, mit bestätigter, unbestätigter und fehlender Verbindung; Test zählt die Aufrufe am Port `AzureDevOps` · manual
- [ ] Ruft ein anderer als `owner` ab, bleiben von Hand geänderte Dateien immer stehen, auch solche zu erledigten Work Items (E287). Er kann das Überschreiben nicht verlangen, und im Fenster erscheint dafür keine Rückfrage. Die Antwort nennt die Dateien. Als behalten merkt sich Minimap sie dabei nicht: Der nächste Abruf im Fenster fragt nach ihnen.
  - Prüfung: critical · Test: geänderte Datei zu einem offenen und zu einem erledigten Work Item bleibt Byte für Byte gleich; Test: Eine Eingabe, die Überschreiben verlangt, wird abgewiesen; Test: Abruf durch einen Agenten bei offenem Fenster, danach einer im Fenster · manual
- [ ] Ein Aufruf an den Dienst geht nur mit der Verbindung hinaus, die `connection.json` nennt und die der Mensch auf diesem Rechner bestätigt hat. Ist die Bestätigung unlesbar oder fehlt sie, geht nichts hinaus (E136). Ändert sich die Datei während eines Abrufs, endet er mit `changed`.
  - Prüfung: critical · Test je Fall: fehlend, unlesbar, andere Verbindung, Änderung mitten im Abruf · manual
- [ ] Scheitert `azure-devops.connect` oder wird es abgebrochen, sind Ordner und Bestätigung wie vorher: Es entsteht weder Datei noch Bestätigung, eine schon vorhandene geteilte `connection.json` bleibt Byte für Byte stehen, und eine unbestätigte bleibt unbestätigt. `azure-devops.disconnect` löscht nur die Verbindung, die der Aufruf nennt, sonst `changed`; das Backlog bleibt liegen.
  - Prüfung: critical · Test je Grund mit Vergleich von Ordner und Profil, ohne Datei, mit geteilter unbestätigter und mit schon bestätigter Datei; Test mit inzwischen geänderter Datei · manual
- [ ] `azure-devops.fetch` schreibt und entfernt nur Dateien unter `.minimap/azure-devops/backlog/`, die ein Abruf angelegt hat, und nur gegen den gelesenen Stand. Entfernt wird nur, was der Dienst ausdrücklich als erledigt oder entfernt meldet. Die Operation trägt „zerstörend“ (E186).
  - Prüfung: critical · Bestehende Tests des Abrufs laufen; Test: fremde Datei, nicht mehr sichtbares Work Item und inzwischen geänderte Datei bleiben Byte für Byte gleich · manual
- [ ] Der Handler hält nicht mitten im Lauf für eine Rückfrage an (E215). Ohne Entscheidung des Menschen bleiben von Hand geänderte Dateien stehen, und die Antwort nennt sie mit ihrem Stand; überschrieben wird erst mit seiner Entscheidung für genau diese Dateien in diesem Stand. Was er behält, merkt sich Minimap wie heute. Im Fenster steht die Rückfrage weiter als eine Frage für alle Dateien.
  - Prüfung: critical · Test: von Hand geänderte Datei bleibt ohne Entscheidung gleich; Test: Datei ändert sich zwischen Frage und Antwort; Test: Fenster schließt während der Frage · manual
- [ ] Je Ordner läuft höchstens eine Prüfung und ein Abruf, über alle Aufrufer; ein zweiter antwortet mit einem geschlossenen Grund. Abbrechen trifft den laufenden Vorgang des Ordners und antwortet, wenn er zu Ende ist. Endet der Aufrufer oder die Erweiterung, endet auch der Vorgang samt `az`.
  - Prüfung: critical · Test mit zwei gleichzeitigen Aufrufen; Test je Ende: Abbruch, Fenster zu, Erweiterung aus · manual
- [ ] Der Fortschritt eines Abrufs kommt über den Strom aus 17, an jedes Fenster des Ordners wie heute.
  - Prüfung: standard · Test mit zwei Fenstern eines Ordners und einem eines anderen · manual
- [ ] Gehen `.minimap/azure-devops/` oder ein Verweis darin in Minimaps Datenordner, gilt die Regel aus agenten-zugriff/65 (E278).
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe; Vergleich des Datenordners vorher und nachher · manual
- [ ] ADR `0057-azure-devops-lesen-ueber-die-az-cli` bekommt einen Nachtrag: „Ein Abruf schreibt nur auf Klick“ gilt für den Menschen; ein Agent mit `control` ruft das Backlog über die bestätigte Verbindung ab, ohne von Hand geänderte Dateien anzufassen (E287). A4 und A10 im Plan „Azure DevOps lesen“ verweisen darauf.
  - Prüfung: review · Nachtrag und Verweise im Diff · manual
- [ ] Die Seite „Azure DevOps“ arbeitet unverändert: verbinden, bestätigen, trennen, abrufen, abbrechen, Rückfrage und Team wählen.
  - Prüfung: standard · Bestehende Tests der Seite und die betroffenen E2E-Journeys laufen · manual

## Comments

- 2026-12-25: Angelegt nach Pull Request #336 (Einordnung von Azure DevOps).
- 2026-12-25 (Entscheidung des Nutzers, `azure-backlog-agent`): AD1 ist beantwortet (E287): Ein Agent mit `control` darf das Backlog abrufen. Das Kriterium „nur der Mensch“ gilt darum nur noch für Verbinden, Abbrechen der Prüfung und Trennen; `fetch` und `cancel-fetch` haben ein eigenes mit `control`. Das erste Kriterium prüft diese zwei darum auch über die CLI ohne Fenster. Neu sind das Kriterium zu von Hand geänderten Dateien beim Abruf eines Agenten und der Nachtrag zu ADR `0057`, der erst mit dem Merge von #336 in diesem Branch liegt. `cancel-fetch` folgt dem Abruf (AD5, Folgerung). Der Dateiname behält „nur der Mensch“, damit Verweise halten.
