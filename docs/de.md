# Essent

Dynamische Essent-Strom- und Gaspreise (NL): aktueller Tarif und kommende Stunden

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche nach **Essent** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Die Integration liest die öffentlichen dynamischen Preise von Essent (nur Niederlande, kein Konto und kein API-Schlüssel nötig). Wähle im Tab **Konfiguration** den angezeigten Preis: mit oder ohne MwSt. Die Schaltfläche **Verbindung zu Essent testen** prüft, ob der Dienst antwortet.

## Verwendung

Es entstehen die Geräte **Essent electricity** und **Essent gas**. Jedes liefert den aktuellen Preis, den Preis der nächsten Stunde sowie den niedrigsten, durchschnittlichen und höchsten Preis des Tages (in Euro pro kWh oder pro m³). Sie werden jede Minute aktualisiert, die Tarife wechseln zur vollen Stunde. Essent veröffentlicht die Preise für morgen am Nachmittag.

## Szenen und Dashboards

- **Auslöser** _Stundenpreis geändert_: startet, wenn ein neuer Stundentarif beginnt. Filter: Energie und Preisniveau (niedrig, mittel, hoch: Position in der Tagesspanne). Variablen: energy, level, price, next_price, unit.
- **Aktion** _Essent-Preise aktualisieren_: ruft die neuesten Preise ab (Ausgaben `electricity_price`, `gas_price`).
- **Aktion** _Günstigste Stunde finden_: findet den günstigsten Stundentarif der kommenden Stunden (Ausgaben `start`, `hours_from_now`, `price`, `unit`).
- **Widget** _Essent-Preise_: aktueller Preis, Niveau, günstigste Stunde und Kurve der kommenden Stunden für Strom oder Gas, mit Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-essent/issues).
