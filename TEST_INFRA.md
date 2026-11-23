# E2E Test Infra: The Grand Paramount Hotel Management System Demo

## Test Philosophy
- **Requirement-Driven & Opaque-Box**: All test assertions are derived strictly from `ORIGINAL_REQUEST.md` and `PROJECT.md § Feature Inventory`. Tests treat the application as an integrated, opaque-box system exercising public contracts (Zustand state actions, ledger formulas, access-code lifecycle, order transitions, and role-based workflows) without coupling to internal private component implementations.
- **Systematic 4-Tier Test Design Methodology**:
  - **Tier 1 (Feature Coverage)**: Category-Partition testing ensuring at least 5 isolated happy-path test cases per feature across all 31 features (155 tests).
  - **Tier 2 (Boundary & Corner Cases)**: Boundary Value Analysis (BVA) and negative resilience testing ensuring at least 5 boundary/edge/error test cases per feature across all 31 features (155 tests).
  - **Tier 3 (Cross-Feature Combinations)**: Pairwise combinatorial testing verifying 32 major cross-departmental and state-transfer feature intersections.
  - **Tier 4 (Real-World Application Scenarios)**: 16 realistic multi-step end-user workloads, spearheaded by the complete 15-step demonstration guest journey of Alexander Vance in Room 304 from `ORIGINAL_REQUEST.md §16`.
- **Zero-Tolerance Financial & Security Invariants**:
  - Strict ledger balance invariant: $\text{Outstanding Balance} = \sum \text{Net Charges} - \sum \text{Net Payments} - \sum \text{Refunds}$.
  - Anti-double-counting rule: POS direct payments never touch guest stay folios; room charges post exactly once.
  - Access code invariant: Alternating format `^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$` (`LNLNLN`), active strictly during stay, expired upon checkout.
  - Idempotent recipe inventory deduction: Deductions occur strictly once upon order completion (`isInventoryDeducted`).

---

## Feature Inventory & Test Coverage Mapping

