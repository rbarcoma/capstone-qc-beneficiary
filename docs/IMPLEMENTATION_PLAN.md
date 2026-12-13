# IMPLEMENTATION_PLAN.md

**Repo:** `capstone-qc-beneficiary` · Last updated: 2026-11-19

Incremental, phase-gated plan. **No phase is complete because its Figma design exists.** Completion requires code + passing checks + verified progress entry. Status: `Not started` unless marked otherwise.

## P0 — Project audit and environment verification

- **Objective:** prove the dev environment and checks actually run.
- **Existing:** starter kit verified by audit (`docs/PROJECT_CONTEXT.md` §4); `.env` configured for Sail MySQL (forwarded port 3309, DB `capstone_qc_beneficiary`).
- **Tasks:** 1) `./vendor/bin/sail up -d` and confirm MySQL connectivity. 2) `php artisan migrate:fresh` **on local dev only** (starter data only). 3) Run `composer test`, `npm run types:check`, `npm run build` and record results in `docs/IMPLEMENTATION_PROGRESS.md`. 4) Seed an initial admin user (seeder, documented credentials path).
- **Acceptance:** all checks pass with recorded output; no red baseline.
- **Status:** Complete (2026-11-13; verified results in `docs/IMPLEMENTATION_PROGRESS.md`; initial Admin seeding landed in P2)

## P1 — Shared UI layout, branding, and Figma design system

- **Objective:** starter shell matches the verified Dashboard frame (node `2024:3`).
- **Existing:** shadcn sidebar/header shell (`resources/js/components/`), placeholder dashboard page.
- **Tasks:** 1) Map tokens: navy `#173A7A`, background `#F5F7FB`, Inter, 262px sidebar, 70px topbar → Tailwind 4 theme in `resources/css/app.css`. 2) Brand sidebar/header ("QC Energy DSS"; fix APP_NAME typo `DSS Enegy QC` — needs user go-ahead, touches `.env`). 3) Adapt dashboard page structure to the frame (KPI card grid, readiness table, buttons) with **real empty states**. 4) Confirm grouping pattern for nav (role-driven later).
- **Depends on:** P0. **Testing:** `npm run types:check`, build, visual check vs frame.
- **Status:** Complete (2026-11-13; see `docs/IMPLEMENTATION_PROGRESS.md` P1 entry)

**Public entry refinement (2026-12-12, complete within verified UI scope):** user-authorized public page expanded with sticky/mobile navigation, eight capability cards, four-step workflow, role/pilot/integrity/FAQ/contact sections, sample-only illustration and QC browser icons. Reuses existing tokens/components/routes, with official shadcn Accordion added and no existing dependency version upgrade. No new module or backend/auth change. Types/scoped lint/format/build and97 isolated browser checks passed;9 axe scans report0 violations, with verification limits and out-of-scope title/shared-logo findings recorded in the December12 progress entry. Prior December11 backend regression results remain historical; no new backend suite was run for this task.

## P2 — Authentication, role-based access, and building-level permissions

- **Objective:** five roles + building-level access, server-enforced.
- **Existing:** Fortify auth fully working (starter tests cover it) — preserve.
- **Tasks:** 1) `role` column migration + `App\Enums\UserRole` + reversible `down()`. 2) `buildings` + `user_building` migrations (`docs/DATABASE_DESIGN.md` §2.1). 3) Policies/middleware per `docs/ROLES_AND_PERMISSIONS.md` §3. 4) Users & Access admin UI (Figma frame pending inspection — inspect first). 5) Role/allowed-buildings shared via `HandleInertiaRequests`.
- **Depends on:** P1. **Testing:** feature tests for each permission pair (allowed/denied, server-side); `composer test`.
- **Status:** Complete (2026-11-14; see `docs/IMPLEMENTATION_PROGRESS.md` P2 entry. Note: the frame is a role/matrix reference page — user CRUD/role-assignment UI does not exist in Figma and was not built; entity-level policies land with P3+ entities.)

