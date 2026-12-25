# 111: Arbeitsstände: Rechte und Freigaben erteilen und widerrufen (nur der Mensch)

**What to build:** Rechte eines Abschnitts setzen, einen Stand oder eine Quelle einer Session freigeben und jede Freigabe widerrufen stehen mit dem Merkmal im Katalog, und das Fenster ruft sie durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 110

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (11): `workContexts.setSectionRight`, `workContexts.grant`, `workContexts.revoke`, `workContexts.attachSession`, `workContexts.detachSession`, `workContextSources.unlink`, `workContextSources.revoke`, `workContextSources.prepare`, `workContextMcp.activate`, `workContextMcp.revoke`, `workContextMcp.grant`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe keine (dort „nur Mensch“, Hinweis H3). Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. `workContexts.attachSession` und `workContexts.detachSession` sind nach der Route eingeordnet: Sie meldet danach geänderte Rechte. Gehen die Werkzeuge der Arbeitsstände im Server `minimap` auf, entfallen die Einträge von `workContextMcp` voraussichtlich (Hinweis H2 der Erhebung).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `workContexts.grant` und `workContextMcp.grant` bestimmen Session, Instanz, Agent und Konto aus der Bindung im Kern; ohne Nachweis antworten sie mit `unclear-identity` und erteilen nichts.
  - Prüfung: critical · Test mit und ohne bestätigte Bindung · manual
- [ ] Widerrufen steht neben Erteilen: `workContexts.revoke`, `workContextSources.unlink`, `workContextSources.revoke`, `workContextMcp.revoke` und `workContexts.detachSession` tragen dasselbe Merkmal; nach dem Widerruf liest die betroffene Session den Stand nicht mehr.
  - Prüfung: critical · Test je Operation; Test: Lesen nach dem Widerruf wird abgewiesen · manual
- [ ] `workContextMcp.activate` schreibt ein neues Token in die Datei der Session; die Antwort nennt den Pfad und nie das Token.
  - Prüfung: critical · Test sucht das Token in der Antwort · manual

## Comments
