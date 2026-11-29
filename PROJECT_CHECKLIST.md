# OneDepot project checklist

Updated November 28, 2026. Checked items are implemented or completed. The notes distinguish work available locally from work shared on GitHub and work needed before store use.

## Completed

- [x] Set up the local Express API, MySQL database, Prisma schema and migrations, and owner sign-in.
- [x] Add owner-managed Head of Sales accounts with staff sign-in, stock lookup, counter sales, and customer repair intake. Server permissions keep purchasing, product changes, online payment approval, reports, gunsmith assignment, and account administration with the owner. Disabling staff access blocks existing sessions.
- [x] Draft revised paper sections covering current workflows, supplier aliases, daily reports, authentication, training, conversion, and unresolved requirements. Save the editable Word document under `outputs/paper-updates/OneDepot_Paper_Revised_Sections.docx`; the source PDF and original diagrams remain unchanged.
- [x] Build product and supplier management with stock adjustments, movement history, and CSV import with a preview.
- [x] Add low-stock and out-of-stock filters in Products with a shortcut to Restocking.
- [x] Connect customer repair tracking to MySQL, with owner intake and private status links.
- [x] Add customer self-registration from Sign in and Repairs, using the same accounts the owner selects at repair intake.
- [x] Link repair tickets to customer accounts at intake and let assigned gunsmiths record diagnosis, work performed, and progress. The owner or sales staff records pickup after the approved bill is fully paid.
- [x] Let the assigned gunsmith record parts used, with automatic stock deductions and a separate repair parts total in Daily sales.
- [x] Connect the storefront to inventory so it displays product photos, prices, and availability from the database.
- [x] Prepare and import a first batch of Facebook catalog items locally using draft prices and a placeholder supplier.
- [x] Build supplier purchase orders and receiving, including partial deliveries and records for missing or damaged stock.
- [x] Add a searchable purchase-order product dropdown (name or SKU), editable supplier costs estimated at 70% of retail, and automatic item/order totals. Estimates still need supplier confirmation.
- [x] Simplify Stock Alerts with clickable summary filters, separate out-of-stock/low-stock groups, product name/SKU search, larger available/on-order/suggested quantities, and expandable calculation details. Desktop and mobile layouts verified.
- [x] Consolidate the owner bar into a single desktop row with Sales, Inventory, Repairs, and More dropdowns, plus a collapsed mobile/tablet menu. Preserve all destinations, active-section highlighting, back arrows, and staff access restrictions.
- [x] Simplify staff product lookup with photos, clear availability labels, larger prices/quantities, stock summary filters, category filtering, name/SKU search, and a walk-in sale shortcut. Staff product data remains read-only.
- [x] Use single searchable account dropdowns for owner/staff repair intake, demo repair customer selection, and gunsmith assignment/reassignment. Service History already supports the same name/email filtering; selected account IDs remain authoritative.
- [x] Add a copyable draft purchase order message for the owner to send in Messenger or Viber.
- [x] Build online checkout with delivery details, GCash receipt upload, owner verification, confirmation, and customer order status. The owner books Maxim directly. The local app uses demo payment settings.
- [x] Add the supplied GCash QR image to checkout with a save-image option.
- [x] Let the owner share a Maxim driver link on a confirmed order and show it on the customer’s private order page.
- [x] Build and test walk-in sales locally. The owner can find products by name or SKU, record a sale, deduct shared stock, and review sales history.
- [x] Share walk-in sales, its database migration, and this checklist on GitHub.
- [x] Build the daily sales report with separate walk-in and completed online totals.
- [x] Share the daily sales report and supplier order message on GitHub.
- [x] Run an end-to-end demo with one sample product. Receive stock, record a walk-in sale, confirm and deliver a demo online order, and verify the daily report.
- [x] Review the store’s paper sales invoice sample. Keep the walk-in form focused on items, quantities, and total, with an automatic OneDepot sale reference.
- [x] Push the inventory, restocking, and online checkout work to GitHub `main` in commit `c8113a2`.

- [x] Standardize all 49 active product codes as OD-0001–OD-0049, synchronize catalog import codes, and retain a legacy-code mapping. Prices, quantities, photos, and transaction links are preserved.

