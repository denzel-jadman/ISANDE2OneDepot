# OneDepot inventory development

The inventory workspace uses the existing Product Management screen with Express, Prisma, and MySQL. It has a separate local login and uses sample data. The normal prototype command, `npm run dev`, still runs the browser-only demo.

## Start the workspace

Use Node.js 24 LTS and a local MySQL server. On this Mac, the dedicated OneDepot MySQL instance uses port 3307 and stores data in the ignored `backend/.mysql/instance` directory.

From the repository root, restart the dedicated instance if it is stopped.

```sh
mysqld --no-defaults --datadir="$PWD/backend/.mysql/instance" \
  --bind-address=127.0.0.1 --port=3307 --mysqlx=OFF \
  --socket="$PWD/backend/.mysql/mysql.sock" \
  --innodb-redo-log-capacity=16777216 \
  --log-error="$PWD/backend/.mysql/server.log" --daemonize
```

On another machine, create a local database named `onedepot_dev` and grant a dedicated MySQL user privileges on that database. Copy `.env.example` to `.env` inside `backend`, set its MySQL connection URL, and choose the local inventory login and a random session secret of at least 32 characters. For a local MySQL instance using `caching_sha2_password` over TCP without TLS, set `MYSQL_RSA_PUBLIC_KEY_FILE` to the server's `public_key.pem` so login works after MySQL restarts. The local settings on this Mac are already configured in the ignored `backend/.env` file.

In one terminal, from the repository root:

```sh
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm start
```

In another terminal, from the repository root:

```sh
cd 'ISANDE1 Prototype'
npm ci
npm run dev:inventory -- --port 5174 --strictPort
```

Open http://127.0.0.1:5174, choose **Sign in** on the OneDepot homepage, and use `INVENTORY_OWNER_EMAIL` and `INVENTORY_OWNER_PASSWORD` from `backend/.env`. The owner home links to **Products** and **Restocking** through the same session. The API listens on local port 3001 and Vite proxies the inventory requests to it.

## Try the inventory workflow

- Add a supplier, then select it when adding or editing a product.
- Enter an opening quantity when adding a product. Edit its quantity to record a stock adjustment. MySQL saves the quantity and movement in the same transaction.
- Open a separate browser profile, sign in again, and check that it shows the same quantity.
- Archive a product to remove it from the list and retain its SKU and stock history. The signed-in API exposes movement history at `GET /api/inventory/products/:id/movements`.

This workspace covers inventory, suppliers, purchase orders, and customer orders. The shop shows active products, photos, prices, and availability from the same database. The browser-only demo includes its own checkout, repairs and reports. Keep real customer and store data out of the local sample workflow.

## Customer checkout

On the inventory site, open the cart and choose **Proceed to checkout**. Guests sign in or create a customer account first, then return directly to delivery details with the browser cart retained. Enter a delivery address and check the Maxim fee and total. The payment screen keeps a private order link and accepts a JPG or PNG receipt up to 2 MB. With no checkout payment settings, it shows a demo fee of ₱120 and prompts for a sample image. For real checkout, configure the approved GCash name, number, and flat delivery fee together in `.env`.

Submitted receipts appear in **Order requests**. Compare the receipt with the shop's GCash history, then mark it verified or request a replacement. The customer can see these updates on their private order page. Confirming checks stock and deducts it once. The owner books the Maxim rider and marks the order delivered after handoff. Earlier contact-only requests retain their original workflow.

When a Maxim rider is on the way, paste the full HTTPS sharing link into the confirmed order and choose **Share driver link**. The customer can refresh their private order page to see **Out for delivery** and open **Track Maxim driver**. Use **Update driver link** if the rider changes, and **Mark as delivered** after delivery.

## Sales dashboard and purchase summaries

The owner opens **Sales dashboard** to select 1 to 31 Philippine calendar dates, view total merchandise sales and totals for walk-in, completed online, and repair-part sales, and compare the top five products by units sold. **Print or save report** opens the browser print dialog; choose Save as PDF if needed. The report uses stored transaction prices, includes historical sales of archived products, and excludes delivery fees, demo-payment online orders, and online orders still being prepared. Sales amounts are not profit. Owner-only report permissions are unchanged.

