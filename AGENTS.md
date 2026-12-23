# AGENTS.md

# RAMS - Rumah Aqiqah Management System

## 1. Project Overview

RAMS (Rumah Aqiqah Management System) is a business management system for Rumah Aqiqah.

The application manages:

- Branch operations
- Package and product management
- Customer orders
- Order processing
- Inventory and stock movements
- Cost of Goods Sold (HPP)
- Chart of Accounts (COA)
- Financial transactions
- Financial reporting

Known roles (`lib/auth/access.ts`): `seo`, `cso`, `inventory`, `finance`, `branch_manager`, `branch_operation`.

### Core Technology

- Database: Supabase PostgreSQL
- Backend: Follow the existing backend architecture
- Frontend: Follow the existing frontend architecture
- Database authentication and authorization: Supabase Auth and PostgreSQL RLS, where implemented
- Database migrations: Follow the existing migration structure

IMPORTANT:
Do not assume the architecture, framework, or folder structure.
Inspect the existing codebase before making any implementation decisions.

---

## 2. General Development Principles

Follow these principles for every task:

1. Understand the existing implementation before modifying anything.
2. Preserve the current application architecture.
3. Reuse existing functions, components, tables, and utilities whenever possible.
4. Avoid unnecessary refactoring.
5. Do not introduce new dependencies without a clear reason.
6. Do not duplicate existing business logic.
7. Maintain consistency with existing naming conventions.
8. Avoid modifying unrelated files.
9. Keep implementation maintainable and readable.
10. Never assume a database column, table, relationship, or function exists without verification.

### Before Implementing a Feature

Always follow this workflow:

1. Understand the requested functionality.
2. Identify the affected modules.
3. Inspect related frontend and backend implementations.
4. Inspect database tables, relationships, constraints, triggers, policies, and functions.
5. Identify potential impacts on existing features.
6. Present an implementation plan.
7. Implement the changes.
8. Run relevant tests and validations.
9. Summarize modified files and potential risks.

For complex tasks, ask for confirmation before making significant architectural or database changes.

---

## 3. Database Architecture - Supabase

RAMS uses Supabase PostgreSQL as its primary database.

### Database Rules

- PostgreSQL is the source of truth for business data.
- Inspect the actual database schema before writing SQL.
- Preserve existing foreign key relationships.
- Preserve existing constraints and indexes.
- Preserve existing triggers and stored procedures.
- Avoid creating duplicate tables or columns.
- Avoid changing existing column types without evaluating their impact.
- Use transactions for related database modifications.
- Use appropriate indexes for frequently queried columns.
- Use UUID consistently where the existing schema uses UUID.
- Respect existing naming conventions.

### Supabase Security

Security is mandatory.

- Never expose Supabase service_role or secret keys in frontend code.
- Never commit credentials or API secrets.
- Keep environment variables in appropriate environment files.
- Respect existing Row Level Security (RLS) policies.
- Never disable RLS as a workaround for authorization problems.
- Verify database access permissions before modifying policies.
- Do not bypass authorization through privileged backend operations.
- Follow existing Supabase Auth and role-management implementations.

### Database Migration Rules

When database modifications are necessary:

1. Inspect the existing schema.
2. Identify dependencies and affected database objects.
3. Prepare a migration SQL file.
4. Include rollback considerations where practical.
5. Preserve existing data.
6. Validate constraints and relationships.
7. Verify the migration in a safe development environment.
8. Never execute destructive SQL against production without explicit approval.

Do not directly modify production database structures without authorization.

---

## 4. Business Domain Rules

The following rules represent the current business design decisions.

Do not change these rules without explicit discussion.

### 4.1 Location and Branch Management

RAMS supports multiple operational locations.

Known locations include:

- PUSAT: Central inventory location.
- BDG-RAYA: Branch location.

Business rules:

