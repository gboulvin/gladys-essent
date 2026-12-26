# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- First version of the Essent integration, created from the Gladys JavaScript template.
- Electricity and gas devices with the current price, the next hour price and the lowest, average and highest price of the day, read from the public Essent dynamic prices API (Netherlands, cloud, no account).
- `price_changed` scene trigger, fired at each new hourly tariff with the price level of the day.
- `refresh_prices` and `find_cheapest_hour` scene actions.
- `essent_prices` dashboard widget: current price, level, cheapest hour and curve of the coming hours.
- Price shown with or without VAT (configuration), and a button to test the connection.
- Descriptions and texts in English, French, German and Spanish; documentation in the four languages.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demonstration devices, weather driver and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-essent/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/gboulvin/gladys-essent/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/gboulvin/gladys-essent/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-essent/releases/tag/v1.1.0
