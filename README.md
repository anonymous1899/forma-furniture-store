# Forma | Furniture store

Browse and filter furniture, check dimensions, save a bag and reserve stock for next-day pickup. Staff can complete or cancel orders. Payment is collected at pickup.

![Homepage](desktop.png)

[Mobile view](mobile.png)

## Customer journey

![04-collection](04-collection.png)

![05-chair](05-chair.png)

![06-pickup](06-pickup.png)

Fictional brand with original AI-generated imagery. Use test information only.

## Start


Use Node 24+ and run `node server.mjs`. Visit http://127.0.0.1:4173/ for the website. The server uses built-in SQLite. Set STAFF_KEY to a long random secret of at least 20 characters before starting to enable /staff. Staff can review, complete and cancel tickets. Cancellations restore stock.

Set HOST, PORT and DB_PATH as needed. Use a persistent writable disk and one app instance. Before real orders, supply actual venue and pickup addresses, verify menu and allergen information, configure HTTPS, staff access, backups, abuse protection, notification delivery and a privacy and retention policy. This project has no live payment gateway. GitHub Pages cannot run the backend.

## Test

With Chrome installed, run `npm install --no-save playwright-core` then `node test.mjs`. Tests use an isolated in-memory database and update the screenshots.
