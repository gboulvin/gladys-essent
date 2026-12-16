# Essent

Essent dynamic electricity and gas prices (Netherlands): current rate and coming hours

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Essent** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

The integration reads the public Essent dynamic prices (Netherlands only, no account or API key needed). In the **Configuration** tab, choose the price shown: including or excluding VAT. The **Test the connection to Essent** button checks that the service answers.

## Usage

Discover the devices: **Essent electricity** and **Essent gas**. Each one has the current price, the next hour price and the lowest, average and highest price of the day (in euros per kWh or per m³). They refresh every minute, and the tariffs change on the hour. Tomorrow's prices are published by Essent in the afternoon.

## Scenes and dashboards

- **Trigger** _Hourly price changed_: starts when a new hourly tariff begins. Filter on the energy and the level of the price (low, medium, high: the position in the day's range). Variables: energy, level, price, next_price, unit.
- **Action** _Refresh Essent prices_: fetches the latest prices (outputs `electricity_price`, `gas_price`).
- **Action** _Find the cheapest hour_: finds the cheapest hourly tariff within the next hours (outputs `start`, `hours_from_now`, `price`, `unit`).
- **Widget** _Essent prices_: the current price, the level, the cheapest hour and the curve of the coming hours for electricity or gas, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-essent/issues).