## P3 — Building and meter registry

- **Tasks:** `meters` migration (restricted account reference), CRUD controllers (Wayfinder pattern), registry UI (Admin `2024:176`, Facilities `2024:7413` inspected), pilot seeds HIGHRISE/TREASURY.
- **Depends on:** P2. **Testing:** CRUD + authorization tests.
- **Status:** Complete (2026-11-14, re-verified by P3 completion audit). Admin building/meter create/update/soft-remove, blocked building removal while meters remain, masked multi-meter listing, working registry filter, Facilities read-only variant, and assigned-building dashboard queries verified. The earlier completion entry lacked edit/delete; the continuation closes those gaps. Modal/edit/remove designs are absent: shadcn dialogs and Admin-only table actions are documented extensions. Monthly records and verified coverage queries belong to P4.

**P3 presentation/cleanup refinement (2026-12-13, Existing and verified within scoped technical checks):** Buildings & Meters reuses shared summaries, Info, responsive table/filter/pagination and theme patterns while retaining its existing controller/forms/privacy/role/history guards. User-requested Test Building cleanup was a narrowly guarded, audited local soft archive of its building/meter only; all billing history and official building sources retained, no migration/general archive feature.54 related tests, frontend/build and responsive/form/dark browser follow-ups passed; detailed evidence and prior unrelated check limits are recorded in handoff/progress.

**P3 latest user-requested refinement (2026-12-13):** Verification Queue card/table presentation and in-building-dialog saved meter management supersede the earlier compact table controls. Explicitly approved shared references across buildings use reversible, guarded migration000018 and building-scoped validation; meter IDs/history stay unchanged. Full backend431 tests:428 passed/3 existing skips, frontend/static/build and migration source-preservation checks passed. Admin-only private saved-reference reads are an intentional user-requested edit capability; normal lists/read-only roles remain masked. Browser verification and final limits are in the latest progress entry.

**P3 latest modal correction (2026-12-13):** Edit uses one prefilled building/meter form and one atomic Save changes. The user removed the duplicate saved-meter summary, separate meter Edit/Save controls and Add another meter block from Edit; new-building first-meter setup remains. No schema/normal-data changes. Targeted51 tests/635 assertions, frontend/static/build and42 browser checks/9 axe scans passed; current evidence/limits in progress.

## P4 — Data Management, validation, and verification

- **Tasks:** 1) CSV upload per proposal Appendix A template (columns: building_code, month, kwh, billed_demand_kw, cost_php, power_factor, notes). 2) Row-level validation; duplicate/missing month detection. 3) Draft→verified workflow + `monthly_record_revisions` audit. 4) `audit_logs` table + events. 5) Synthetic Demo loader, isolated + flagged. 6) UI (frames pending inspection).
- **Depends on:** P3. **Testing:** validation edge cases (invalid, duplicate, missing, late bill), permission tests, correction-preserves-history test.
- **Status:** **Complete (2026-11-14)** — CSV/manual intake, atomic validation, duplicate rejection/gap warnings, Draft→independently verified workflow, reasoned corrections with revisions/audits, stale-version guards, presentation-only isolated synthetic demo, real summary counts and UI (`2024:316` + `2024:481`) verified. Full suite 114 total / 111 passed / 3 pre-existing skips; types/build/lint and test-database browser workflow passed. Automated outlier thresholds, overdue timing, preprocessing and forecast eligibility are not P4 claims.

## P5 — Preprocessing and Energy Analytics

