# Material Seeds

Material Seeds is an independent explorer for the public McKenzie Seeds Canada catalog. Browse seeds and other store products, filter for available items and cabinet fit, compare growing times and CAD prices, and go directly to the official merchant listing when ready to buy.

## Use it

- Search by name, crop type or growing tags. The Regex button tests and applies a bounded JavaScript expression independently of the text search.
- Filter by type, stock, budget, days, light or cabinet suitability. Sort by price, time, name or cabinet fit.
- Open Details for source-labeled maturity, harvest, bloom or germination, plant tags, variant inventory and a clear explanation of the cabinet rating.
- Star products to save them locally, or export all current matches to CSV.
- Use the in-app guide and [growing guide](site/docs.html) to understand the filters and data.

## Docker

Run `docker compose up -d --build` and open <http://127.0.0.1:8080>. Windows users can use `host.bat start`, `status`, `logs`, and `stop`. The provided Compose binds to loopback by default. To make it available on a trusted LAN, deliberately change the bind address and use the machine's LAN address. The catalog performs no purchasing, authentication, or personal-data collection.

For source development: `npm run preview` serves the static application with Python. `npm test` checks the catalog, search, sorts, ranges and export behavior. `npm run refresh` rebuilds the snapshot from the merchant feed and detail pages. GitHub Pages can serve the same files from the gh-pages branch. A separately opt-in Actions example is included in scripts/pages-workflow.example.yml. Branch-based hosting is a snapshot until you refresh and republish.

## Data and limits

Prices are in Canadian dollars. Stock and prices are storefront snapshots, not checkout quotes. The merchant's checkout, current prices, and availability are authoritative. The index covers the merchant's paginated public ecommerce feed, not store-level retail stock. Product images are shown from their official URLs, rather than copied into this repository. Merchant brands, product images, and listings are not covered by rights to this project's code.

Published harvest, maturity, and bloom milestones remain labeled. Unknown values are left blank. Indoor ratings are independent, conservative guidance for a compact cabinet, not a merchant claim or plant-care guarantee. Light, useful growing height, pot size, temperatures and pollination can change the outcome. Seeds grown as shoots or microgreens are not equivalent to mature vegetables.

The app works without an account. Search, saved products, guide progress and display preferences stay in the browser. The merchant image host receives image requests. Material Seeds is not affiliated with McKenzie Seeds.

## Coverage

The first version implements the catalog, browsing controls, private-to-browser settings, guided help, and static delivery described above. It does not claim parity with a desktop regular-expression suite, a translated interface, a verified Windows installer, or a published container image. See `FEATURES.md` for status.

## Other editions

- [Live catalog](https://ding-ding-projects.github.io/material-seeds/)
- [Windows portable catalog](desktop/README.md)
- [Windows deployment assistant](deployment-assistant/README.md)
- [Bootable Linux appliance](appliance/README.md)
- [Releases and checksums](https://github.com/Ding-Ding-Projects/material-seeds/releases)
- [Delivery status and limits](ROADMAP.md)
