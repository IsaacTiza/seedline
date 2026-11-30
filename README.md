# Seedline

**Finance-inclusion intelligence for lenders and small businesses.**
Seedline predicts how likely a Nigerian small business is to have formal finance access (a bank account), scores its energy efficiency, and places it in one of four segments with a recommended next step.

> # ⏳ WAKE-UP WARNING: THE FIRST LOAD TAKES ABOUT A MINUTE
>
> Seedline's API runs on a **free Render server that falls asleep when nobody is using it.**
> If you are the first visitor in a while, the dashboard will sit there looking frozen for **50 to 60 seconds** while the server drags itself out of bed, stretches, and boots up.
>
> **It is NOT broken. Please do NOT close the tab and do NOT keep refreshing.**
> Count to 60, grab some water, and the full dashboard will appear. After that, every click is instant.

**Live demo:** `https://seedline-puce.vercel.app`  |  **API health check:** `https://seedline-api.onrender.com/health`

---

## The problem

From a real 2021 survey of 1,122 small businesses in three Nigerian zones:

- **41%** have no formal bank account
- **58%** run on generators
- Grid outages average about **22 days a month**

Lenders cannot see which businesses are shut out of formal finance or how efficiently they use energy, so capital misses the firms that could grow responsibly. This supports **SDG 9.3** (small-business finance) and **SDG 12** (responsible resource use).

## What Seedline does

| Page | What you get |
|---|---|
| **Score** | Enter a business profile. Get finance-access probability, energy-efficiency score, segment (Ready+Green, Ready, Green-not-bankable, Needs support), recommended next step and the top reasons. |
| **Lender view** | Ranked "where to lend" view by zone, sector and business size. |
| **Transparency** | Validation metrics, model drivers, limits and data attribution. |

Recommended next steps: **green loan**, **account onboarding** or **efficiency coaching**.

## Data and method

- **Data:** PeopleSuN Nigeria enterprise survey (2021, CC BY 4.0, doi:10.7910/DVN/GTNEJD). 1,122 businesses, 3 zones. Cleaned file ships in `seedline-api/data/clean_data.csv`, with a data dictionary in `seedline-api/data/docs/`.
- **Target:** the survey has no loan question and the first proxy (equipment loans) had only 12 positives. We use **formal bank account ownership** (663 of 1,122). Finance questions are never used as predictors, to avoid leakage.
- **Model:** L2 logistic regression written in JavaScript and checked against a scikit-learn reference (`npm run compare`). About 20 predictors: owner education and age, asset value, wage bill, premises size, appliances, grid and generator use, outage days, energy spend per worker.
- **Validation:** leave-one-zone-out AUC 0.66 to 0.72. 5-fold CV grouped by enumeration area AUC 0.71, versus 0.555 for the original five variables.
- **Energy score:** transparent proxy from energy spend per worker, generator use and outage days.
- **Segments:** two thresholds (finance-access probability vs base rate; efficiency score of 60+), grouped by zone x sector x size.

## Honest limits

Moderate accuracy (about 0.7 AUC). 3 of 6 zones. 2021 data. The target is account ownership, **not borrowing**. The efficiency score is a proxy, not a direct sustainability measure. Correlation, not causation. **Not for real lending decisions.**

## Architecture

```
seedline-web/   React + Vite dashboard (deployed on Vercel)
seedline-api/   Node/Express API + ML pipeline (deployed on Render)
MongoDB Atlas   Stores the trained model, data and metrics
```

## Run locally

Requires Node 20+ and MongoDB.

```bash
# API
cd seedline-api
npm install
cp .env.example .env          # set MONGODB_URI
npm run setup                 # loads CSV, trains, evaluates, stores
npm start                     # http://localhost:3000

# Web (new terminal)
cd seedline-web
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:3000
npm run dev                   # http://localhost:5173
```

Windows: `setup.bat` then `start.bat` inside `seedline-api`.
Tests: `npm test`. Retrain on a new survey: `npm run setup` (one command).

## API

`GET /health` · `GET /options` · `POST /predict` · `GET /segments?zone=&sector=&size=` · `GET /zones` · `GET /metrics`

## Deployment notes

- **Render (API):** root directory `seedline-api`, build `npm install`, start `npm start`. Env: `MONGODB_URI`, `MONGODB_DB=seedline`, `CORS_ORIGIN=<Vercel URL>`, `NODE_ENV=production`.
- **Vercel (web):** root directory `seedline-web`, framework Vite. Env: `VITE_API_URL=<Render URL>`. `vercel.json` rewrites all routes to `index.html` so `/lender` and `/transparency` load on refresh.
- **Atlas:** allow Render's IP (`0.0.0.0/0` for the demo). Run `npm run setup` once against the Atlas database.

## Team

Team 276, 10Alytics Global Hackathon 2026, Finance Track. Isaac Adzape (team lead, full-stack developer) and Adigun Boluwatife Aisha (data analyst).

## License and attribution

Data: PeopleSuN, CC BY 4.0. Please cite the dataset DOI above.