| # | Feature | Requirement Source | Tier 1 (Happy Path) | Tier 2 (Boundary/Edge) | Tier 3 (Cross-Feature) | Tier 4 (Workloads) |
|---|---------|-------------------|:-------------------:|:----------------------:|:----------------------:|:------------------:|
| 1 | App Boilerplate & Design System | Brief §1-2 | 5 tests | 5 tests | ✓ (T3-21, T3-26) | ✓ (Scenarios 1-16) |
| 2 | Global Zustand State Store | Brief §1, 16 | 5 tests | 5 tests | ✓ (T3-27, T3-29) | ✓ (Scenarios 1-16) |
| 3 | Core Data Schemas & Types | Brief §3-16 | 5 tests | 5 tests | ✓ (T3-01..T3-32) | ✓ (Scenarios 1-16) |
| 4 | Rich Seed Dataset | Brief §16 | 5 tests | 5 tests | ✓ (T3-27) | ✓ (Scenarios 1-16) |
| 5 | Role Switcher & Header Shell | Brief §3 | 5 tests | 5 tests | ✓ (T3-21, T3-26) | ✓ (Scenarios 1, 9) |
| 6 | Public Website Homepage | Brief §4 | 5 tests | 5 tests | ✓ (T3-02) | ✓ (Scenarios 1, 3) |
| 7 | Rooms Catalog & Details | Brief §4 | 5 tests | 5 tests | ✓ (T3-18, T3-25) | ✓ (Scenarios 1, 3, 7) |
| 8 | 8-Step Interactive Booking Engine | Brief §4 | 5 tests | 5 tests | ✓ (T3-01, T3-02, T3-12) | ✓ (Scenarios 1, 3, 8) |
| 9 | Dynamic Access Code Generator | Brief §6 | 5 tests | 5 tests | ✓ (T3-01, T3-04, T3-16) | ✓ (Scenarios 1, 2, 15) |
| 10 | Reception Dashboard & 8 KPIs | Brief §5 | 5 tests | 5 tests | ✓ (T3-02, T3-17, T3-18) | ✓ (Scenarios 1, 2, 13) |
| 11 | Room Management & State Machine | Brief §5 | 5 tests | 5 tests | ✓ (T3-03, T3-17, T3-18) | ✓ (Scenarios 1, 7, 11) |
| 12 | Reservation Management & Walk-ins | Brief §5 | 5 tests | 5 tests | ✓ (T3-12, T3-13, T3-14) | ✓ (Scenarios 2, 7, 8) |
| 13 | Front Desk Check-in Workflow | Brief §5 | 5 tests | 5 tests | ✓ (T3-03, T3-04, T3-28) | ✓ (Scenarios 1, 2, 7) |
| 14 | Front Desk Check-out Workflow | Brief §5, 10 | 5 tests | 5 tests | ✓ (T3-15, T3-16, T3-17) | ✓ (Scenarios 1, 2, 10, 16) |
| 15 | Restaurant Dashboard & Menu CRUD | Brief §8 | 5 tests | 5 tests | ✓ (T3-23) | ✓ (Scenarios 1, 4, 14) |
| 16 | Kitchen Display System (KDS) | Brief §8 | 5 tests | 5 tests | ✓ (T3-06, T3-09, T3-31) | ✓ (Scenarios 1, 4) |
| 17 | Restaurant POS Terminal | Brief §8 | 5 tests | 5 tests | ✓ (T3-08, T3-20, T3-31) | ✓ (Scenarios 4, 12) |
| 18 | Lounge Dashboard & Seating Layout | Brief §9 | 5 tests | 5 tests | ✓ (T3-10, T3-24) | ✓ (Scenarios 1, 5) |
| 19 | Lounge Open Tabs & Settlement | Brief §9 | 5 tests | 5 tests | ✓ (T3-07, T3-24) | ✓ (Scenarios 1, 5) |
| 20 | Inventory Management & Deduplication | Brief §12 | 5 tests | 5 tests | ✓ (T3-09, T3-10, T3-11) | ✓ (Scenarios 4, 6) |
| 21 | Recipe Deduction Engine | Brief §12 | 5 tests | 5 tests | ✓ (T3-09) | ✓ (Scenarios 1, 4) |
| 22 | Guest Portal Shell & Dashboard | Brief §7 | 5 tests | 5 tests | ✓ (T3-04, T3-16) | ✓ (Scenarios 1, 10, 15) |
| 23 | Guest Dining & Lounge Ordering | Brief §7 | 5 tests | 5 tests | ✓ (T3-05, T3-06, T3-23) | ✓ (Scenarios 1, 6, 14) |
| 24 | Guest Order Tracking Stepper | Brief §7 | 5 tests | 5 tests | ✓ (T3-06) | ✓ (Scenarios 1, 4) |
| 25 | Guest Stay Folio & Balance Settlement | Brief §7, 10 | 5 tests | 5 tests | ✓ (T3-19) | ✓ (Scenarios 1, 10) |
| 26 | Unified Financial Ledger Engine | Brief §10 | 5 tests | 5 tests | ✓ (T3-05, T3-07, T3-08, T3-15) | ✓ (Scenarios 1, 2, 5, 10, 16) |
| 27 | Payment Simulation Engine | Brief §11 | 5 tests | 5 tests | ✓ (T3-14, T3-16, T3-19) | ✓ (Scenarios 1, 3, 10) |
| 28 | Staff Directory, RBAC & Audit Log | Brief §13 | 5 tests | 5 tests | ✓ (T3-11, T3-20, T3-21, T3-30) | ✓ (Scenarios 9, 11) |
| 29 | Reports & Analytics Dashboard | Brief §14 | 5 tests | 5 tests | ✓ (T3-22, T3-32) | ✓ (Scenarios 13) |
| 30 | In-App Notification System | Brief §15 | 5 tests | 5 tests | ✓ (T3-10, T3-26) | ✓ (Scenarios 1, 6) |
| 31 | 15-Step Demo Guest Journey Guide | Brief §16 | 5 tests | 5 tests | ✓ (T3-01..T3-18) | ✓ (Scenario 1) |
| **Total** | **31 Features** | | **155 tests** | **155 tests** | **32 tests** | **16 scenarios** |

**Grand Total Test Suite Count: 358 Test Cases**

---

## Test Architecture & Invocation

### Runner & Tooling
- **Test Runner**: Vitest (`vitest`) with `vite-tsconfig-paths` (resolves `@/*` to `src/*`) and `happy-dom` (provides in-memory DOM, window, and localStorage).
- **Zero Build Lag**: Direct native TypeScript execution via esbuild.
- **Root Invocation Commands**:
  - `npm test`: Runs the complete test suite across all tiers. Expected exit code: `0`.
  - `npm run test:e2e`: Runs all E2E test tiers (`tests/e2e/`).
  - `npm run test:e2e:tier1`: Runs Tier 1 Feature Coverage tests (155 tests).
  - `npm run test:e2e:tier2`: Runs Tier 2 Boundary & Corner Case tests (155 tests).
  - `npm run test:e2e:tier3`: Runs Tier 3 Cross-Feature Combination tests (32 tests).
  - `npm run test:e2e:tier4`: Runs Tier 4 Real-World Application Workload Scenarios (16 scenarios).
  - `npm run test:e2e:tier5`: Runs Tier 5 Adversarial Coverage Hardening tests.

