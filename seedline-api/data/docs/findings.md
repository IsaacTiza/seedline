# Seedline findings (real data, PeopleSuN Nigeria 2021, n = 1,122, 3 zones)

## Target
`uses_formal_finance` (bank account at a formal institution), 663 of 1,122 = 59.1%. Chosen over the analyst's equipment-loan proxy (12 positives) and the q216 perceived-credit proxy (weak, AUC about 0.56). It is account ownership, NOT borrowing.

## Model strength (scikit-learn reference, L2 logistic regression, 20 predictors + sector)
- Analyst's original 5 predictors only (sector, age, employees, generator use, outage days): AUC about 0.555 (near chance).
- With the rebuilt predictor set: AUC by held-out zone NW 0.655, NC 0.720, SS 0.686 (mean 0.687); 5-fold CV grouped by enumeration area AUC 0.712; PR-AUC 0.767 vs base rate 0.591; accuracy 0.663 vs majority baseline 0.591.
- Verdict: modest but real signal. Say "moderate", not "accurate".

## Supported numbers for the pitch
- 59% of surveyed businesses have a formal bank account; by zone: North West 45%, North Central 62%, South South 71%.
- Owner education is the strongest driver: 78.5% of businesses with a tertiary-educated owner have an account vs 48.5% of others.
- 58% of businesses use a generator; 91% use the national grid; average outage-days about 22 per month (median 30; estimated from a 7-day recall).
- Energy-frugal businesses are LESS banked: account rate 52% in the most energy-efficient third (by the proxy score) vs 70% in the least efficient third. The score partly reflects business scale (low spend = smaller, poorer businesses), so call it a proxy. This creates a large "Green-not-bankable" segment that a lender could target.
- Top model drivers (standardized coefficients, full-sample fit): owner tertiary education (+0.92), owner secondary education (+0.48), energy spend per worker (+0.45), firm age (+0.24), generator use (-0.24), wage bill (+0.24), owner experience (-0.24).

## Do NOT claim
- That generators or poor power cause lower finance access: raw generator users have MORE accounts (63.6% vs 52.9%); the negative coefficient only appears after controlling for the other variables.
- That the efficiency score measures sustainability directly; it is built from energy spend per worker, generator use and outage-days.
- Anything about loans or credit history, or nationwide results.

## Limits (state upfront)
3 of 6 geopolitical zones; rural and peri-urban, grid-electrified businesses; 2021 energy survey; no sales, export or audit data; small sample (1,122); 35 of 59 zone x sector x size segments have 8 or more firms; correlation not causation; not for real lending decisions.
