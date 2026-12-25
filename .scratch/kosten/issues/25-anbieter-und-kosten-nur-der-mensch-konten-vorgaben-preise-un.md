# 25: Anbieter und Kosten, nur der Mensch: Konten, Vorgaben, Preise und Rechnerbezeichnung

**What to build:** Nur der Mensch speichert die Vorgaben und die Richtlinie der Anbieter, trägt Konten ein und aus, meldet sie an und ab und ändert Preise und Rechnerbezeichnung; das Fenster ruft dafür durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 22

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 119, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (7): `providers.savePreferences`, `accounts.add`, `accounts.rename`, `accounts.remove`, `accounts.login`, `costs.setPrices`, `costs.renameMachine`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-anbieter-kosten.md), Gruppe „nur für den Menschen“ (keine Gruppe der Erhebung). `providers.savePreferences` bleibt ein Eintrag und wird nicht geteilt (Befund H2): Er trägt Richtlinie, Standardkonto und die Konten je Projekt. `accounts.login` und `native.signIn`, `cancelSignIn`, `signOut` tun fachlich dasselbe (Befund H1); die drei `native.*`-Einträge gehören zum Bereich Sessions. Die Frage P2 der Tabelle (eigenes Merkmal für die Geltung) hat E119 entschieden: Es gilt das Merkmal „nur der Mensch“.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `costs.setPrices` und `costs.renameMachine` wirken auf das ganze Profil (`prices.json`, `machine-label.json`) und tragen darum das Merkmal (E119, A11); `costs.prices` und `costs.machineLabel` liefern danach in jeder Umgebung den neuen Wert.
  - Prüfung: standard · Test mit zwei Umgebungen · manual
- [ ] Nach `accounts.add`, `rename` und `remove` bekommen Beobachter der Konten die Änderung über den Strom aus 21; `accounts.remove` trägt das Konto nur aus, sein Ordner bleibt.
  - Prüfung: standard · Test: Element im Strom je Änderung; Ordner besteht nach dem Austragen · manual
- [ ] `accounts.login` läuft im Terminal des Fensters. Die Antwort der Operation trägt keine Anmeldedaten, und die Ausgabe des Terminals bleibt ein Byte-Strom am Fenster, den der Kern nirgends sammelt.
  - Prüfung: critical · Test sucht Anmeldedaten in Antwort, Log und Ereignissen · manual

## Comments