### Directory Layout
```
c:\Users\HP\Desktop\Paramount\
├── vitest.config.ts                     # Vitest configuration with happy-dom & tsconfigPaths
├── tests/
│   ├── setup.ts                         # Global localStorage polyfill & reset hooks
│   └── e2e/
│       ├── helpers/                     # Opaque-box test harness & assertions
│       │   ├── testHarness.ts           # Central test orchestration wrapper
│       │   ├── ledgerAsserts.ts         # Financial ledger invariant checkers
│       │   ├── accessCodeAsserts.ts     # LNLNLN regex and lifecycle checkers
│       │   ├── inventoryAsserts.ts      # Recipe deduction and stock checkers
│       │   └── guestJourneyHelper.ts    # 15-step journey verification assistant
│       ├── tier1/                       # Tier 1 Feature Coverage (155 tests)
│       │   ├── t1_f01_f05_foundation.test.ts
│       │   ├── t1_f06_f09_public_booking.test.ts
│       │   ├── t1_f10_f14_reception_rooms.test.ts
│       │   ├── t1_f15_f21_food_beverage.test.ts
│       │   ├── t1_f22_f25_guest_portal.test.ts
│       │   └── t1_f26_f31_ledger_mgmt.test.ts
│       ├── tier2/                       # Tier 2 Boundary & Corner Cases (155 tests)
│       │   ├── t2_f01_f05_foundation_boundary.test.ts
│       │   ├── t2_f06_f09_booking_boundary.test.ts
│       │   ├── t2_f10_f14_reception_boundary.test.ts
│       │   ├── t2_f15_f21_fb_inventory_boundary.test.ts
│       │   ├── t2_f22_f25_guest_portal_boundary.test.ts
│       │   └── t2_f26_f31_ledger_rbac_boundary.test.ts
│       ├── tier3/                       # Tier 3 Pairwise Combinations (32 tests)
│       │   ├── t3_01_booking_access_code.test.ts
│       │   ├── t3_02_checkin_room_state.test.ts
│       │   ├── t3_03_dining_folio_debit.test.ts
│       │   ├── t3_04_lounge_tab_room_settle.test.ts
│       │   ├── t3_05_kds_inventory_idempotency.test.ts
│       │   ├── t3_06_checkout_folio_close.test.ts
│       │   ├── t3_07_rbac_navigation_guards.test.ts
│       │   └── t3_08_cross_department_matrix.test.ts
│       └── tier4/                       # Tier 4 Real-World Workload Scenarios (16 scenarios)
│           ├── scenario_01_canonical_15step_journey.test.ts
│           ├── scenario_02_walkin_guest_lifecycle.test.ts
│           ├── scenario_03_concurrent_booking_race.test.ts
│           ├── scenario_04_peak_restaurant_kds_surge.test.ts
│           ├── scenario_05_vip_lounge_tab_settlement.test.ts
│           ├── scenario_06_inventory_depletion_restock.test.ts
│           ├── scenario_07_room_upgrade_date_extension.test.ts
│           ├── scenario_08_cancellation_refund_flow.test.ts
│           ├── scenario_09_rbac_audit_security_probe.test.ts
│           ├── scenario_10_midnight_portal_morning_checkout.test.ts
│           ├── scenario_11_housekeeping_turnaround_inspection.test.ts
│           ├── scenario_12_walkin_pos_zero_folio_bleed.test.ts
│           ├── scenario_13_daily_night_audit_reconciliation.test.ts
│           ├── scenario_14_live_menu_stockout_cart_sync.test.ts
│           ├── scenario_15_lost_access_code_recovery.test.ts
│           └── scenario_16_multi_room_split_folio.test.ts
```

---

## Real-World Application Scenarios (Tier 4 Catalog)

