# 01: Codex-Abo mit Sign in with ChatGPT nachweisen

**What to build:** Mit einem kleinen lokalen Versuch prüfen, ob Minimap über den dokumentierten Open-Source-Weg Sign in with ChatGPT (SIWC) einen Codex-Auftrag nachweislich aus dem Abo des Nutzers abrechnen lassen kann. Den Befund pro Zielplattform dokumentieren.

**Type:** research

**Status:** claimed

Die Testperson verwendet ein eigenes, berechtigtes ChatGPT-Konto und bestätigt die Anmeldung selbst im offiziellen Browser-Ablauf. Ein Live-Versuch ist nur mit erlaubtem Testkonto und Testprofil möglich. Gegenstand sind eine lokale, vom Nutzer kontrollierte Ausführung und ein für ihn kostenloser Funktionszugang. Eine kostenpflichtige oder gehostete Variante braucht eine eigene Anbieterklärung. Produktiv-UI und dauerhafte Speicherimplementierung gehören zu späteren Tickets. [Hauptspezifikation](../spec.md) · [SIWC-Übersicht](https://developers.openai.com/siwc/token-sharing-open-source) · [Bedingungen § 3.1](https://openai.com/policies/sign-in-with-chatgpt-terms/#3-siwc-scope-specific-terms)

## Abnahmekriterien

- [ ] Ein lokaler Probe-Client verwendet ausschließlich die dokumentierte SIWC-Registrierung mit eigener stabiler App-Identität, Host-Identität und dem ChatGPT-Plan-Scope. Die Probe prüft Konto und Workspace aus der bestätigten Anmeldung. Ablehnung oder Abbruch im Browser startet keinen Auftrag. [Registrierung und Anmeldung](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
- [ ] Für Windows x64 und macOS arm64 sind App-Server-Version, Konto- und Planart, gewähltes Modell, autorisierter Plan-Pfad und Ergebnis je Zielplattform dokumentiert. Ein positives Ergebnis erfordert einen harmlosen, tatsächlich erfolgreich abgeschlossenen Textauftrag über den dokumentierten SIWC-App-Server-Pfad. Der Nachweis der Planberechtigung erfolgt über diesen Auftrag. [App-Server-Anbindung](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)
- [ ] Bei fehlender Berechtigung und bei fehlender Autorisierung stoppt der Probe-Client mit einem unterscheidbaren Ergebnis. Auch bei vorhandenen API-Schlüsseln in der Testumgebung wechselt ein gescheiterter Abo-Auftrag nicht auf API-Abrechnung. Limit- oder Kontingentfälle sind als live beobachtet, als mit offizieller Fehlerform simuliert oder als offen gekennzeichnet.
- [ ] Eine bereinigte, reproduzierbare Versuchsanleitung und Ergebnistabelle liegen unter `research/codex-subscription/`. Sie nennen Quellen, Bedingungen für das geplante Vertriebsmodell und einen Befund `bestätigt`, `blockiert` oder `nicht getestet` je Plattform. Token, OAuth-Codes, Kontodaten und Rohprotokolle mit Geheimnissen stehen in keiner versionierten Datei.
- [ ] Ein fehlendes berechtigtes Konto, eine unklare Teilnahmebedingung oder ein fehlgeschlagener Test bleibt als konkreter Blocker mit nächstem Prüfweg stehen. Der Folgeversuch 02 setzt für seine Testplattform einen bestätigten Abo-Pfad voraus. Die spätere Veröffentlichung setzt die Nachweise der jeweils angebotenen Plattform und Kombination voraus.

## Comments

- 11. Dezember 2026: Probe auf Windows x64 gestartet. [Versuchsanleitung und Ergebnistabelle](../research/codex-subscription/README.md).
- 11. Dezember 2026: Windows x64 bestätigt. Der offizielle Browser-Callback lieferte den geprüften Plan-Scope, und Codex CLI 0.175.0 schloss den Stream über `openai_chatgpt_plan` erfolgreich ab. Die Erneuerungsberechtigung wurde widerrufen. macOS arm64 und der Live-Kontingentfehler bleiben offen.
