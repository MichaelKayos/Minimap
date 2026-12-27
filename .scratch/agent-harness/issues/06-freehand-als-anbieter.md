# 06: FreeHand als Anbieter über ACP

**What to build:** Lohnt es sich, FreeHand über `freehand acp` als weiteren Anbieter anzubinden, sobald es nativ unter Windows läuft?

**Type:** research

**Status:** resolved

[B14 der Recherche](../research/freehand/uebernahme.md#übernahme-je-baustein) · [agent-providers/32](../../agent-providers/issues/32-dritter-anbieter.md) · [native-agent-sessions/14](../../native-agent-sessions/issues/14-antigravity-acp-qualifizieren.md)

## Abnahmekriterien

- [x] Plattformen, Reife und ACP-Umfang sind mit Datum festgehalten: Windows nativ, Freigabeanfragen, Dateisystemdelegation, `session/load`.
  - Prüfung: standard · Quellen mit Abrufdatum · manual
  - Beleg: manuell · github.com/microsoft/FreeHand, docs/acp.md, /releases, abgerufen 19.12.2026
- [x] Die Empfehlung ist zurückstellen, prüfen oder verwerfen. Sie nennt einen Auslöser für die nächste Prüfung.
  - Prüfung: standard · Auslöser ist beobachtbar, etwa ein Release mit Windows-Unterstützung · manual
  - Beleg: manuell · Abschnitt „Answer“, Stand 19.12.2026

## Comments

18.12.2026 · Stand der Recherche: Alpha, Windows nur über WSL, ACP ohne Freigabeanfragen. Vorerst zurückgestellt.

18.12.2026 · Recherche ITER-01: nicht im Umfang des Epics. FreeHand ist Alpha, läuft unter Windows nur über WSL, und sein ACP-Adapter kennt keine Freigabeanfragen. Wiedervorlage, wenn ein Release Windows nativ unterstützt. Schließen entscheidet der Nutzer.

## Answer

**Empfehlung: zurückstellen.** Stand 19.12.2026.

| Punkt | Befund | Quelle (abgerufen 19.12.2026) |
|---|---|---|
| Plattformen | macOS und Linux. CLI und Web laufen unter Windows nur in WSL2. „Native Windows: coming soon.“ Auch v0.1.6 sagt: „Native Windows is not yet supported.“ | <https://github.com/microsoft/FreeHand>, <https://github.com/microsoft/FreeHand/releases> |
| Reife | README: „Alpha“, ohne Sandbox. Desktop-App „beta“ mit unsignierten Vorschau-Installern. Alle sieben Releases (v0.1.0 bis v0.1.6, 3. bis 19. Dezember) sind als Pre-release markiert. | dieselben |
| ACP-Umfang | `freehand acp` bietet ACP v1. Keine Freigabeanfragen (`session/request_permission`): Befehle laufen mit den Rechten des Nutzers, ohne ACP-Rückfrage. Keine Delegation von Dateisystem und Terminal an den Client. | <https://github.com/microsoft/FreeHand/blob/main/docs/acp.md> |
| `session/load` | Unterstützt: exakte FreeHand-Session-ID, spielt gespeicherte Nachrichten und Werkzeuge ab, bindet die aktuellen MCP-Server des Clients. Die Ankündigung als Fähigkeit in `initialize` ist auf der Seite nicht benannt. | docs/acp.md |

**Einordnung.** Ohne Freigabeanfragen und ohne Dateisystemdelegation fehlt dem Anbieter, was Minimap an einem nativen Anbieter braucht (Freigaben beim Host, Änderungen prüfen). Windows nativ fehlt ebenfalls. `session/load` allein trägt keinen Anbieter. Verworfen wird nicht, weil das Projekt aktiv ist (sieben Releases in 16 Tagen) und Windows als „coming soon“ angekündigt ist.

**Auslöser für die nächste Prüfung** (jeder einzelne genügt, beobachtbar):
1. Ein FreeHand-Release, dessen README oder Release-Notes native Windows-Unterstützung nennen (die Zeile „Native Windows: coming soon“ entfällt).
2. `docs/acp.md` führt `session/request_permission` oder Client-Dateisystemdelegation als unterstützt auf.

Dann ein Qualifizierungsticket analog [native-agent-sessions/14](../../native-agent-sessions/issues/14-antigravity-acp-qualifizieren.md) anlegen. Ohne Auslöser keine erneute Prüfung vor dem nächsten Review des Epics.

**Grenzen der Prüfung.** Gelesen sind README, `docs/acp.md` und die Release-Liste über einen Abruf-Dienst, der Seiten zusammenfasst; Wortlaut stammt aus dessen Antwort. Quellcode und CHANGELOG sind nicht gelesen. Die Release-Seite nennt keine Jahreszahl; das Jahr 2026 ist aus dem Zusammenhang geschlossen.
