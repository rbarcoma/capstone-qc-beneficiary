# ROLES_AND_PERMISSIONS.md

**Repo:** `capstone-qc-beneficiary` · Last updated: 2026-11-18
**Current implementation (2026-11-14):** five roles + building assignments (P2), Admin-only registry management (P3), and P4 authorized CSV/manual intake, independent verification/correction/history are **Existing and verified**. Proposal status labels below describe their source, not implementation evidence for future modules.

## 1. Roles (proposal §6.1, Table 3)

| # | Role | Status in proposal | Typical user | Purpose |
| --- | --- | --- | --- | --- |
| 1 | **Admin** | Existing (capstone) | ICT / system administrator | Manage users, settings, data corrections, system health, audit logs |
| 2 | **Energy Manager** | Proposed | Engineering / facilities lead | Verify data, review forecasts, accept/reject/defer recommendations, set targets |
| 3 | **Facilities Personnel** | Proposed | Building staff | Encode/upload monthly data for assigned buildings |
| 4 | **Budget Officer** | Proposed | Budget office | Use forecast + cost estimates for budget planning, download reports |
| 5 | **Viewer / Executive** | Existing (capstone) | City leadership, department heads | View dashboards, forecasts, recommendations, reports |

**Implementation status in this repo:** **Implemented in P2 (2026-11-14).** `users.role` column (default `viewer`) + `App\Enums\UserRole`; `role:` middleware (`App\Http\Middleware\EnsureUserHasRole`, registered in `bootstrap/app.php`) for route groups; `buildings` + `user_building` pivot with `User::hasBuildingAccess()` / `allowedBuildingIds()` (building-level restriction; only Facilities Personnel is building-restricted per §2). Role + `roleLabel` + `allowedBuildingIds` shared to the frontend via `HandleInertiaRequests` — presentation only, enforcement stays server-side. Entity-level policies land with their entities (P3+). Permission-denied audit logging lands with `audit_logs` (P4+).

## 2. Permission matrix (proposed, from proposal §6.2 Table 4 — to be confirmed with City Hall offices)

| Capability | Admin | Energy Manager | Facilities Personnel | Budget Officer | Viewer |
| --- | :-: | :-: | :-: | :-: | :-: |
| Manage users and settings | Yes | – | – | – | – |
| Upload / encode monthly data | Yes | Yes | Own buildings | – | – |
| Verify uploaded data | Yes | Yes | – | – | – |
| Run or refresh forecast | Yes | Yes | – | – | – |
| View analytics | Yes | Yes | Own buildings | Yes | Yes |
| View forecasts & recommendations | Yes | Yes | Own buildings | Yes | Yes |
| Accept / reject recommendations | – | Yes | – | – | – |
| Set targets, tariffs, thresholds | Yes | Yes | – | – | – |
| View cost & budget estimates | Yes | Yes | – | Yes | Yes |
| Download reports | Yes | Yes | Own buildings | Yes | Yes |
| View audit logs | Yes | – | – | – | – |

Notes:
- "Own buildings" = building-level access restriction. Enforcement must be **server-side** (Eloquent global scopes / policies / middleware), never just hidden UI.
- This matrix is **Proposed** and requires City Hall confirmation before locking in.

## 3. Enforcement plan (when P2 is implemented)

**Registry saved-reference edit visibility (2026-12-13, user-authorized extension):** only fresh usable Admins with Buildings & Meters module access may fetch full saved legacy meter references through `GET buildings/{building}/edit`; the response is private/no-store and limited to non-removed meters of the requested non-removed building. It is loaded only when Edit building opens and removed from component state when the dialog closes. This explicitly supersedes the earlier blanket raw-reference exclusion only for Admin editing. Registry page props and all read-only roles retain masking. Existing role/module/building/account checks and audit mechanisms remain; report exports still exclude raw references.

**Current integration audit (2026-11-19):** the five-role baseline is implemented, with per-account module restrictions, persisted active/access-version/setup checks and verified M16 account management. Every registered domain-controller route is regression-checked for auth and module mapping. The application evaluator is Admin/EM-only; decisions remain EM-only; exact approved pins/current forecast are required and operational activations remain empty. The audit fixed missing sanitized route-role denial events for evaluation/configuration without changing grants. Office confirmation of the baseline/account/registration/retention defaults remains pending; see `P9_VERIFICATION.md`.

