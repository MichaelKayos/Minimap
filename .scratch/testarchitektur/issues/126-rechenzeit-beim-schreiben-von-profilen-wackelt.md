# 126: Der Vergleich der Rechenzeit beim Schreiben von Agentenprofilen fiel einmal aus

**What to build:** `tests/unit/main/agent-inbox/profile-writer.test.ts` läuft verlässlich, oder die langsame Stelle im Schreiben ist gefunden und behoben.

**Type:** bug

**Status:** needs-triage

Verwandt: agent-inbox/01 (ein Profil ändern, ohne Fremdes neu zu schreiben)

## Was passiert

Der Fall „ändert ein Profil neben Fremdem, ohne es neu zu schreiben: tiefe Listen mit Kommentar“ fiel am 02.01.2027 örtlich einmal durch (Linux, 8 GB, Lauf mit 17.463 Tests und zwei Workern). Allein wiederholt waren alle 18 Tests der Datei grün.

**Belegt:** Das Schreiben brauchte 8.157 ms, erlaubt waren 2.307 ms (`6 * lesen + 500`), das Lesen also rund 301 ms. `expectQuick` (`tests/unit/shared/costly-yaml.testutil.ts`) misst die Rechenzeit des eigenen Threads, nicht die vergangene Zeit. Last durch andere Prozesse erklärt den Unterschied darum nicht ohne Weiteres.

**Vermutet:** Aufräumen des Speichers im selben Thread nach vielen Tests, oder der Schreibweg geht manchmal doch über `toString` von `yaml`. Prüfweg: in der CI oder im Fork die Datei nach anderen Dateien im selben Worker wiederholen und je Durchgang Rechenzeit und Speicher festhalten.

Denselben Helfer nutzen die Tests zu Umgebungsdatei, Unterhaltungen der Inbox, Pull-Request-Aktionen, Notizen und Design-System.

## Abnahmekriterien

- [ ] Die Ursache ist benannt: Test oder Schreibweg.
  - Prüfung: standard · Messung mit Wiederholungen
- [ ] 50 Wiederholungen neben anderen Tests sind grün, ohne den Faktor einfach anzuheben.
  - Prüfung: standard · Unit-Test