- **Tasks:** 1) NASA POWER weather provenance/ingestion (user approved T2M/RH2M/PRECTOTCORR/ALLSKY_SFC_SW_DWN). 2) Versioned verified-only datasets. 3) Trends/MoM/YoY, actual costs, intensity, conditional load factor and common-period comparison. 4) UI: `2024:607`, `2024:776`, `2024:938` inspected.
- **Depends on:** P4. **Testing:** analytics unit tests with fixture data; "verified-only" leakage tests.
- **Status:** **Complete (2026-11-14)** — weather contract/live ingestion, retained lineage, complete-building validation, past-only lags, stale-data suppression, analytics/comparison and UI verified. Final backend 144 total / 141 passed / 3 existing skips, types/build/lint/browser checks green. No real billing history imported.

**P5 latest Comparison chart refinement (2026-12-13):** user corrected the area request to single-month grouped bars. Use existing common verified selected-period rows, one chart-header period Select, kWh labels and source-derived shares/tooltip/legend with truthful zero handling. Unused six-month projection removed. Existing source/access/staleness/cost/table contracts retained.30 tests/631 assertions, scoped static/build and45 browser checks passed; evidence/contrast-tool limits in progress. No schema/normal-data/dependency change.

## P6 — ML forecasting and model evaluation

- **Tasks:** 1) Python service scaffold (subprocess; pandas/numpy/scikit-learn; JSON contract). 2) Feature building + walk-forward evaluation. 3) **Linear Regression primary** per `docs/ML_AND_DSS_RULES.md` §4; baselines for comparison. 4) `forecasts`/`forecast_results`/`forecast_errors` storage with model version. 5) Eligibility gate (verified month + sufficiency) → data-sufficiency notice instead of number. 6) UI (frames pending inspection).
- **Depends on:** P5. **Testing:** Python tests ported deliberately from capstone `Python/test_predict_*.py`; Laravel contract tests; **no fabricated metrics**.
- **Status:** **Complete (2026-11-14)** — worker retained; versioned storage, reviewed/final locked issuance checks, idempotency, finite/source-matched output validation, realized-error retraction/reconciliation and scoped UI verified. Backend168 /165 passed/3 existing skips, Python7, types/build/lint/browser checks passed. Optional model promotion/scheduling remain separately proposed; see worker README for guard/band semantics.

## P7 — Decision Support and renewable-energy pre-assessment

- **Current technical status (2026-11-19): development and synthetic UAT Existing and verified.** The application evaluator, reviewed configuration/per-subject workflow and explicit Solar installation inputs are complete within the approved development contract. Synthetic UAT passed20 checks with exactly3 actions for3 accepted subjects; see `DSS_UAT.md` and ML/DSS §5.11. Operational activation, real tariffs/thresholds/targets and City Hall approvals remain blocked. Earlier dated P7 checkpoints below describe their original scope; they are not instructions to rebuild the evaluator.

- **R1 approved development contract items1–4 (2026-11-18, Existing and verified):** additive migration000015 (4 tables, no legacy backfill), separate customer accounts/services, retained versioned billing evidence, independently authorized internal draft/verify with atomic audit, exact-cent classification/reconciliation and source-hash/version checks. Read-only historical gross/net-service rates with complete-meter coverage, explicit window gaps/weighted sums and existing cost RBAC; no future-price assumptions or warning activation. New23 tests/304 assertions; full332 total/329 passed/3 existing skips/4789 assertions, frontend checks and17 desktop/mobile browser scans passed. Local migration preserved52 existing tables/17 billing records; new tables empty. ML/DSS §5.8 defines verified bounds and remaining import/public-entry/future-tariff gates.

