# 86: Sessions schreiben: Übergabe, Unter-Sessions und Post zwischen Sessions

**What to build:** Ein Aufrufer mit `control` übergibt an eine neue Session, startet eine Unter-Session und steuert die Post zwischen Sessions.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 85, 76, agent-harness/11

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 75, 76, 92, 114, 116, 117, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11, A24

Einträge (3): `native.transfer`, `native.teamLaunch`, `native.mailCommand`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SS3. Abweichung von der Erhebung: Die Gruppe SS3 ist geteilt, weil `native.preview` nach E116 vier Operationen wird und `native.automation` dazukommt (dort offen, mit E116 entschieden); den anderen Teil baut 87. Heute gehen `native.teamLaunch` und `native.mailCommand` nur für das bedienende Fenster; im Register wird daraus die Schreibreservierung (A24). Ein Agent startet eigene Sub-Sessions als native Sessions (E92). Nur nach Name, Schema und Route eingeordnet: `native.teamLaunch`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `native.transfer` und `native.teamLaunch` rufen `sessions.start` mit der Herkunft (`origin.parent`), `native.teamLaunch` danach `sessions.send`. Beide verlangen `confirmed: true` als Pflichtfeld, `control` genügt (E116); ohne das Feld antworten sie mit einem geschlossenen Grund, und nichts startet.
  - Prüfung: critical · Test: Eintrag im Register mit Herkunft; Aufruf ohne `confirmed` · manual
- [ ] Das Ziel `terminal` von `native.transfer` startet über `sessions.start` und antwortet mit dessen Gründen, für einen Anbieter mit direktem Start ohne Fenster also mit `no-window` (76, Zweig `handoff`). Die Route öffnet das Terminal nicht mehr selbst im rufenden Fenster (`launchTransfer(page)`), das Fenster hängt sich danach an.
  - Prüfung: standard · Test mit und ohne Fenster, je Art des Starts · manual
- [ ] `native.mailCommand` wird je Aktion eine Operation (E116): `send`, `cancel`, `retry`, `resume` und `summarize` mit `control`; `send` mit dem Ziel `kind: new` legt die Session über `sessions.start` an. `grant` und `revoke` baut 91; bis dahin bleiben sie eine Route des Fensters.
  - Prüfung: critical · Test je Aktion und je Art von Aufrufer · manual
- [ ] Für jeden anderen Aufrufer als `owner` gehen Verweise auf Dateien in `native.transfer`, `native.teamLaunch` und `native.mailCommand` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Nennt der Auftrag eine Datei daraus, antwortet die Operation mit einem geschlossenen Grund; nichts startet, und nichts wird zugestellt oder vorgemerkt.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe; Test: Register und Post vorher und nachher gleich · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-8). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
