# Seedline data dictionary (`clean_data.csv`, 1,122 rows x 30 columns)
Source: PeopleSuN Nigeria enterprise survey, 2021 (Pelz, Chinichian, Neyrand & Blechinger 2023, Scientific Data 10:273, CC BY 4.0, doi:10.7910/DVN/GTNEJD). Rebuilt from raw with `tools/build_clean_data.py`. Variables firm_age, employees, sector, outage days and generator use reproduce the analyst's file exactly (checked row by row).

| Column | Source (q-code) | Definition | % blank | Role |
|---|---|---|---|---|
| country, year | constant | Nigeria, 2021 | 0 | context |
| eaid | eaid | enumeration area id (about 5 businesses per area) | 0 | used only to group cross-validation |
| zone, state | zone, state | geopolitical zone (3 zones), state (12 states) | 0 | context, segments |
| sector | q201 | Food, Retail, Trades, Digital, Agricultural, Other / multiple, Unspecified (blank q201) | 0 | predictor (one-hot) |
| firm_age | q203 | 2021 minus opening year, capped 0-60 | 0 | predictor |
| employees | q211 | full-time employees excluding owner (96/98/99 blank) | 0.3 | predictor |
| owner_female | q213_1 | 1 = female owner (diverse/blank = blank) | 0.1 | predictor |
| owner_age | q213_2 | years, 16-90 | 0 | predictor |
| owner_experience_years | q213_3 | years of business experience | 0 | predictor |
| owner_tertiary_edu | q213_4 | 1 = NCE, polytechnic/professional, first or higher degree | 0 | predictor |
| owner_secondary_edu | q213_4 | 1 = SS/JS-upper, lower/upper 6, teacher training, vocational, modern school | 0 | predictor |
| log_assets | q210 | ln(1 + approximate value of all assets in NGN, floor 1,000) | 0 | predictor |
| log_wage_bill | q212 | ln(1 + monthly salary bill incl. owner, NGN) | 0 | predictor |
| log_premises_m2 | q205_1 x q205_2 | ln(1 + premises length x width, m2) | 0 | predictor |
| grid_connected | q301 | 1 = uses national grid | 0 | predictor |
| generator_use | q301 option 5 | 1 = uses an electric generator (use, not ownership) | 0 | predictor |
| solar_use | q301 options 3, 4 | 1 = solar home system or lantern | 0 | predictor |
| no_grid_outage_data | derived | 1 = outage data structurally missing (no grid/mini-grid) | 0 | predictor |
| outage_days_per_month | q307_4, q306_4, q301, q302 | outage-days in last 7 days x 30/7 (not outage events) | 8.0 | predictor (median fill + flag) |
| grid_hours_per_day | q307_3 | hours of national-grid supply per day (grid users) | 9.3 | predictor (median fill) |
| n_appliances | q401, q403 | count of common appliances in use | 0 | predictor |
| high_power_machinery | q404 | 1 = uses high-power machinery | 0 | predictor |
| energy_spend_usd_month | q305_6 + q306_10 + q307_10 + q309 | total typical monthly energy spend in USD (NGN / 410, approximate 2021 official average; missing parts counted as 0) | 0 | derived |
| energy_spend_per_worker_usd | derived | energy_spend_usd_month / (employees + 1) | 0 | predictor (log1p) |
| resource_efficiency_score | derived | 100 x [0.5 x (1 - pct_rank(energy spend per worker)) + 0.25 x (1 - generator_use) + 0.25 x (1 - pct_rank(outage_days)); missing outage = 0.5]. PROXY | 0 | output, not a predictor |
| **uses_formal_finance** | q214 | **PRIMARY TARGET.** 1 = enterprise has a bank account at a formal institution. 663 positives (59.1%) | 0 | target |
| formal_credit_source_known | q216 | 1 = names a formal credit source and not "cannot get a loan" (49.6%). Weak signal (AUC about 0.56); descriptive only | 0 | not used |
| equipment_loan_formal | q406, q406_1 | analyst's proxy: formal equipment loan; 12 positives (1.1%); unusable | 0 | not used |

Never use as predictors: q214*, q215*, q216, q217* (mobile money), q406* or any finance-module question.
Not available in the survey: annual sales, exports, audited statements, top-manager gender, energy cost share of sales.