- **Tasks:** 1) Rules R1–R7 (reconcile count/units/triggers — conflict C5). 2) Evidence display + accept/reject/defer workflow + `recommendations`/`actions`. 3) Solar pre-assessment (screening-level only). 4) What-if arithmetic. 5) Configurable thresholds (if approved). 6) UI (Solar `2024:1584`, Decision Support `2024:1332` inspected).
- **Depends on:** P6. **Testing:** rule unit tests; decision audit tests.
 - **R3/R4 descriptive continuation (2026-11-17, Existing and verified):** user-authorized exploratory actual-only three-month means, explicitly unapproved methods. R3 complete building kWh and R4 separate billed kW, source evidence, missing/draft/partial/zero handling; no triggers/classifications/priorities/actionable rows. R2/R7/R6 and workflow preserved. Final299 total/296 passed/3 existing skips/4039 assertions, frontend checks and19 desktop/mobile scans passed. Operational validation/activation still blocked; ML/DSS §5.6 defines the boundary.
 - **R5 review-only prototype continuation (2026-11-17, Existing and verified):** user-approved review-only prototype of the proposed R5-01–R5-07 conservation catalogue. `ConservationCatalogue` renders seven fixed unapproved entries in catalogue order, evidence availability mapped from verified R2/R3/R4 outputs only, all external requirements/named approval not_assessed, limitations and proposed owners shown; no selection/ranking, benefit estimate, priority, recommendation, decision, action or migration; null fingerprint retained. Final309 total/306 passed/3 existing skips/4485 assertions, frontend checks and17 state/viewport browser scans (0 violations/errors/overflow; 205 scoped color samples ≥5.46:1). Catalogue ownership, per-entry approval, eligibility/targets, saving assumptions and activation remain blocked; ML/DSS §5.7 defines the boundary.
- **Status:** **Partially Existing and verified; rule-policy blocked (2026-11-14).** Explicit-assumption scenarios and audited Energy Manager decision/action workflow + scoped UI verified. Full backend187 /184 passed/3 existing skips; Python7, types/build/lint/browser checks passed. Default-null policy configuration prevents production decisions even on stored evaluated rows. Exact C5 rule/threshold/evidence/priority contract and tariff inputs unresolved; no generator or policy invented. Action outcome/lifecycle UI stays P8.
- **Approved bounded continuation (2026-11-17, Existing and verified):** R2 descriptive current-issued-next-month versus same-building latest complete verified comparison (signed kWh/%; null % on zero reference); R7 automatic non-actionable current coverage/eligibility notices, including no-forecast/empty/gap/partial/weather/stale/short/unissued states. Existing DSS/R6 UI and decision/action workflows retained. No migration, actionable recommendation generator, priority/threshold or policy activation; null fingerprint retained. Final288 total/285 passed/3 existing skips/3625 assertions, frontend checks and11 state/viewport browser scans passed. Remaining rule/alert/notice-history approvals in ML/DSS §5.5; P7 is not blanket complete.

- **Approved full-DSS continuation (2026-11-18, Existing and verified):** the two confirmed essential contracts are implemented in migration `000016` + `DssConfigurationWorkflow`: versioned tariff/rule/catalogue/R5-review configuration with independent Admin/EM approval, Budget-only tariff-source confirmation bound to the content hash, explicit revoke and immutable events/audit (`runtime_activated: false`), plus per-subject recommendation identity (building default, R4 `meter:<id>`, R5 `catalogue:R5-0x`). `dss-configuration` and `billing-evidence` pages expose the review/evidence workspace under module+role enforcement; no runtime policy, alert, priority, actionable advice or import is activated (null fingerprint retained). New coverage: `DssWorkspaceTest` 15/15 (170 assertions), `DssReviewMigrationTest` actual MySQL up/down/reapply + lossy-rollback guard; full348 total/345 passed/3 existing skips/5012 assertions, frontend checks and9 browser scans (0 violations/JS errors/overflow; 72 contrast samples ≥5.62:1) passed. Local `000016` apply preserved users/buildings/meters/records/forecasts. ML/DSS §5.9; remaining activation/operational gates unchanged.

### Approved M12 continuation — Budget Planning (2026-12-10)

**Existing and verified minimum module:** one read-only page using current P6 forecasts and stored empirical bounds, reviewed tariff records and a separate deployment-managed authorization contract. Exact decimal/half-up estimates, role/module/building security, unavailable states and tariff/run provenance are implemented; no migration, forecast generation or DSS activation. Module access is available to Admin/EM/Budget/Viewer while the authorization list remains empty. Actual tariff deployment still requires named approval; no annual/fiscal budget engine is implied. See ML/DSS §5.12 and the December10 progress entry for exact checks. Existing P7/P8 operational-policy and Reports/Solar gates are retained.