- [x] Reformat owner/staff repair screens with collapsed new-ticket intake, status summary filters, compact ticket cards, visible next steps/payment balances, and expandable work/billing details. Keep assignment near the top of details and preserve full-payment release controls.

- [x] Simplify owner Order Requests with status summary filters, customer/phone/reference/product search, compact totals/previews, clear next steps, expandable details/actions, and completed-order history with visible completion feedback.

## In progress

- [x] Import the collected product names, categories, and matching photos locally with unique SKUs. The active catalog contains 49 products, including 42 from the second batch; current prices and quantities are approved by Denzel as the presentation dataset on November 24, 2026.
- [x] **Presentation:** Use the current catalog prices and quantities as the approved dataset, per Denzel on November 24, 2026.
- [ ] **Before actual store use:** Reconcile those preset values with store prices and a physical stock count.
- [x] Configure three confidential supplier aliases locally and allow shared products when creating purchase orders. Northline Hobby Supply and Harborpoint Tactical Supply provisionally carry all 49 current products; ForgeLine Airsoft Supply is reserved for APS/SRC products, with none currently in the catalog.
- [ ] **Denzel and store owner:** Confirm each supplier's actual product list, especially APS/SRC items, contact details, and purchase costs. Supplier names are confidentiality aliases and the shared-stock assignments are provisional.

## Next up

- [x] Prepare the complete aligned Word paper in `outputs/paper-aligned/OneDepot_System_Documentation_Aligned.docx`, including current workflows, screen layouts, process models, training/conversion plans and corrected cost-benefit calculations. Preserve the General Problem and historical interviews.
- [ ] Group review the revised paper, author credits and planning assumptions before submission.
- [x] Replace to-be diagrams with ten BPMN models and editable, schema-validated BPMN files covering inventory/photos, sales, purchasing, orders, repair intake, parts, billing/release, payouts and excess deposits.
- [x] Add application-generated report samples, three proposed operating fallback forms, a separate role-based user manual and a corrected planning cost workbook under `outputs/paper-aligned`.
- [ ] Replace the explicitly labeled invoice field reconstruction with the original owner-provided invoice photograph when reattached. The original temporary attachment is unavailable.
- [x] Add owner product photo selection, preview, replacement and removal; add CSV photo matching with batch selection, SKU/name matching and per-product confirmation. Store uploads separately from the CSV and link them to the shared catalog.
- [ ] Before store use, include owner-uploaded product photos and legacy catalog assets in the tested backup and deployment procedure.
- [x] Add automatic in-app stock alerts on Owner home and a full Stock alerts page. Refresh every minute while visible and on window focus; show out-of-stock items first and support manual refresh.
- [x] Suggest replenishment to twice the low-stock threshold (minimum 1), subtracting available units and outstanding draft, sent, and partial purchase orders. Prepare an editable supplier order after checking the latest suggestion; prefill an editable supplier cost estimate before saving. This is a starting replenishment rule, not demand forecasting or automatic purchasing.
- [ ] Have the owner confirm the suggested replenishment rule and adjust product thresholds against verified stock. Email, SMS, and background notifications outside an open app are not implemented.
- [x] Reuse the original report design in the MySQL-backed Sales dashboard: date-range channel totals, top five products, daily breakdown, and print/save report. Keep completed-only online revenue and exclude demo orders and delivery fees. The old `/dashboard` URL opens current Order requests in inventory mode.
- [x] Add print/save purchase summaries to saved walk-in sales and sales history, retaining historical item prices and the original sale reference. These supplement the store-issued invoice.
- [ ] Resolve official electronic invoices and online customer purchase documents if required; customer restock waitlists and notifications are excluded from this release by the project owner.
- [x] Implement Repair, Upgrade, and Build job types with a fixed ₱700 customer labor charge, separate ₱700 gunsmith compensation reference, owner-approved build quotations and final bills, Cash/GCash payment history, 50% build deposit before work, and fully paid release by owner or staff. Parts retain their saved selling prices and are not sold again when payment is recorded.
- [x] Confirm the drop-off and contact workflow: the owner assigns an available on-call gunsmith after intake. Appointment slots are excluded; use the repair queue instead.
- [x] Add owner/staff repair queue filters and search with oldest active jobs first, and service history by customer account with diagnoses, work performed, parts, and billing summaries. A single searchable customer dropdown supports name/email typing and selection. Walk-in tickets remain separate records and are not merged by matching names.
- [x] Resolve excess build deposits: owner can reopen unapproved completed work for missing parts, or record the exact excess returned in Cash/GCash with a reason and duplicate-safe refund history; final approval and release use net paid.
- [x] Add owner-only mistake corrections for walk-in sales, unapproved repair parts, and repair payments before pickup. Preserve original entries, reason, operator and timestamp; restore returned stock once, exclude voided entries from sales/bills, and require correct payment before release.
- [ ] Partial returns, online order returns/cancellations, correction of repair parts after final approval, refunds after release, gunsmith payout reversals, and gunsmith access to prior customer work remain outside this correction release.
- [x] Require customer sign-in or registration before checkout, preserve the browser cart and return to delivery details, enforce customer-only order creation, and link new orders to the authenticated account. Add private My Orders with payment/delivery status and pagination. Earlier guest orders stay accessible by private link and are not automatically claimed.
- [x] Add owner-assisted password recovery for customers, staff, and gunsmiths: searchable account selection, identity confirmation, 15-minute one-use links, hashed tokens, replacement-link invalidation, and revocation of old sign-ins after reset. Email sending is not configured; the owner account remains administrator-managed.
- [x] Confirm the gunsmith’s base pay of ₱700 per repaired unit.
- [x] Confirm a fixed ₱700 customer labor charge and ₱700 gunsmith pay per unit; shop parts are additional sales. Owner approves bills; owner and sales staff can record payments and release only fully paid units.
- [x] **Presentation assumption:** Accumulate the gunsmith’s ₱700 per completed, fully customer-paid job for end-of-day settlement, regardless of Cash or GCash customer payment. Customer payment does not mean the gunsmith was already paid.
- [x] Add owner-only Gunsmith payouts: searchable gunsmith selection, completed/fully paid eligibility, ₱700 per unit, Cash/GCash payout confirmation, per-job unique ledger entries, retry protection, and paginated history. Block payment voids after the gunsmith payout.
- [ ] Confirm the end-of-day settlement assumption with the store before real use; payout reversal/correction is not implemented.