In **Walk-in sales**, both a newly saved sale and each entry in **Sales history** have **Print or save sales summary**. The purchase summary includes the stored sale reference, Philippine timestamp, product names and SKUs, quantities, saved unit prices, line amounts, and total. It supplements the store-issued invoice. Changing the current catalog price does not rewrite an old sale. Owner and staff can print summaries through their existing sales access. In inventory mode the original `/dashboard` URL redirects to **Order requests**, which already implements the old dashboard's order-review and delivery responsibilities against MySQL.

## Staff access

As the owner, open **Staff accounts** from Home. Enter the staff member's name, email, and a password of 12 to 128 characters, then confirm it. Staff use the same **Sign in** page and arrive at **Staff home**. Their workspace provides read-only product and stock lookup, walk-in sales and history, and repair intake with existing customer accounts or a new customer account. The owner assigns gunsmiths; the owner or sales staff records pickup after full payment.

Staff cannot edit or archive products, adjust stock directly, manage suppliers or purchase orders, import records, approve online payments, view daily reports, create gunsmith/staff accounts, or change repair work progress. Staff may record repair payments and release fully paid units. Permissions are checked on the server as well as in the menus. **Disable access** blocks a staff account's current sessions and future sign-ins; **Enable access** restores access. Owner, customer, and gunsmith sign-ins retain their existing roles. Staff accounts are saved in MySQL and are not created automatically when another installation pulls the code.

## Track repairs

Customers can choose **Create a customer account** on the sign-in page, enter their name, email, and password, and confirm the password. Registration signs them in to **My repairs**, or returns them to checkout if they came from the cart. At drop-off, the owner selects that account by its name and email. Public registration always creates a customer account.

Open **Repair tickets** as the owner. Use **Create a customer or gunsmith account** to set up repair sign-in. At drop-off, select an existing customer account or enter the walk-in customer’s name. Assign a gunsmith during intake or from the saved ticket.

Customers with a linked account can sign in and open **My repairs**. For a walk-in ticket, use **Copy tracking link** and share it privately. The assigned gunsmith signs in to **Assigned repairs**, enters the diagnosis and work performed, and updates the status. The owner or sales staff marks the item picked up after payment and handoff.

During a repair, use **Record a shop part used** after taking a part from stock. OneDepot deducts the quantity and records a shop sale at the listed product price. The entries appear on the ticket and in the **Repair parts** column in Daily sales. Gunsmith compensation is ₱700 per unit. It is separate from shop parts revenue and is not automatically paid out by OneDepot.

## Receive a supplier delivery

### Stock alerts and reorder suggestions

Owner home shows a stock-alert summary. Open **Stock alerts** for all active products whose quantity is at or below their threshold. The page groups empty stock and low stock separately, shows larger available/on-order/suggested-order quantities, and offers summary filters plus name/SKU search. Items covered by existing orders link to delivery progress. Calculation details expand on demand. The list checks automatically every minute while visible, on window focus, and when **Refresh alerts** is selected. Out-of-stock items appear first. These are in-app alerts; there is no email, SMS, or background notification service.

The initial suggested target is twice the product's low-stock threshold, with a minimum of one unit and a maximum of 2,147,483,647. Suggested quantity is `max(0, target - available stock - outstanding order units)`. Outstanding units include DRAFT, SENT, and PARTIAL purchase orders and exclude good and damaged units already received. Closed orders do not reduce the suggestion. A draft is counted as planned supply even if not yet sent, and remains visible in Restocking for review. This rule requires owner confirmation and is not sales forecasting.

**Prepare supplier order** rechecks the latest suggestion and opens a new purchase-order form with a supplier, product, and quantity filled in. The preferred supplier is used when it carries the product; otherwise an assigned alternative is selected. Review the supplier, quantity, and estimated purchase cost before saving. Nothing is saved or sent automatically. Products without an assigned source link to supplier catalog management. The server still checks supplier availability and active products when saving an order; suggestions do not lock or reserve stock or prevent all manual duplicate orders.

Run the calculation checks with `node --test tests/reorderSuggestions.test.js` from `backend`.

The local database uses confidentiality aliases: **Northline Hobby Supply** and **Harborpoint Tactical Supply** share the 49 current catalog products provisionally. **ForgeLine Airsoft Supply** represents the supplier carrying APS/SRC stock; no current product is labeled APS or SRC, so its catalog is empty pending those items. These names are pseudonyms, not verified business names. Purchase costs and contact details still require owner confirmation. Existing order and stock history is retained.