**R1 bounded foundation verified (2026-11-18):** historical monetary/rate DTO only for fresh usable Admin/Energy Manager/Budget Officer/Viewer with DSS module + building access; Facilities receives null server-side, no account/service/document/line-label leakage. New internal evidence draft/verify service requires fresh Admin/EM + verification-module/building/record permission; exact latest draft/version and independent evidence author/reviewer, bill confirmation, verified source/current hash and exact reconciliation. It does not verify/change the monthly bill. Existing intake/verification permissions remain unchanged; the 2026-11-18 workspace below adds the authorized HTTP routes without a new role grant. Future tariff approval permissions are not inferred from cost-view access; ML/DSS §5.8.

**Full-DSS configuration review verified (2026-11-18):** the `decision-support/configuration` index allows Admin, Energy Manager and Budget Officer (route `role:` middleware + DSS module). Drafting and submitting tariff/rule/catalogue/R5-review versions = Admin/EM only; Budget sees tariff subjects read-only, gets no draft action, and is denied rule/catalogue/review queries (403). **Approve/reject/revoke require a different Admin or Energy Manager** than the author (server-computed operations; self-review rejected). **Confirm tariff source is Budget Officer only**, once, on a submitted tariff authored by someone else, and binds the content hash; Budget cannot approve and Admin/EM approval of a tariff requires that confirmation. Every transition requires current state-version/content-hash/freshness/latest-version checks, is audited, and records `runtime_activated: false`; approval never activates policy. `billing-evidence` page = Admin/EM via the Verification module (Budget/Viewer/Facilities 403): evidence drafting/independent verification uses the existing fresh-actor, record/version, source-current and author≠verifier rules; **explicit service association is Admin only** and audited. Responses are private/no-store. Scoped denials are audited. No public intake, import, inferred mapping or new role grant.

**P5–P7 checkpoint:** preprocessing/build/weather sync + operational dataset lineage and forecast issuance/reconciliation = Admin/Energy Manager, server role/policy gates; analytics/comparison/forecast/scenarios = authenticated roles with Facilities building scope and cost suppression. Decision Support = all authenticated view roles, Facilities assigned-building non-cost recommendations only (R1/cost-marked rows excluded). Accept/reject/defer = **Energy Manager only**, including persisted-role recheck; Admin cannot decide. Matching evaluated policy/current source/version required; default production policy unavailable. Acceptance requires owner with recommendation/building visibility and an explicit due date. Decision history/action creation/audit are atomic; scoped route-role denials audited. Standalone action lifecycle editing remains P8.

**P8 audit viewer verified:** list + JSON historical evidence are **Admin only**, enforced by auth/role middleware and `AuditLogPolicy` on both endpoints. Energy Manager, Facilities, Budget Officer and Viewer are denied; scoped denials are recorded. Minimal list projection and on-demand snapshots use private/no-store responses. No audit edit/delete/export endpoint. Existing operational correction-history permissions remain as below. Report-download preparation and notification-read audit events are now implemented.

**P8 Reports verified (2026-11-15):** all five roles per proposal Table4; Facilities assigned buildings only, with actual costs/cost-derived fields and R1/cost-marked recommendations/actions excluded. Building policy and current persisted actor/assignments/content rechecked under locks after rendering; caller cannot select arbitrary historical dataset/run. INTERNAL/private/no-store PDFs/XLSX, no raw account refs/notes. Preparation audit required before successful release, no claim of client receipt. Empty summary allowed; billing/evidence require current sources. Budget/C5 outputs remain unavailable.

**P8 Notifications verified (2026-11-15):** proposal Table12 recipients, independent of report-view permissions. Energy Managers receive current draft/version and current-issued-run notices; Budget Officers current-issued-run notices only. Admin/Facilities/Viewer have no configured current notice type (no Admin override). Current persisted role governs reads and locked read-state writes; personal unique user/key receipts, mark only reviewed current identities, no client recipient choice. Read/filter/page controls cannot verify a bill or decide advice. No source values/account refs/private notes projected; unsupported policy/SMTP channels remain unconfigured.

**P8 System Health verified (2026-11-15):** page and on-demand JSON are Admin only, route middleware + named `view-system-health` Gate and fresh persisted actor before probes. Non-Admin roles denied/audited;6/minute private/no-store diagnostic endpoint. No source/config writes, command input, raw exception/stderr/path/config disclosure or production approval mechanism. Local probe success does not grant workflow permission or establish service readiness.

