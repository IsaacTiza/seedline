# Seedline API (v3)
Formal finance access (bank account) likelihood + Energy efficiency score (proxy) for Nigerian SMEs. Data: PeopleSuN 2021 (CC BY 4.0, doi:10.7910/DVN/GTNEJD), shipped in `data/clean_data.csv`. Node 20+, MongoDB.
**Local:** `npm install`, copy `.env.example` to `.env` (set `MONGODB_URI`), `npm run setup` (loads CSV, trains, evaluates, stores; `npm run setup -- synthetic` for flagged demo data), `npm start`, `npm test`. Windows: `setup.bat`, `start.bat`.
**Production (Render/Railway):** create an Atlas database, set the same env vars on the host (`MONGODB_URI`, `MONGODB_DB=seedline`, `CORS_ORIGIN=<frontend URL(s), comma-separated>`, `LOG_PREDICTIONS`, `NODE_ENV=production`; the host sets `PORT`). Run `npm run setup` ONCE from your laptop with `MONGODB_URI` pointing at that Atlas database. The host then only runs build `npm install`, start `npm start` (no CSV needed). If `mongodb+srv://` fails with a DNS/SRV error, use Atlas's standard non-SRV string and check the IP allowlist.
**Endpoints:** `GET /health`, `GET /options`, `POST /predict`, `GET /segments?zone=&sector=&size=`, `GET /zones`, `GET /metrics`.
```
curl -X POST $API/predict -H "content-type: application/json" -d '{"zone":"North West","state":"Kano","sector":"Food","firm_age":5,"employees":2,"owner_age":40,"owner_experience_years":10,"owner_education":"Secondary or vocational","asset_value_ngn":800000,"monthly_salary_bill_ngn":120000,"premises_length_m":6,"premises_width_m":5,"n_appliances":5,"grid_connected":true,"generator_use":true,"outage_days_per_month":8,"monthly_energy_spend_ngn":20000}'
```
PowerShell: `Invoke-RestMethod -Method Post -Uri "$api/predict" -ContentType "application/json" -Body $json` (same JSON in `$json`).
Free hosts sleep when idle: the first request after a pause can take about a minute.
`npm run compare` prints Node vs scikit-learn evaluation. Limits: 3 of 6 zones, bank-account target (not borrowing), proxy score, not for real lending decisions.