| # | Scenario Title | Features Exercised | Complexity | Description & Acceptance Criteria |
|---|----------------|--------------------|:----------:|-----------------------------------|
| 1 | **Canonical 15-Step Guest Journey (Alexander Vance, Room 304)** | F1-F16, F21-F27, F31 | High | Executes ORIGINAL_REQUEST §16 verbatim: Register -> Book Room 304 -> Simulate Payment -> Generate Code `H7K4P9` -> Check-in -> Order Dining -> Order Lounge -> Orders appear in account -> Staff processes via KDS -> Guest pays $200 -> Reception inspects consolidated bill -> Guest checks out -> Final statement generated -> Code expires -> Room turns DIRTY -> Housekeeping turns CLEAN/INSPECTED -> Available in catalog. |
| 2 | Walk-In Guest Full Lifecycle | F9-F14, F17, F26, F27 | Medium | Unscheduled guest arrives -> Walk-in creator assigns Executive Suite 204 -> Instant stay activation & code `M3B8R2` -> Lunch at restaurant charged to room -> Express checkout next morning with cash/card -> Folio closed, room to DIRTY. |
| 3 | Concurrent Booking Race Prevention | F6-F9, F11, F12 | High | Penthouse Suite 401 has 1 unit available for Dec 24-26 -> Two guests initiate booking simultaneously -> First guest confirms payment; second guest encounters graceful conflict warning -> Zero double-booking corruption. |
| 4 | Peak Dinner Rush KDS & Inventory Surge | F15-F17, F20, F21 | High | 6 simultaneous table orders placed -> KDS Kanban advances 5 stages (Pending->Accepted->Preparing->Ready->Delivered) -> Recipe ingredients (beef, salmon, truffle) deducted idempotently. |
| 5 | VIP Lounge Tab & Split Room Settlement | F18, F19, F26, F27 | Medium | VIP Booth V-01 opens tab -> 3 rounds of cocktails/bites ($249) -> Partial payment $100 card at table; $149 charged to Room 302 -> Folio receives exactly $149 debit; zero double-counting. |
| 6 | Critical Inventory Depletion & Restock | F18, F20, F28, F30 | Medium | High cocktail demand reduces whiskey stock to 0 -> Automated low-stock alert triggered -> Notification sent to Lounge Manager -> Restock PO logged with supplier and cost -> Audit trail verified. |
| 7 | Mid-Stay Room Upgrade & Extension | F11-F14, F26 | Medium | Guest in Room 102 upgrades to Deluxe Suite 304 and extends stay by 1 night -> Differential room rate applied to folio -> Keys/access code updated -> Old room marked DIRTY. |
| 8 | Reservation Cancellation & Refund Flow | F8, F12, F26, F27 | Low | Confirmed booking with $250 deposit cancelled outside penalty window -> Simulated refund issued -> Folio credit recorded -> Room calendar unblocked. |
| 9 | 9-Role RBAC Security & Audit Probe | F5, F28 | Medium | Verifies route protection and action permissions across all 9 roles -> Unauthorized actions rejected -> Sensitive actions generate immutable audit log entries. |
| 10 | Midnight Portal Pay & Morning Checkout | F14, F22, F25, F26 | Medium | Guest pays $150 in-app via mobile portal at midnight -> Front desk checkout modal next morning reflects exact remaining balance -> Final card payment completes checkout. |
| 11 | Housekeeping Turnaround & Inspection | F10, F11, F28 | Low | Shift turnaround: DIRTY -> CLEANING -> CLEAN -> INSPECTED -> Reception KPIs update dynamically -> Room availability restores in public catalog. |
| 12 | Bistro Walk-In Cash POS (Zero Folio Bleed) | F17, F26 | Low | Non-hotel walk-in guest dines at restaurant -> Pays cash at POS -> Restaurant revenue increments -> No active guest folios are touched. |
| 13 | Daily Night Audit & KPI Reconciliation | F10, F26, F29 | High | Night audit: Sum of settled ledger transactions matches revenue reports across Accommodation, Dining, and Lounge; ADR and RevPAR accurately computed. |
| 14 | Out-of-Stock Menu Deactivation Sync | F15, F23 | Low | Restaurant Manager deactivates item -> Guest web app dining menu immediately reflects "Sold Out" -> Disables "Add to Cart". |
| 15 | Lost Access Code Recovery & Re-Issuance | F9, F22, F28 | Low | Guest forgets access code -> Verification of guest credentials -> Simulated regeneration generates new valid `LNLNLN` code -> Old code invalidated -> Audit log records re-issuance. |
| 16 | Multi-Room Corporate Split Folio | F12-F14, F26 | High | Corporate booking for 2 rooms -> Room charges routed to master corporate folio; incidental dining/lounge routed to individual guest folios -> Split settlement at checkout. |

---

## Coverage Thresholds & Pass Criteria

- **Tier 1 (Feature Coverage)**: $\ge 5$ isolated tests per feature $\times$ 31 features = **155 test cases minimum**.
- **Tier 2 (Boundary & Corner Cases)**: $\ge 5$ boundary/error tests per feature $\times$ 31 features = **155 test cases minimum**.
- **Tier 3 (Cross-Feature Combinations)**: Pairwise coverage across major feature interactions = **32 test cases minimum**.
- **Tier 4 (Real-World Scenarios)**: $\ge 16$ comprehensive end-user application scenarios = **16 test cases minimum**.
- **Total Minimum Threshold**: **358 Test Cases**.
- **Pass Semantics**:
  - `npm test` or `npm run test:e2e` must execute all 358 tests.
  - All tests must pass with 0 failures, 0 regressions, and exit code `0`.