- [ ] Get redacted examples of a supplier delivery and a completed online order to check the receiving and delivery workflows.
- [x] Copy the supplied product photos into the app and import the prepared catalog. Use the existing SKU to update an item rather than create a duplicate.
- [ ] Check the imported catalog for missing images, incorrect prices, and stock discrepancies. Record a sample walk-in sale and complete a sample online order to confirm both update the same stock.

## Before store use

- [ ] Confirm the store’s GCash recipient and delivery fee rules before switching checkout out of demo mode.
- [ ] Confirm which repair features beyond status tracking and reports beyond daily sales are required for this release. Connect any required workflows to the database and test them before release.
- [ ] Decide where the store will run OneDepot, then set up the database, owner access, and backups for that environment.
- [ ] Have the owner try product updates, receiving, walk-in sales, and online order verification. Record feedback, resolve blockers, and agree on which open transactions to carry over at launch.

## Project references

- [GitHub milestone for inventory and online checkout](https://github.com/denzel-jadman/ISANDE2OneDepot/commit/c8113a2f09ddb28b6065137472bb02dbf3c58e87)
- [Local setup and workflow guide](backend/README.md)
- [Prisma database schema](backend/prisma/schema.prisma)
- [First-batch CSV example](outputs/onedepot-facebook-catalog/first-batch-inventory.csv)

- [x] Remove customer restock requests, waitlist management, and automatic customer restock notifications from both app modes and the revised paper sections. Preserve owner inventory alerts and reorder suggestions. The original PDF must be reconciled when the editable source paper is merged.

- [x] Remove the browser-wide Latest order menu and cached shortcut. Show My orders only for an authenticated customer session, ignore stale demo identities in inventory mode, and preserve the cart on logout. Existing private tracking URLs remain usable directly.