Under **Restocking → Manage supplier products**, select a supplier, check its products, and save. A product can belong to multiple supplier catalogs; its preferred supplier in Product Management remains a single supplier. Purchase-order product choices follow the selected supplier's saved catalog, and the server rejects unassigned items. Switching suppliers clears the draft order items. Newly created suppliers retain unrestricted ordering until their product list is first saved; saving an empty list blocks ordering for that supplier. These local aliases and assignments are database records and are not automatically copied to other installations by a code push.

Open **Restocking** and create a purchase order with an existing supplier and catalog products. Select a product from the dropdown or type words from its name or SKU to filter the supplier’s products; click a result or press Enter to select it. Each selection fills an editable estimated unit cost at **70% of the current store selling price**, rounded to centavos. This is a planning assumption, not a confirmed supplier quote. For example, ₱1,000 retail gives ₱700 estimated cost (30% retail margin, about 42.86% markup on cost). Changing products resets the cost to that product’s estimate; changing quantities preserves an edited cost. Item subtotals and the order total update automatically. The reviewed unit cost is saved on the purchase-order line and used for receiving; later retail price changes do not change that saved cost. Use **Copy order message** to paste the order into Messenger or Viber, or use **Print PO** to save a PDF and attach it. Select **Mark as sent** after sending it to the supplier. For each delivery, enter the good and damaged units that arrived. Good units update stock, damaged units appear in **Notes**, and outstanding units stay open for the next delivery. Each receipt is listed in **Delivery history** and links to its stock movements.

## Import suppliers and opening inventory

In Product Management, open **Import suppliers and opening inventory** and download the CSV templates. Keep the header row and add up to 250 data rows per file. You can preview either file by itself or both files together.

- Supplier rows create new suppliers. The opening inventory CSV can refer to a supplier by name from the database or the same batch.
- Enter the verified opening quantity for each SKU, including zero when applicable. Prices are in pesos without currency symbols or thousands separators. A blank low-stock threshold defaults to 5.
- Review the rows before confirming. Existing SKUs, including archived ones, and existing supplier names are rejected. Remove those rows from the CSV and preview again. Every batch is saved in one transaction, with an opening movement for each positive quantity.

## Scope decision on customer restock requests

Customer restock waitlists and automatic customer restock notifications have been removed from both inventory and browser demonstration interfaces, including the demonstration API. Out-of-stock products remain visible with their availability label. Owner stock alerts and purchasing suggestions remain included. Existing browser data is not consumed by the removed feature. The revised Word sections record this exclusion; the source PDF remains unchanged pending the paper merge.

## Repair billing and release

At intake choose **Repair**, **Upgrade**, or **Build a unit**. Owner and staff can type a customer name or email directly in **Customer account**, then choose the matching result; the email distinguishes identical names. **Walk-in without an account** remains available for unlinked tickets. New customer accounts select automatically after creation. The owner can also search gunsmiths by name/email during intake and reassignment. The older demo repair form uses the same searchable account picker and still requires a selected customer account. Each ticket carries a fixed ₱700 customer labor charge. The gunsmith compensation reference is also ₱700 per unit; recording customer payment does not settle the gunsmith payout. Parts are charged using the selling-price snapshots saved when the assigned gunsmith records them. They reduce inventory and appear as shop part sales once; bill approval and payment never create another sale or stock deduction. The merchandise sales dashboard continues to exclude repair labor and compensation. For the presentation, assume gunsmith compensation is settled in a separate end-of-day payment for completed jobs whose customer bills are fully paid, regardless of customer Cash/GCash method. The owner records actual settlement under Repairs → Gunsmith payouts; customer payment is not proof the gunsmith received money. No automatic transfer is performed.

For a build, the owner enters and approves the total quotation, including labor and planned parts. The owner or sales staff records its 50% downpayment, rounded up to the next cent if necessary. Owner and assigned gunsmith start-work actions are blocked until that deposit is recorded. Quotations may be changed only while the build awaits work and has no payments. Repairs and upgrades are paid after work rather than taking deposits.

When work is ready for pickup, the owner reviews the saved parts and approves the final bill of ₱700 plus actual shop parts. Only the owner can approve quotations or final bills. Final approval is blocked if net payments exceed the calculated bill. Before final approval, the owner can use **Reopen job to record missing parts** to return the ticket to work in progress; the assigned gunsmith records only parts actually used, then marks work complete again. Existing payments and parts remain intact. Approved and picked-up jobs cannot be reopened through this control.

