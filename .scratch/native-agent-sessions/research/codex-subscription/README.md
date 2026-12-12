# Codex-Abo · Versuch für Ticket 01

Stand: 11. Dezember 2026 · [Ticket 01](../../issues/01-codex-abo-zugang-nachweisen.md)

Der lokale Einmalversuch prüft die für Minimap vorgesehene Nutzung unter dem ChatGPT-Abo. Der dokumentierte Weg registriert den Open-Source-Client mit Sign in with ChatGPT und übergibt das autorisierte Token an den offiziellen Codex App Server. Der Test gilt für die lokale Ausführung unter Nutzerkontrolle und kostenlosen Zugang zu dieser Funktion. Die Nutzungsbedingungen unterscheiden weitere Vertriebs- und Betriebsformen. [SIWC-Übersicht](https://developers.openai.com/siwc/token-sharing-open-source), [SIWC-Bedingungen § 3.1](https://openai.com/policies/sign-in-with-chatgpt-terms/#3-siwc-scope-specific-terms), [App-Server-Anbindung](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)

## Versuch

1. Mit Node 24 `node probe.mjs --self-test` ausführen. Die synthetischen Testfälle prüfen fehlende Autorisierung, fehlende Abo-Freigabe und den Ausschluss eines geerbten API-Schlüssels.
2. `node probe.mjs <absoluter Pfad zur Codex-Binärdatei>` starten. Das Programm meldet die Adresse seines lokalen HTTP-Listeners.
3. Die Testperson öffnet diese Adresse im eigenen Browser, wählt **Continue with ChatGPT**, meldet sich bei OpenAI an und entscheidet dort über den ChatGPT-Plan-Zugriff. Der Listener ist an `127.0.0.1` gebunden. Der Versuch prüft State, PKCE und das signierte ID-Token mit Aussteller, Zielgruppe, Ablauf und Nonce. Der vom Anbieter ausgegebene Client ist an das authentifizierte Konto und den gewählten Workspace gebunden. [Registrierung und Anmeldung](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
4. Bei bestätigtem Plan-Scope fragt die Probe den Modellkatalog des Kontos mit dem Abo-Token ab. Der isolierte App Server wird mit diesem Token und dem dokumentierten Plan-Provider gestartet. Erst ein Stream mit dem festen Antwortmarker und einem bestätigten erfolgreichen Abschluss zählt als Nachweis. Die Modellliste allein ist kein Nachweis. [Modelle und Inferenz](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)
5. Die Zeile `RESULT` liefert die bereinigten Nachweise. Der Test sendet keine Projektdateien. Er übernimmt weder bestehende CLI-Anmeldungen noch API-Schlüssel. Tokens bleiben im Prozessspeicher, werden weder ausgegeben noch dauerhaft gespeichert und der Versuch widerruft die erneuerbare Sitzung am Ende. Die im Browser angelegte Client-Registrierung ist davon getrennt und kann in den ChatGPT-Einstellungen entfernt werden. [Konten und Sitzungen](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions)

Ein dauerhafter Anmeldespeicher, Refresh und Thread-Wiederaufnahme gehören zu den Folgetickets. Dieser Versuch startet einen flüchtigen Thread in einem leeren Testordner und verlangt eine neue Einwilligung bei einem neuen Versuch. Die Host-ID bleibt lokal stabil.

## Ergebnisse

| Plattform | Runtime | Befund | Evidenz |
| --- | --- | --- | --- |
| Windows x64 | Codex CLI 0.175.0 | Bestätigt | Beim zweiten Versuch kam der OAuth-Callback an. ID-Token und Plan-Scope wurden bestätigt. `gpt-6.2-sol` lieferte sieben Stream-Deltas, den Marker `MINIMAP_SUBSCRIPTION_OK` und den Abschluss `completed` über `openai_chatgpt_plan`. Der Widerruf des Refresh-Tokens wurde bestätigt. |
| macOS arm64 | — | Nicht getestet | Ein lokaler macOS-Lauf steht aus. |

Der erste Anmeldeversuch lief ohne Callback ab. Die Testperson schloss den zweiten Versuch im normalen Chrome-Fenster ab. Die genaue Abo-Stufe wurde im bereinigten Ergebnis nicht erfasst. Ein realer Kontingentfehler wurde noch nicht beobachtet. Der Ausschluss eines API-Schlüssels im Kindprozess ist mit einem synthetischen Wert geprüft.