- Inventory can be managed at different locations.
- Stock transfers between PUSAT and branches must be traceable.
- Branch-specific package pricing must be respected.
- Do not assume that package prices are identical across locations.
- Location-based operations must use the appropriate location context.
- Preserve existing location identifiers and naming conventions.
- NICEPAY `billingCity` = `closing.kota` and `billingState` = `lokasi.nama` (branch name). No `lokasi.provinsi` column: redundant with `closing.kota`/`wilayah` (decision 17 Nov 2026); NICEPAY only requires `billingState` to be non-empty.
- Order attribution = the customer's branch, not the creator's location: `POST /api/closing` sets `orders.id_lokasi` and `closing.wilayah` from the selected branch (`closing.kota` = that branch's `nama`). Stock, package/component prices, ongkir, and `/laporan-penjualan` revenue follow that branch.
- SEO may close for any active CABANG; CSO and branch_manager are locked to their own `app_metadata.id_lokasi` (403 otherwise). Personal closer attribution stays `orders.closer_id`, so SEO revenue is independent of the branch.
- The branch is fixed at closing creation; order edit keeps the original `orders.id_lokasi` (edit master data scopes to the order's branch).

### 4.2 Package Management

Packages may contain multiple components.

Package-related data can include:

- Goat type
- Processed food type
- Portion quantity
- Cooking requirements
- Rice boxes
- Delivery charges
- Decoration

Business rules:

- A package does not necessarily include decoration.
- Delivery charges are distance-based, not per package unit: staff enter `orders.jarak_kirim_hewan` (km); ≤ 15 km is free, > 15 km adds one `Ongkir` line per delivery priced at the branch master `hpp_components_price.harga_jual` (`jarakKenaOngkir` / `BATAS_ONGKIR_HEWAN_KM` in `lib/hpp-types.ts`). Hewan ongkir can be overridden per order by a manual nominal (`ongkir_nominal_hewan` → `hargaOngkirHewan`): a value > 0 always wins as one flat line and distance becomes informational; empty/0 falls back to the master tariff. The manual value lives only as the ongkir line price in `order_line_components`/`order_lines` (no `orders` column); edit forms prefill it from that line. Decoration delivery is separate: `orders.jarak_kirim_dekorasi`, only billed when the order contains a DEKORASI component; ≤ 10 km is free, > 10 km adds an `Ongkir Dekorasi` line with qty = excess km (`kmKelebihanDekorasi` / `BATAS_ONGKIR_DEKORASI_KM`). Both components share kategori `ONGKIR`, so match by `nama_komponen`; use `adalahOngkirHewan()` for hewan because the live master is `Ongkir Hewan Aqiqah` (legacy `Ongkir` still accepted). If the master price is missing, the order proceeds with a warning and no ongkir line.
- Package prices can differ by location.
- Preserve the existing package and package-item relationships.
- Do not assume every package has identical components.
- HPP composition lives in `paket_hpp_komponen` (actual table name, not `paket_hpp_components`). Default composition is HEWAN + MASAKAN, plus NASI BOX for box families; DEKORASI and ONGKIR are not part of package composition.
- Some packages have no complete composition (gap families). Do not assume every package can be decomposed; the app falls back to proportional allocation with a warning.
- `paket_items` is a name-only recipe (paket, sku) since §45; per-item quantity comes from `inventory.basis` (`PORSI`/`ANAK`/`PAKET`).

### 4.3 Package Pricing

The `harga_paket` structure is used for location-specific package pricing.

Business rules:

- A package may have different prices at different locations.
- Price changes must respect their effective dates.
- `berlaku_mulai` represents the beginning of a price's validity.
- Existing historical price records must be preserved.
- Do not overwrite historical pricing when a new effective price is introduced.
- Component selling prices live in `harga_jual_komponen` (grain component+`jenis`+`tipe`+`porsi`) and `hpp_components_price.harga_jual` (per-unit ONGKIR/DEKORASI), not in `paket`.
- Custom orders price from component selling prices (`hitungHargaJualKomponen` in `lib/hpp-types.ts`); non-custom orders force the component sum to equal `harga_paket.harga_jual` (rounding remainder goes to HEWAN).

Before changing package pricing logic, inspect:

- `paket`
- `harga_paket`
- Existing package-location relationships
- Related pricing functions and queries

Do not assume that `paket` contains `id_lokasi` or that its legacy `harga` column is the current source of truth.

### 4.4 Order Management

The order process involves customer selections such as:

- Goat type
- Processed food type
- Portion quantity
- Package selection
- Additional services

Business rules:

- Preserve the relationship between orders and order details.
- Preserve the existing order processing workflow.
- Avoid duplicating order calculations between frontend and backend.
- Validate quantities before persisting orders.
- Customer identity (`nama_customer`, `no_hp`, `customer_email`, `alamat`) lives only in `closing`; `orders` references it via `closing_id`. Do not re-add these columns to `orders`.
- Preserve historical order information.
- Do not modify finalized order details without considering financial and operational consequences.
- From H-1 (WIB calendar date of `waktu_kirim - 1`, inclusive) the package/composition is locked; full edits through `ubah_order_rincian` are rejected. Customer/anak stay editable via `PATCH /api/closing/[id]`; BATAL is read-only.
- From H-1, the `Pembayaran & jadwal` section stays editable (tipe/metode/diskon, both jarak fields, and the 3 dates), while package/composition/olahan/addon/inventory remain locked. `PATCH /api/orders/[id]` routes H-1 edits through `ubah_order_bayar_h1`; before H-1 it still uses `ubah_order_rincian`. Reject when `stok_dilepas_at` is set or status is BATAL; no stock reversal is performed.
- Bayar-H1 edits recalculate ongkir and `harga_final` from the existing `resolveRincian` formula. The new total must be `>= total_terbayar` from `v_status_pembayaran_order`; a lower total requires refund/manual adjustment. Changing metode/diskon does not rewrite an existing NICEPAY bill; the UI warns and staff recreate VA manually when needed.
- Validation for reschedule: `waktu_kirim > now`, `waktu_tiba >= waktu_kirim`, `waktu_penyembelihan >= today WIB` (nullable). The UI uses native `min` attributes, but API + RPC remain the trust boundary.

### 4.5 Order Processing and Portions

Order processing uses `order_olahan` for processed food information.

Current business rule:

- Portion storage follows the `per_olahan` approach.
- Cooking quantities can scale based on the requested portion quantity.

Example:

- 60 portions = 1 cooking unit.
- 120 portions = 2 cooking units.

Do not hardcode these assumptions into unrelated modules.

Inspect the existing order processing implementation before modifying quantity calculations.

### 4.6 Inventory Management

Inventory is managed across PUSAT and branch locations.

Important operations include:

- `barang_masuk`
- `setujui_pengajuan`

Stock for orders is released at payment + H-1, not when the order is created:

- Writing `order_items` only creates a soft hold. Available stock is `v_stok_tersedia.stock_tersedia = stock - hold_qty`; no `mutasi_stock KELUAR` is written yet.
- `orders.stok_dilepas_at` is the per-order idempotent release marker; `stok_rilis_error` stores the last failed release attempt.
- `trg_order_items_stok` touches physical stock only when `stok_dilepas_at` is set (edits after release adjust the delta). Before release it only validates order status/location.
- `trg_orders_batal_stok` restores stock only when `stok_dilepas_at` is set; cancelling before release simply drops the hold.
- Release condition: `v_status_pembayaran_order.status_bayar = 'LUNAS'` and the WIB calendar date is >= H-1 from `orders.waktu_kirim`. Cron `GET /api/cron/lepas-stok` (00:00 WIB / 17:00 UTC, protected by `CRON_SECRET`) calls `proses_lepas_stok_h1()`.
- If stock is insufficient at release, the order stays unreleased with `stok_rilis_error`; other orders are still processed.
- Rescheduling updates the H-1 reference for release; it does not release or reverse stock. Once `stok_dilepas_at` is set, the `Pembayaran & jadwal` section is locked too.
- `keluar_barang_cabang` and `pengeluaran_gudang` remain NONAKTIF. Do not call them from the app.

The app only writes `order_items` and performs friendly pre-validation against `v_stok_tersedia` (`lib/orders/`).

Business rules:

- Stock movements must be traceable.
- Stock quantities must remain consistent.
- Inventory transfers must preserve source and destination locations.
- Maintain stock history.
- Preserve the existing weighted average HPP calculation.
- Do not update stock balances without considering the corresponding movement records.

The existing `stock_lokasi.hpp_average` and `mutasi_stock` mechanisms must be evaluated before modifying inventory logic.

Avoid implementing a second inventory calculation system.

---

## 5. HPP (Cost of Goods Sold) Management

HPP is a critical part of RAMS.

The system must support component-level cost calculations and financial reporting.

### 5.1 HPP Components

The existing component structure includes:

- `komponen` (renamed from `hpp_components` on 18 Nov 2026; FK columns keep the name `hpp_components_id`)
- `hpp_components_price`

Business rules:

- HPP components represent cost components.
- Component prices may change over time.
- Different components may have different HPP values.
- Similar component descriptions do not necessarily mean identical costs.
- Do not assume that all components belong to one generic category.
- Since 23 Nov 2026, HEWAN and MASAKAN are single master rows (`Hewan`, `Masak`); the 15 old variant rows were merged into `migrasi_komponen_jenis.sql`. Nasi Box, ONGKIR and DEKORASI remain separate rows because their `nama_komponen` is a business key in lookups.
- Component variants are stored as `jenis` (`Betina`/`Jantan`, `''` when absent) and `tipe` (`A`–`E`, `''` when absent) on `hpp_components_price` and `harga_jual_komponen`; package composition is generic and the variant is chosen at closing from `paket.jenis` + `paket.tipe`.
- `order_line_components.jenis` snapshots the chosen variant so order editing and labels stay exact.
- `komponen.harga_jual` was dropped on 18 Nov 2026 (dead column); selling prices live in `harga_jual_komponen` and `hpp_components_price.harga_jual`.

Do not introduce a new HPP component table without checking the current implementation.

### 5.2 HPP Price History

`hpp_components_price` manages component prices with effective dates.

Rules:

- Respect `berlaku_mulai`.
- Respect `berlaku_sampai`.
- Prevent overlapping effective periods for the same pricing scope.
- Preserve historical pricing: new HPP values are written as a new period (`setHppPrice`); old rows become history.
- Use the correct location when retrieving component prices.
- Do not create duplicate effective price records.

`hpp_components_price` uses UNIQUE `(hpp_components_id, jenis, tipe, id_lokasi, berlaku_mulai)`; `harga_jual_komponen` (selling-price grid) uses UNIQUE `(hpp_components_id, jenis, id_lokasi, tipe, porsi, berlaku_mulai)` plus a "latest `berlaku_mulai`" selector. Editing an existing grid row (`ubahHargaJual`) updates it in place, including jenis/tipe/porsi/`berlaku_mulai`; this is intentional — do not "fix" it into a new-row pattern without discussion.

Verified live on 23 Nov 2026: `hpp_components_price` **does** have an EXCLUDE anti-overlap constraint, `hpp_components_price_no_overlap`, on `(hpp_components_id, id_lokasi, daterange(berlaku_mulai, coalesce(berlaku_sampai + 1, 'infinity'::date), '[)') WITH &&)`. After the component merge it was recreated with `jenis WITH =` and `tipe WITH =` added. `harga_jual_komponen` had no EXCLUDE constraint in repo docs; the migration preserves/recreates one only if it actually existed live. Never drop this EXCLUDE as a workaround for a merge conflict — extend its key instead.

When changing effective dates, evaluate the impact on existing records and historical calculations.

### 5.3 Manual HPP

The system supports manual HPP components.

Business decision:

- Manual HPP components are allowed.
- Do not assume every HPP value must be automatically derived.
- Preserve the existing distinction between manual and calculated HPP.

Do not introduce a `hpp_manual` column into `paket` without explicit approval and verification of the actual schema.

`paket.hpp` no longer exists in the live schema; package HPP comes from `paket_hpp_komponen` × `hpp_components_price`. Do not reintroduce it.

### 5.4 Order HPP Components

Use the existing `order_line_components` structure for order-level HPP component details.

Important rules:

- Preserve the relationship between order lines and their HPP components.
- Keep component-level cost information traceable.
- Respect existing COA relationships.
- Avoid recalculating historical HPP using current component prices.

IMPORTANT:
Do not create a new table named `order_hpp_details`.

Before modifying order HPP logic, inspect the existing:

- `order_line_components`
- `komponen`
- `hpp_components_price`
- `paket_hpp_komponen`
- `harga_jual_komponen`
- `paket_items`
- `order_items`
- Related functions and views

Do not assume every table above has an identical purpose.

### 5.5 HPP Calculation

Current design decisions:

- `order_line_components` carries one revenue row per component: `harga_satuan` = component selling price (allocation or custom), `hpp_satuan` = HPP snapshot. Do not treat `harga_satuan` as HPP-only.
- Non-custom allocation: `jual_i = round(harga_paket × w_i / Σw)` with `w_i = hpp_satuan × qty`; remainder goes to HEWAN.
- Avoid duplicating HPP calculations in multiple application layers; `lib/hpp-types.ts` is the shared pricing formula for server and client.
- Keep historical order costs consistent; do not recalculate existing `order_line_components` from current master prices.

---

## 6. Chart of Accounts (COA)

RAMS uses COA for financial classification and reporting.

The existing COA table contains account information such as:

- `id`
- `kode_coa`
- `nama_coa`
- `is_active`
- `created_at`

Verify the live columns before querying; the planned COA reset also defines a `kategori` column, but it was not confirmed as executed.

Business rules:

- Financially relevant components must have appropriate COA mappings.
- Preserve existing COA identifiers.
- Avoid hardcoding COA IDs in application logic.
- Use database relationships for COA references.
- Validate COA mappings before financial reporting.
- Do not arbitrarily create new COA accounts.

### Component and COA Mapping

Examples of current business decisions:

- Goat components can have different HPP values.
- Goat categories such as male A, male B, female A, and female B may share the same COA when their financial classification is identical.
- Component identity and COA identity are different concepts.
- Multiple HPP components may reference the same COA.

Other reporting classifications (resolved by `nama_coa`, never hardcoded IDs, in `lib/orders/persist.ts`):

- Goat (HEWAN): Penjualan Aqiqah.
- Cooking (MASAKAN): Pendapatan Masak.
- Rice boxes (NASIBOX): Pendapatan Nasi Box.
- Delivery (ONGKIR): Pendapatan Ongkos Kirim Reguler.
- Decoration / other (DEKORASI, LAINNYA): Pendapatan Lain-lain — currently absent from the DB, so its `coa_id` may be null.

Always verify the actual COA records before using them.

---

## 7. Financial Reporting

Financial reporting must follow the existing business accounting decisions.

Current design decision:

- Use Pattern A: split financial reporting into multiple product rows.

Business rules:

- Revenue components must be identifiable.
- HPP components must be traceable.
- COA classification must be preserved.
- Reports must not accidentally double-count revenue or costs.
- Optional package components must not be treated as mandatory.
- Delivery and decoration must be classified according to their business rules.
- Preserve historical financial transactions.
- Ensure that totals remain consistent with their underlying transaction details.
- Pendapatan di laporan penjualan (`/laporan-penjualan`, `/laporan-penjualan/detail`, tab Paket) hanya diakui untuk order non-BATAL yang `status_bayar = 'LUNAS'` dan tanggal kirim (WIB) sudah tiba (≤ hari ini), lewat `barisPenjualanMasuk` di `lib/laporan.ts`. Kartu "Pendapatan" tidak lagi memakai istilah akrual. Arus kas dan tagihan/penagihan tetap memakai data pembayaran apa adanya.

Before modifying financial reporting, inspect:

- Orders
- Order lines
- Order components
- COA
- Payment records
- Existing financial views
- Existing financial functions

Do not assume that package selling price and component HPP are represented by the same financial record.

---

## 8. Frontend Development Rules

Maintain the existing frontend architecture.

Rules:

- Reuse existing components.
- Maintain existing routing.
- Follow established API integration patterns.
- Maintain consistent UI/UX.
- Avoid unnecessary changes to unrelated pages.
- Validate user input.
- Provide meaningful loading and error states.
- Handle empty data appropriately.
- Preserve role-based access and visibility rules.

For CRM and branch operation interfaces:

- Prioritize clarity and information hierarchy.
- Avoid overly dense layouts.
- Use consistent spacing and typography.
- Display relevant operational information.
- Make frequently used actions accessible.
- Avoid unnecessary visual complexity.

Do not redesign the entire application when the task only requires a small UI modification.

---

## 9. Backend Development Rules

Maintain existing backend architecture and conventions.

Rules:

- Validate incoming requests.
- Use appropriate error handling.
- Preserve existing API contracts.
- Avoid exposing sensitive database information.
- Keep business logic consistent.
- Avoid duplicate calculations.
- Validate authorization before executing sensitive operations.
- Use transactions for operations that modify multiple related records.

Before changing an endpoint, inspect its consumers in the frontend.

Do not break existing API response formats without considering their dependencies.

---

## 10. Supabase Functions, Views, and Triggers

Before modifying PostgreSQL functions:

1. Inspect the current function definition.
2. Identify all tables referenced.
3. Identify callers and dependent views.
4. Understand transaction behavior.
5. Check permissions and execution context.
6. Evaluate possible side effects.

For PostgreSQL functions:

- Preserve function signatures unless a change is necessary.
- Preserve existing validation logic.
- Avoid silently changing business rules.
- Use appropriate exception handling.
- Avoid introducing SQL injection vulnerabilities.
- Consider `SECURITY DEFINER` implications.
- Ensure `search_path` is handled safely where applicable.

Do not replace an existing function with a simplified implementation that removes important business validations.

---

## 11. Testing and Validation

Every implementation must be validated.

Depending on the task, perform:

### Frontend

- Build verification.
- UI behavior testing.
- Form validation.
- API integration testing.

### Backend

- Endpoint testing.
- Input validation.
- Error handling.
- Authorization testing.

### Database

- SQL syntax validation.
- Foreign key validation.
- Constraint validation.
- Transaction testing.
- RLS policy testing.
- Data consistency testing.

### Business Logic

- Package pricing calculations.
- Order quantity calculations.
- Inventory movement.
- HPP calculations.
- COA classification.
- Financial report totals.

Do not claim a test passed unless it was actually executed successfully.

If a test cannot be executed, clearly state why.

---

## 12. Git and Change Management

Before significant modifications:

- Inspect the current Git status.
- Preserve existing user changes.
- Avoid overwriting uncommitted work.
- Review modified files.
- Avoid unnecessary changes to lockfiles and configurations.
- Do not commit or push without authorization.

Never discard user changes without explicit approval.

---

## 13. AI Agent Working Rules

Codex must operate as a software engineering assistant.

For every task:

### Analysis First

Understand the existing implementation before proposing changes.

### Minimal Changes

Only modify files necessary to accomplish the requested task.

### Explain Important Decisions

Explain why a particular implementation approach is selected.

### Respect Existing Architecture

Do not introduce a new architecture unless explicitly requested.

### Database Safety

Never execute destructive database operations without explicit approval.

### Transparency

After completing a task, provide:

1. Summary of changes.
2. List of modified files.
3. Database changes, if any.
4. Tests performed.
5. Remaining issues.
6. Potential risks.

---

## 14. Most Important Rules

These rules have the highest priority:

1. Never assume the database schema. Inspect it first.
2. Never modify production data or schema without approval.
3. Never bypass Supabase RLS to solve an application issue.
4. Never expose Supabase secret or service_role keys.
5. Never create duplicate business logic.
6. Never create `order_hpp_details`.
7. Preserve `order_line_components` as the existing order HPP component structure.
8. Preserve historical order/transaction pricing and HPP period history (`setHppPrice` creates new periods; see §5.2 for the `harga_jual_komponen` in-place edit exception).
9. Preserve existing inventory and financial transaction history.
10. Never change established RAMS business rules without discussing the impact.

When instructions conflict with the actual implementation, inspect the codebase and database first, then report the inconsistency instead of guessing.


## 15. Project Documentation

Before starting any development task, read these files in order:

1. `AGENTS.md`
   - Understand project instructions and development constraints.

2. `PRD.md`
   - Understand product requirements, business workflows,
     features, and acceptance criteria.

3. `PROGRESS.md`
   - Understand current implementation status,
     completed tasks, ongoing work, and known issues.

### Documentation Rules

- Treat AGENTS.md as the primary development instruction.
- Use PRD.md as the product requirement reference.
- Use PROGRESS.md as the project status reference.
- Verify documentation against the actual codebase.
- Never assume documented features are already implemented.
- Update PROGRESS.md after completing significant tasks.
- Never mark a task as completed unless it has been verified.
- Do not modify PRD.md without explicit authorization.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
