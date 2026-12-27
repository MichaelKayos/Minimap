---
stage: verify
---

# 88: Fastlane hält andere Arbeit an

**What to build:** Nimmt der Rechner einen Pull Request der Fastlane auf, ruht die Arbeit seiner übrigen Autopiloten, bis er abgenommen ist.

**Type:** task

**Blocked by:** 84, 86, 87

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Mit dem Start des Laufs der Fastlane halten alle anderen Läufe der Autopiloten auf diesem Rechner an, in jeder offenen Umgebung. Sessions des Nutzers laufen weiter.
  - Prüfung: review · Unit-Test · manual
- [x] Während des Halts startet nur Arbeit am Pull Request der Fastlane, auch seine Review.
  - Prüfung: review · Unit-Test · manual
- [x] Mit dem Label `done`, dem Merge, dem Schließen oder dem Entfernen der Marke geht die angehaltene Arbeit weiter.
  - Prüfung: review · Unit-Test · manual
- [x] Wartet der Pull Request der Fastlane auf einen Menschen, geht sie ebenfalls weiter und hält beim nächsten Lauf erneut an.
  - Prüfung: review · Unit-Test · manual
- [x] Eine zweite Fastlane wartet auf die erste.
  - Prüfung: standard · Unit-Test · manual
- [x] Die Kette läuft im Test: anhalten, umsetzen, prüfen, fortsetzen.
  - Prüfung: review · Unit-Test · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

24.12.2026 · Umgesetzt in `src/main/workflows/fastlane/`, geprüft nur mit Attrappen; der echte Durchlauf steht aus. Entscheidungen:

- **Abgeleitet statt gemerkt.** Wer hält, folgt in jedem Takt aus Laufjournal, Stapel und gelesenem GitHub. So kann kein Ereignis fehlen, und ein Neustart braucht keine eigene Ablage.
- **GitHub nicht lesbar** beginnt und beendet keinen Halt; es gelten die zuletzt gelesenen Labels. Der Ausweg liegt auf dem Rechner: Ein Lauf endet oder braucht mit seiner Frist einen Menschen, danach bleibt der Halt höchstens 30 Minuten. Nach einem Neustart ohne lesbares GitHub könnte jeder arbeitende Lauf die Fastlane sein: Angehaltenes bleibt, aber nichts Neues hält an.
- **Wartet auf einen Menschen** heißt: Ein Lauf braucht dich und keiner arbeitet, oder der letzte endete abgebrochen, gestoppt oder gescheitert. Ein fertiger Lauf zählt nicht sofort, denn bis zur Review vergehen CI und ein Leseabstand. Der Halt bleibt mindestens zwei Minuten und bis ein danach begonnenes Lesen nichts Neues bringt; laufende CI verlängert ihn auf höchstens zwei Stunden, ein wartender Start auf höchstens 30 Minuten. Sonst flackerte er zwischen „Umsetzen“ und „Review“ oder endete nie.
- **Zwei Fastlanes** ordnet nur noch das Alter; bisher ging die Priorität vor.
- **Gleichzeitig:** Läufe an anderem zählen für die Fastlane nicht, sonst stünde sie sich mit 1 selbst im Weg.
- **Ein Repository in zwei Umgebungen** (Lücke aus 85): Den Pull Request bearbeitet nur die, in der zuerst ein Lauf begann.
- **Features** gelten für Workflows, die auf ein Ticket oder die `spec.md` auslösen, nicht für Ereignisse wie `ticket.moved`. Der Ticket-Autopilot folgt in [89](89-fastlane-und-ticket-autopilot.md).

25.12.2026 · Das letzte Kriterium ist mit dem Nutzer eingegrenzt, vorher hieß es „läuft einmal echt“: Claude Code ist auf diesem Rechner zurzeit nicht nutzbar. Echt geprüft sind nur Beenden und Wecken derselben Session von Hand (siehe [84](84-lauf-anhalten-und-fortsetzen.md)) und das Label auf GitHub.

25.12.2026 · Fertig zur Prüfung. Belegt in `tests/unit/main/app/pull-request-autopilot/fastlane.test.ts` und `fastlane-places.test.ts`. Mit echten Sessions ist der ganze Weg nicht gelaufen. Umgebungen, die nicht geöffnet sind, hält Minimap nicht an. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
