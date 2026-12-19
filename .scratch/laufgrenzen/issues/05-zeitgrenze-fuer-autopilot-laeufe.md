# 05: Zeitgrenze für Autopilot-Läufe

**What to build:** Der Autopilot stoppt einen Lauf auf *läuft*, der länger als die eingestellte Zeit dauert (ab Werk 120 Minuten), schreibt `limit-stopped` mit `limit: 'time'` in den Verlauf und hält nach 3 Grenzstopps in Folge an.

**Type:** task

**Status:** needs-triage

[Spec](../spec.md) · [01](01-grenzen-je-ebene.md) (Entscheidungen des Nutzers vom 2026-12-19, Antwort mit Quellen im Code) · [03](03-laufende-zaehlen.md) · [always-on-agents](../../always-on-agents/spec.md)

Die Entscheidungen stehen unter „Entscheidungen des Nutzers“ in [01](01-grenzen-je-ebene.md). Das Ticket wartet nicht auf die Zählung EXP-01; ändert sie die 120 Minuten, ist das ein Wert, keine Umbauarbeit.

## Abnahmekriterien

- [ ] `limit-stopped` steht in `RUN_OUTCOMES` (`src/shared/autopilot/runs.ts`) und in der Valibot-Picklist des Verlaufs; der Lauf trägt die Art der Grenze als `limit` (`time`). Katalog `status.autopilotRun`: DE „an Grenze gestoppt“, EN „stopped at limit“, die Art als Zusatz in beiden Katalogen (`src/shared/i18n/de/status.ts`, `…/en/status.ts`). Ein Verlauf ohne `limit` bleibt lesbar.
  - Prüfung: standard · Unit-Test des Schemas, auch mit altem Verlauf · manual
- [ ] Der Wächter setzt eine Frist je Lauf, Wanduhr ab `start`, und stoppt bei Ablauf einen Lauf auf *läuft* mit `stopRunning` innerhalb der Lesung. Ein Lauf auf *braucht dich* wird nie gestoppt. Nach gelungenem Stopp steht `limit-stopped` mit `limit: 'time'` und `end` im Verlauf, bevor die nächste Lesung beginnt, und der Lauf wird nie zu `stuck`.
  - Prüfung: review · Unit-Test mit Fake-Uhr und Fake-CLI, auch *braucht dich* · manual
- [ ] Ein gescheiterter Stopp schreibt kein Ergebniswort. Der Lauf bleibt offen, der Dialog zeigt „Grenze erreicht · Stopp gescheitert“ mit Grund (`busy`, `elsewhere`, `cli-failed`), und es gibt keinen automatischen neuen Versuch. Der Wächter merkt sich den gescheiterten Stopp neben dem Verlauf.
  - Prüfung: review · Unit-Test je Grund, kein zweiter Aufruf ohne Klick · manual
- [ ] Die Zeitgrenze ist ab Werk an mit 120 Minuten, im Dialog änderbar und gilt mit „Übernehmen“ (Q31). Sie gilt für den Autopilot allein; es gibt keine Grenze für Turns, Kosten oder Kontext.
  - Prüfung: standard · Komponententest: Vorgabe, Änderung, Übernehmen · manual
- [ ] Nach 3 Läufen in Folge mit `limit-stopped` hält der Autopilot an („angehalten · 3 Läufe an Grenze gestoppt“), wie nach 3 gescheiterten Starts (Q14). Ein anderes Ergebnis dazwischen setzt den Zähler zurück; ein Klick nimmt den Betrieb wieder auf.
  - Prüfung: review · Unit-Test des Schutzschalters mit Zähler und Rücksetzen · manual
- [ ] Das Ticket im Worktree bekommt die Zeile `**An Grenze gestoppt:** Zeit, <n> Minuten` in den Kommentaren (wie `**Check rot:**`). Es gibt keinen Neustart ohne Klick; Unterhaltung und Worktree bleiben. Die Warteschlange zeigt das Ticket unter „Hängengeblieben“ (Worktree ohne lebende Session, Q13), der Verlauf mit eigenem Wort. Ob `lateReview` auch für `limit-stopped` gilt, ist hier zu entscheiden und im Ticket zu vermerken.
  - Prüfung: review · E2E-Journey im Autopilot-Job mit Fake-Session · manual
- [ ] Vorschlag, vom Nutzer zu bestätigen (nach Analogie, nicht entschieden): *an Grenze gestoppt* steht in Rot wie die Fehlerwörter (Q34), die Warteschlange zeigt es unter „Hängengeblieben“ mit Grund „an Grenze gestoppt · Zeit“, Verlauf und Zählung führen es getrennt von *hängengeblieben*. Der Status steht immer auch als Wort da.
  - Prüfung: critical · Nutzer bestätigt Farbe und Ort an der laufenden App · manual
- [ ] Ohne offenes Fenster greift keine Grenze (Q10, Q27). Bei der nächsten Lesung stoppt der Wächter einen Lauf über der Grenze; `end` ist dann der Zeitpunkt der Beobachtung.
  - Prüfung: standard · Unit-Test mit Fake-Uhr: Lesung nach Ablauf · manual

## Comments