## P8 — Reports, Audit Logs, and operational enhancements

- **Tasks:** reports (executive summary PDF, Excel export — **verify before treating as complete**, proposal Table 20 #9), alerts/notifications (Table 12), action tracker UI, settings (thresholds/tariffs/targets — tariff source is an open item), audit log viewer, system health.
- **Depends on:** P4–P7 subsets. **Status:** **Unblocked scope Existing and verified; gated enhancements pending (2026-11-15)** — audit viewer, scoped minimal Action Tracker, INTERNAL PDF/Excel Reports, current-source in-app Notifications, Admin measured System Health and Admin/EM read-only System Settings verified. Final backend243 /240 passed/3 existing skips, Python7, frontend/browser checks passed. No migration after `000012`. Numeric settings/SMTP/scheduled notifications/overdue/error-tolerance and optional delegated lifecycle retain their contract/dependency gates. C5 generator disabled, no automatic savings attribution or production-readiness claim.

**Reports presentation/content refinement (2026-12-12):** Existing and verified within scoped UI checks. Uses actual report metadata for summary cards, responsive shadcn catalogue, explicit disabled reasons, formatted period and Info scope/accountability, with unchanged PDF/XLSX services/permissions/guards/audits. Real content review confirms conditional model/common workbook sheets and no supported budget export.14/183 Reports regressions, frontend/build, browser workflows and file/audit readback passed; shared dark-shell contrast/human acceptance limits remain documented. No new Reports/P7 capability or operational gate was activated.

**Approved Monthly Reports continuation (2026-12-13, Existing and verified within technical checks):** implemented the complete bounded list/filter/card/detail/review/print/PDF/Excel workflow from [MONTHLY_REPORTS_REVIEW.md](MONTHLY_REPORTS_REVIEW.md), preserving current detailed exports separately. No migration, immutable month-end archive, historical reconstruction, scenario/budget replay, forecast generation or activation. Monthly analytics require a current source-matching verified dataset; retained forecast/advice must match the selected period and pass original source validation. Final source/actor/scope checks and preparation audits apply to monthly files and print previews. Final verification is recorded in handoff/progress; existing office/operational gates remain separate.

## P9 — Integration, security, testing, and final review

- **Tasks:** end-to-end monthly cycle test (§11.1 8 steps), security pass (HTTPS/least-privilege/backups = production decisions; several are Blocked on City Hall choices), accessibility + responsive checks, full `composer test` + types + build, documentation refresh.
- **Status (2026-11-19): scoped technical integration/security audit Existing and verified; operational readiness Blocked-requires human/City Hall acceptance and deployment evidence.** Preserved prior accessibility and completed DSS UAT. Fixed one reproduced omission in route-role denial auditing; added auth/module-route coverage and evaluator CSRF regression. Full362 tests/359 passed/3 existing skips/5390 assertions; Python7, types/lint/build, platform/dependency consistency and package advisory checks passed. The repository-wide formatter/aggregate CI gate remains red on existing formatting. Privacy/retention/office training, human screen-reader review, hosting/TLS/least privilege and encrypted backup/restore proof remain outstanding. `P9_VERIFICATION.md` now contains the proposal-linked audit matrix, technical-versus-approval gaps and operational acceptance sequence. No production configuration, data, policy activation or Git operation.

## Dependency graph

```
P0 → P1 → P2 → P3 → P4 → P5 → P6 → P7 → P8 → P9
             └───────────────┴─ (roles gate every UI action)
```

## Cross-references

- Verified progress per phase → `docs/IMPLEMENTATION_PROGRESS.md`
- Current handoff state → `docs/AI_HANDOFF.md`
