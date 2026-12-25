# 21: Pull Requests: genehmigen und mergen, nur der Mensch

**What to build:** Einen Pull Request genehmigen und mergen und das Label `fastlane` setzen und entfernen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 20

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 124, 143, 146, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (1): `pullRequests.change`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G5. Präfix der Operationen: `pullRequests.*` (E146). Abweichung von der Erhebung: `pullRequests.change` steht dort als ein schreibender Eintrag mit `control`; E124 behält `approve` und `merge` dem Menschen vor.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143; #358 ist seit dem 24. Dezember in `main`)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Von `pullRequests.change` werden `approve` und `merge` je eine Operation mit dem Merkmal (E124). `merge` verlangt wie heute eine Genehmigung für genau diesen `head` und `base` (`unapproved`), keine offenen Blocker (`blocked`) und bestandene Prüfungen.
  - Prüfung: critical · Test je Grund; Test je Art von Aufrufer · manual
- [ ] Kein anderer Weg mergt oder genehmigt: Keine Operation aus 19 und 20 führt einen Merge aus oder erteilt eine Genehmigung.
  - Prüfung: critical · Test: `integrated`, `push` und `publish` mergen nicht und erteilen keine Genehmigung · manual
- [ ] Genehmigen und Mergen arbeiten im Fenster unverändert, jetzt durch das Tor als `owner`.
  - Prüfung: standard · Bestehende Tests der Pull Requests laufen; die betroffenen E2E-Journeys · manual
- [ ] Das Label `fastlane` an einem Pull Request setzen und entfernen ist eine Operation mit dem Merkmal „nur der Mensch“ (E264): Jeder andere Aufrufer wird abgewiesen, auch mit `control`. Beide Wege des Fensters, `pull-requests.set-fastlane` und die Art `fastlane` von `pullRequests.change`, gehen durch sie.
  - Prüfung: critical · Test je Art von Aufrufer; Test: beide Wege des Fensters rufen denselben Handler · manual
- [ ] `approve` und `merge` gelten für beide Plattformen mit denselben Sperren. Bei Azure DevOps kommt dazu: Als gemergt gilt der Pull Request erst, wenn der Dienst den Abschluss meldet, bis dahin `merge-pending`, und ein weiterer Klick mergt nicht noch einmal; ein unbekannter Ausgang ist `maybe-written`. Ohne Diff gibt es keine Genehmigung (`no-diff`).
  - Prüfung: critical · Derselbe Test je Sperre für beide Plattformen; Test mit verzögertem Abschluss und mit verlorener Antwort · manual
- [ ] Ein mit einer Plattform gekoppelter Pull Request wird nie ersatzweise lokal gemergt, auch nicht, wenn die Kern-Erweiterung `azure-devops` aus, die Verbindung nicht bestätigt oder `origin` ein anderes Repository ist.
  - Prüfung: critical · Test je Fall; der Ziel-Branch bleibt gleich · manual

## Comments

- 2026-12-25 (Entscheidung des Art-Directors nach E264): `fastlane` am Pull Request baut dieses Ticket; das letzte Kriterium ist dazugekommen, die übrigen sind unverändert.
- 2026-12-25 (Einordnung von #336): Die letzten zwei Kriterien neu, keines geändert. Das Label `fastlane` gibt es nur bei GitHub; an einem Pull Request bei Azure DevOps antwortet die Operation mit `unsupported`. Ob es dort kommt, ist azure-devops/15.
- 2026-12-25 (Entscheidung des Nutzers, `azure-pull-requests-agent`): E288 bestätigt für Azure DevOps, dass Genehmigen und Mergen beim Menschen bleiben. Kein Kriterium ändert sich.
