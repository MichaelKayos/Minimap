# Einen Agentenanbieter ergänzen

Rezept zu [ADR 0020](../adr/0020-agent-provider.md). [ProviderInstance](../../src/main/ports/provider-instance.ts) bündelt die Module. Das [Register](../../src/main/providers/index.ts) entsteht im [Zusammenbau](../../src/main/app/provider-registry.ts). Die bestehenden Ports [AgentProvider](../../src/main/ports/agent-provider.ts) und [NativeAgentProvider](../../src/main/ports/native-agent-provider.ts) liefern den Hintergrundweg, Turns und Chat. [Konformitätsprüfung](../../tests/agent-providers/conformance.ts) und [gemischte Instanz](../../tests/unit/main/providers/conformance.test.ts) zeigen das Vorgehen.

1. Im [Vertrag](../../.scratch/agent-providers/specs/architektur.md) die kleinste unterstützte Kombination bestimmen. Beispiel für den Referenz-Fake unter tests/fakes ist eine lokale CLI mit fester ID, konfigurierbarer Verfügbarkeit und direktem Terminal. Ohne Konto, Attach, Verlauf oder Resume.
2. Installation im Adapter auflösen. Version, konfigurierten Pfad und Kompatibilität prüfen. Die Probe darf keine Anmeldung oder Modellanfrage auslösen.
3. Eigene Daten an den Rändern mit Valibot prüfen. Wirksame Fähigkeiten und geschlossene Gründe liefern. Nur bestätigte Optionen übernehmen. Unbekannte Werte bleiben gesperrt.
4. Hintergrundstart mit Attach, Direktstart über den PTY-Port oder nativen Ablauf wählen. Zugang über den gemeinsamen Besitzschutz führen. Bei unbekannter Thread-ID keine laufende fremde Session zuordnen.
5. Provider-Ereignisse und Fehler im Adapter abbilden. Bei Verlauf und Discovery Seiten, Quellfilter, Abbruch, Aliasauflösung und Duplikate testen. Rohdaten und Zugangsdaten verlassen den Adapter nicht.
6. In host-parts.ts bereitstellen, in compose.ts je App registrieren. Die Testvariante durch dieselbe Einspeisung ersetzen. Neue Ports und Grenzen wie im [Adapterrezept](port-mit-adapter.md) prüfen.
7. Deutsche und englische Katalogeinträge, barrierefreien Namen, Symbol und Konfigurationsschema hinzufügen. Die gemeinsame Auswahl muss ohne eigene Verzweigung funktionieren.
8. Gemeinsame Tests mit Fake und Adapter ausführen. Für jeden unterstützten Weg Fehler, Reload, Abbruch, konkurrierende Fenster und ungewissen Besitz prüfen. Sprachneutrale aufgezeichnete Daten gehören bereinigt nach fixtures/.
9. Vor der Prüfspalte npm run check und npm run quality:change ausführen. Die [Matrix](../../.scratch/agent-providers/specs/kompatibilitaet.md) nach der getrennten Paketprüfung um Versionen, Systeme, Belege und Grenzen ergänzen.