If the calculated bill is correct, return the excess to the customer and use **Record returned excess payment**. This records a refund; it does not transfer money. Only the owner can record the full current excess, after work is complete and before final approval. Confirm the money was returned, choose Cash or GCash, enter a reason, and enter the transaction reference for GCash. Refund records retain amount, method, reason, reference, timestamp, operator, and a unique request ID. Retries record the same refund once, and stale or mismatched amounts are rejected. Original payments are preserved; refunds are subtracted to calculate net paid. The owner then approves the final bill, and owner or staff can release the fully settled unit. Mistaken payment entries can be voided by the owner before pickup (see Correcting mistakes). Post-release refunds and gunsmith payout settlement remain unimplemented.

The owner or sales staff can record Cash or GCash. The amount is calculated automatically: the build deposit or the entire approved remaining balance. Check the actual GCash receipt in the shop account and enter its transaction reference, or confirm the cash received. The payment history retains method, reference, timestamp, and operator email. Payment retries retain the same request ID; a lost response can be retried without another payment. If the bill or payment history changed, refresh tickets before attempting a new payment.

**Mark picked up** is enabled only when the approved final bill is fully paid. Both owner and sales staff can release; the server also enforces this check, with no unpaid-release override. Customers see the approved quotation/final bill, payments total, and remaining balance through their existing linked repair account or private ticket link. Existing picked-up tickets retain their history; older open tickets require billing approval and payment before future release.

Run the calculation and release-rule checks with `node --test tests/*.test.js` from `backend`.

## Staff product lookup

Staff **Products & stock** shows product photos, category, SKU, selling price, and available units. Stock summary buttons filter all products, healthy in-stock items, low stock, or empty stock. Combine a name/SKU search with the category dropdown; **Clear filters** restores the list. Photos open larger in a new tab, with a placeholder when missing or unavailable. **Refresh stock** reloads current database values. **Record a walk-in sale** opens the existing counter-sales workflow. Staff cannot change product details or stock directly.

## Correcting mistakes

Only the owner can void entries. Staff can continue recording normal sales/payments but cannot void them. Every void retains the original entry, reason, operator, and timestamp; no transaction is deleted.

- **Walk-in sales:** In a saved sale or Sales history, open **Correct this sale**, enter a reason, and confirm that the goods were not sold or were returned in sellable condition, and any customer money due was returned. **Confirm void entry** restores every line’s units exactly once and creates positive `SALE_VOID` stock movements. Enter the corrected sale separately. This is a full-entry correction, not a partial or damaged-goods return. Voided entries stay visible and printed summaries are marked VOIDED. The dashboard excludes them from their original sale date and top-product totals.
- **Repair parts:** Before final bill approval, open **Repair parts entry history and corrections** on the owner’s ticket and correct the full mistaken parts entry. Confirm the parts were unused or returned in sellable condition. Stock is restored and the bill excludes the voided parts. The assigned gunsmith records the correct parts separately. Final-approved and released tickets block this correction.
- **Repair payments:** Before pickup, open **Correct payment #…**. This voids a mistaken record, not an actual refund. Original payment history remains visible, the balance is recalculated, and payment is required again before pickup. Payments already refunded against cannot be voided when doing so would make net paid negative. Use the existing excess-payment refund workflow for actual money returned. Released tickets block payment voids.

## Gunsmith payout ledger

Open **Repairs → Gunsmith payouts** as the owner. Completed jobs (ready for pickup or picked up) appear only when the final bill is approved, net customer payment exactly matches it, an assigned gunsmith exists, and no payout has already included the job. Unpaid jobs carry forward across days. Choose the gunsmith by name/email, select up to 100 jobs, review ₱700 per unit, choose Cash or GCash, enter the GCash transfer reference if applicable, and confirm the gunsmith received the money. This records a payment already made, not a money transfer. Customer payment method does not determine payout method.

The ledger preserves payout date/time, operator, method/reference, job description snapshot, and ₱700 per-job amount. Each ticket can belong to only one payout. Transactions lock and recheck eligibility, and unique request IDs support retrying a lost response without paying/recording it again. Another payout request for the same job is rejected. History loads 20 records at a time. A recorded payout prevents payment voids that would reopen the customer balance. Payout reversals/corrections are not implemented; review selections before confirming. Staff and gunsmith accounts cannot view or record payouts. This is based on the approved presentation assumption of end-of-day settlement; confirm actual practice before store use.

## Forgotten passwords