**P8 System Settings verified (2026-11-15):** Admin/Energy Manager read-only view, role middleware + named `view-system-settings` Gate and fresh actor; denied roles audited. Explicit minimal building/configuration allowlist, no arbitrary configuration read or mutation route. Policy/tariff/target/PV values remain unconfigured, C5 disabled. Original Fortify `/settings` personal profile/security/appearance access is preserved for authenticated users; this is a separate `/system-settings` route.

**P8 Action Tracker verified (working v1 contract):** action list/history inherit accepted recommendation visibility: Facilities assigned-building non-cost rows only (R1/cost-marked denied), all other view roles read-only. Only **Energy Manager** may record follow-up/completion, even if another role owns the action; server role + policy gates and fresh persisted actor under locks. Proposal Table13 (M3 action tracking/EM) and Table14 step8 (EM reviews open actions) support this conservative role choice; no action-edit row or delegation contract exists in Table4. Open→Open requires a reported follow-up; Open→Completed requires reported outcome, records server time, is final in this minimal lifecycle. Fixed owner/title/due date/source, required version and retained accepted decision. Updates/history/audit atomic; scoped denials audited. Optional delegated edits/reopen/reassignment/additional states need explicit requirements rather than inferred permissions. This is not a claim of a City Hall-approved operating policy.

**P4 enforcement verified:** intake/template/data page = Admin/Energy Manager/Facilities (assigned buildings only). Queue/verify/correct/history = Admin/Energy Manager. `MonthlyRecordPolicy` additionally denies verification by the current author (`last_edited_by`, fallback uploader), including after corrections. Bill confirmation + version required; corrections require reason and re-verification. Operational correction history is available to these reviewers; global audit logs UI remains Admin-only/P8. Scoped P4 route/policy denials are audited without raw request/account contents.

1. **Role storage:** `role` on `users` (string enum backed by `App\Enums\UserRole`) — reversible migration. Building assignments use the implemented `user_building` pivot.
2. **Authorization layer:**
   - Middleware for route groups (e.g., `role:admin`), plus **Laravel Policies** for entity-level checks (verify record, accept recommendation, manage target).
   - Building-level: policy checks `user->buildings()->contains($record->building_id)`.
3. **Frontend:** pass role + allowed buildings via `HandleInertiaRequests` shared props; hide/disable unauthorized controls, but never treat that as security.
4. **Account references:** Meralco account numbers visible only to authorized roles (Admin, Energy Manager) — proposal §9.1: "Restrict viewing of account numbers to authorized roles".
5. **Audit:** every permission-denied action of interest is logged (proposal §12.2 extends audit to corrections and decisions).

**Budget Planning (2026-12-10, Existing and verified):** `budget_planning` role baseline now permits Admin/Energy Manager/Budget Officer/Viewer; existing per-account module restrictions still deny access. Facilities denied even when assigned the selected building. Auth/role middleware, route-to-module mapping, fresh usable actor checks and building policy guard the GET and read service. The module is read-only/private/no-store. Permission to view does not imply Forecasting/DSS/configuration/billing-evidence workspace access or authority to issue/approve/activate anything. Existing Admin/EM independent review and Budget-only tariff-source confirmation are reused unchanged. Explicit tariff-use permission is a separate deployment pin (ML/DSS §5.12), not a new UI role capability. Default authorization list is empty.

## 4. Data-privacy constraints (proposal §12)

- User accounts contain personal data → **Data Privacy Act of 2012 (RA 10173)**; collect only what is needed; DPO review required before go-live (**Blocked / requires approval**).
- Meralco billing data + account references = **confidential institutional data**: role-restricted, never on public hosting, requires City Hall authorization (proposal §1.3, Decision 1).
- Forecasts/recommendations/reports = **internal**, role-based access.
- Weather data = **public**.

## 5. Open items owned by this doc

| # | Item | Owner | Status |
| --- | --- | --- | --- |
| 1 | Confirm permission matrix with City Hall offices | User / City Hall | Blocked-requires approval |
| 2 | Decide 2FA/SSO adoption (proposal §8.1 optional) | User | Future enhancement |
| 3 | Who encodes, who verifies, time limits (proposal Table 20 #7) | Energy Manager | Open |

## 6. Cross-references

- Module access per screen → `docs/MODULES_AND_FEATURES.md`
- Migration plan for roles → `docs/IMPLEMENTATION_PLAN.md` (P2)
- Audit logging schema → `docs/DATABASE_DESIGN.md`