Inventory-mode Sign in has **Forgot your password?**. Recovery is owner-assisted for this presentation because outbound email is not configured. The account holder contacts the owner, who opens **More → Account recovery**, searches the customer/staff/gunsmith account, verifies identity, and creates a reset link. Share that private link with the account holder; they enter and confirm their new password (12–128 characters). The owner never needs to know the new password. Staff accounts also link to recovery from their administration page.

Links expire in 15 minutes and can be used once. Only a SHA-256 hash of the random token is saved; the token is sent once to the owner and stays in the URL fragment rather than a query string. Creating a replacement link invalidates unused older links. Successful reset invalidates all previous account sign-ins, including legacy cookies. Disabled accounts cannot reset their passwords or bypass disabled access. Reset links are not saved in browser storage. If a response is lost, try signing in or ask for a new link. The owner login is environment-managed and must be recovered by the project administrator rather than this account flow. Do not publish reset links or record real tokens in screenshots/logs.

## Presentation dataset

On November 24, 2026, Denzel approved the existing catalog prices and quantities as the verified dataset for the presentation. Preserve those values for the demonstration. Actual store launch still needs physical-stock and price reconciliation. Supplier confidentiality aliases and provisional catalog assignments remain documented; supplier cost autofill still identifies the 70%-of-retail planning assumption. Hosting/backups still require a deployment decision. The aligned Word paper is in `outputs/paper-aligned/OneDepot_System_Documentation_Aligned.docx`, including the owner photo-upload and CSV-matching workflow.

## Owner navigation

The desktop owner bar uses **Home**, **Sales** (walk-in sales, sales dashboard), **Inventory** (products, stock alerts, restocking), **Order requests**, **Repairs** (repair tickets, service history), and **More** (staff accounts, shop, sign out). The current section stays highlighted. On smaller screens, **Menu** opens the same destinations grouped into sections. Escape or clicking outside closes an open menu. Back links remain below the bar. Staff menus show only their permitted destinations; server permissions remain enforced.

## Repair queue and service history

Owner and staff repair pages open on the queue. Use **+ New repair ticket** for intake; it closes after a successful save and shows active jobs again. Summary buttons filter waiting, in-progress, and completed work awaiting pickup. Ticket cards show customer, gunsmith, status, next step and any approved remaining balance. **Open ticket details** reveals assignment (owner), work notes, parts, bills/payments and customer tracking links. Fully paid pickup remains a visible card action. Builds cannot start without the required quotation/deposit. Supporting forms retain their entries when ticket details are closed.

The confirmed store process is drop-off followed by the owner contacting and assigning an available gunsmith. There are no booked appointment slots. **Repair tickets → Repair queue** defaults to active jobs, ordered by oldest ticket number first. Filter jobs waiting for assignment, waiting to start, in progress, work complete/awaiting pickup, picked up, or all jobs. Picked-up and all-job views show newest tickets first. Search by customer, linked email, item, or ticket number. These views do not change work progress, billing, or the full-payment release check.

Owner and staff can open **Service history** from Home or the menu. Use the single **Customer history** field to open the dropdown or type a name or email to filter it, then select a customer. Emails distinguish customers sharing a name. Typing a new search clears the previous selected history. Walk-in records are an option in the same dropdown. Select a customer account to review its past and current tickets, newest first, including issue, assigned gunsmith, diagnosis, work performed, parts used, and approved bill/payment totals. The link on an account-linked repair ticket opens that account's history. Search within the selected history. History identity is the account ID, so matching names do not combine different customers. Walk-in records are listed separately; verify the ticket with the customer because a name match does not prove identity. Refresh the history to see saved changes. Gunsmiths retain access to their assigned tickets, and customers retain their own linked repair views; this owner/staff history screen grants no additional account permissions.

The paper's appointment-slot descriptions should be replaced by this confirmed queue workflow when the source paper is reconciled. The original PDF and General Problem are unchanged.

## Customer checkout accounts and order history

Anyone can browse products and add to the cart. **Proceed to checkout** requires a customer account. The sign-in page explains that the cart is saved and offers registration and a back-to-cart link. Registration/sign-in returns to `/cart?checkout=1` with delivery details open and the same cart, subject to a fresh stock and price check. Cart storage remains local to that browser and device; it is not synchronized between devices. Staff and gunsmith accounts cannot place customer orders. The server requires the customer session for both new checkout and contact-only order creation and assigns ownership from the session, ignoring client-supplied account IDs.

**My orders** shows only the signed-in customer's orders, newest first, with recorded items, payment/delivery status, a link to the existing payment/status page, and a Maxim link for dispatched orders. It loads 20 at a time with **Show older orders**. A checkout started but not yet paid remains in history so the customer can resume payment. Delivery fees are shown separately from products. Earlier unlinked orders remain accessible through their original private links; matching names or emails do not attach them to an account. Private status links continue to work as bearer links and should be shared only with the intended customer.

The cart is cleared only after checkout creation succeeds. If sign-in expires before creation, the customer returns to sign-in with the cart retained. Checkout retry keys are scoped to the customer as well as the cart/contact payload; the server rejects replay of another account's order number. The account relationship is added through migration `20261124000400_customer_orders`; it does not retroactively link guest orders. Password recovery is still pending.

The inventory menu no longer displays **Latest order** from browser storage. It removes the obsolete cached shortcut and shows **My orders** only for the authenticated customer session. Stale browser demonstration tokens do not identify an inventory customer. Signing out hides account navigation without clearing the cart. Existing private status URLs remain usable directly; this menu change does not revoke those links.

## Product codes

The 49 active presentation products now use `OD-0001` through `OD-0049`, replacing the import prefixes `FB-DRAFT` and `OD2`. Codes identify products rather than import batches; keep each code stable and use the next unused code (starting at `OD-0050`) for new items. Do not renumber existing products when sorting the catalog. Archived demonstration products and historical sale/order SKU snapshots retain their original codes.

`outputs/product-sku-map.csv` records the old/new codes and product names. Import CSVs use the new codes so importing them updates the same product rather than creating duplicates. This local database change is not applied to other installations merely by pulling code. For an installation containing the same legacy catalog, run `node --env-file=.env scripts/normalize-catalog-skus.mjs` from `backend`. It validates the fixed mapping, changes only the product SKU/version, and is safe to rerun. It aborts on collisions or mismatched identities. Existing prices, quantities, photos, IDs and transaction links are preserved. Review CSV quantities and prices before any new inventory import; renaming codes does not verify or refresh those values.

## Order request layout

Owner Order requests defaults to active orders, oldest first. Summary buttons filter active, needs review, ready to confirm, and handover stages. **Show orders** also includes waiting for a replacement receipt, completed orders, and all orders. Completed/all views show newest first. Search by customer, phone, reference, product name, or saved SKU. Each card shows customer details, product preview, quantity, total including the delivery fee, status, and next step. **Open order details & actions** reveals items, address, GCash proof and verification, confirmation, and Maxim delivery controls. Confirmation still requires the existing second step before deducting stock. Completed orders leave the active list with a visible success message and remain accessible through the completed filter. Changing the status filter closes details; closing an individual card keeps its entered driver-link text.

## Owner product photos and CSV imports

In **Inventory → Products → + Add Product**, enter the details and use **Choose photo**. Preview the photo before saving. **Edit** supports replacement, keeping the current image, or **Remove photo** followed by saving. Supported files are JPG, PNG and WebP up to 5 MB, with at most 40 megapixels and 10,000 pixels per side. Export iPhone HEIC pictures as JPG first. Staff and customers cannot upload catalog photos.

For batch entry, open **Import suppliers and opening inventory**, select the CSV and choose **Preview import**. Fix reported row errors. Under **Match product photos**, choose several photos together or choose a file beside an individual product. Filenames matching an SKU (for example `OD-0050.jpg`) or a unique product name can be assigned automatically. Ambiguous matches remain manual. Check each preview and change selections before **Import**. Photos are separate files; the normal CSV template does not require a photo column or manual image links. Existing CSVs with the optional `photoPath` column still work. This import adds new products and rejects existing SKUs; use **Edit** to change existing products.

Photos upload before the final database import, and failures retain selections for retry. Identical image bytes reuse a content-hash filename. MySQL stores the product's photo path; new image bytes are saved in ignored `backend/uploads/product-photos/`. The API serves these publicly at `/product-photos/uploads/`, and inventory-mode Vite proxies that prefix. Legacy catalog assets remain in the frontend's `public/product-photos/`. Production routing must preserve both URL prefixes. Back up the database, backend upload directory and legacy photo directory together; Git does not contain owner-uploaded images. Replacing/removing a reference does not delete a potentially shared asset. Abandoned uploads may leave unused files; any future cleanup must first check all product references and backups.
