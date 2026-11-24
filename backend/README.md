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

On the inventory site, open the cart and choose **Proceed to checkout**. Enter a delivery address and check the Maxim fee and total. The payment screen keeps a private order link and accepts a JPG or PNG receipt up to 2 MB. With no checkout payment settings, it shows a demo fee of ₱120 and prompts for a sample image. For real checkout, configure the approved GCash name, number, and flat delivery fee together in `.env`.

Submitted receipts appear in **Order requests**. Compare the receipt with the shop's GCash history, then mark it verified or request a replacement. The customer can see these updates on their private order page. Confirming checks stock and deducts it once. The owner books the Maxim rider and marks the order delivered after handoff. Earlier contact-only requests retain their original workflow.

When a Maxim rider is on the way, paste the full HTTPS sharing link into the confirmed order and choose **Share driver link**. The customer can refresh their private order page to see **Out for delivery** and open **Track Maxim driver**. Use **Update driver link** if the rider changes, and **Mark as delivered** after delivery.

## Sales dashboard and purchase summaries

The owner opens **Sales dashboard** to select 1 to 31 Philippine calendar dates, view total merchandise sales and totals for walk-in, completed online, and repair-part sales, and compare the top five products by units sold. **Print or save report** opens the browser print dialog; choose Save as PDF if needed. The report uses stored transaction prices, includes historical sales of archived products, and excludes delivery fees, demo-payment online orders, and online orders still being prepared. Sales amounts are not profit. Owner-only report permissions are unchanged.

In **Walk-in sales**, both a newly saved sale and each entry in **Sales history** have **Print or save sales summary**. The purchase summary includes the stored sale reference, Philippine timestamp, product names and SKUs, quantities, saved unit prices, line amounts, and total. It supplements the store-issued invoice. Changing the current catalog price does not rewrite an old sale. Owner and staff can print summaries through their existing sales access. In inventory mode the original `/dashboard` URL redirects to **Order requests**, which already implements the old dashboard's order-review and delivery responsibilities against MySQL.

## Staff access

As the owner, open **Staff accounts** from Home. Enter the staff member's name, email, and a password of 12 to 128 characters, then confirm it. Staff use the same **Sign in** page and arrive at **Staff home**. Their workspace provides read-only product and stock lookup, walk-in sales and history, and repair intake with existing customer accounts or a new customer account. The owner assigns gunsmiths; the owner or sales staff records pickup after full payment.

Staff cannot edit or archive products, adjust stock directly, manage suppliers or purchase orders, import records, approve online payments, view daily reports, create gunsmith/staff accounts, or change repair work progress. Staff may record repair payments and release fully paid units. Permissions are checked on the server as well as in the menus. **Disable access** blocks a staff account's current sessions and future sign-ins; **Enable access** restores access. Owner, customer, and gunsmith sign-ins retain their existing roles. Staff accounts are saved in MySQL and are not created automatically when another installation pulls the code.

## Track repairs

Customers can choose **Create a customer account** on the sign-in page, enter their name, email, and password, and confirm the password. Registration signs them in to **My repairs**. At drop-off, the owner selects that account by its name and email. Public registration always creates a customer account.

Open **Repair tickets** as the owner. Use **Create a customer or gunsmith account** to set up repair sign-in. At drop-off, select an existing customer account or enter the walk-in customer’s name. Assign a gunsmith during intake or from the saved ticket.

Customers with a linked account can sign in and open **My repairs**. For a walk-in ticket, use **Copy tracking link** and share it privately. The assigned gunsmith signs in to **Assigned repairs**, enters the diagnosis and work performed, and updates the status. The owner or sales staff marks the item picked up after payment and handoff.

During a repair, use **Record a shop part used** after taking a part from stock. OneDepot deducts the quantity and records a shop sale at the listed product price. The entries appear on the ticket and in the **Repair parts** column in Daily sales. Gunsmith compensation is ₱700 per unit. It is separate from shop parts revenue and is not automatically paid out by OneDepot.

## Receive a supplier delivery

### Stock alerts and reorder suggestions

Owner home shows a stock-alert summary. Open **Stock alerts** for all active products whose quantity is at or below their threshold. The list checks automatically every minute while visible, on window focus, and when **Refresh alerts** is selected. Out-of-stock items appear first. These are in-app alerts; there is no email, SMS, or background notification service.

The initial suggested target is twice the product's low-stock threshold, with a minimum of one unit and a maximum of 2,147,483,647. Suggested quantity is `max(0, target - available stock - outstanding order units)`. Outstanding units include DRAFT, SENT, and PARTIAL purchase orders and exclude good and damaged units already received. Closed orders do not reduce the suggestion. A draft is counted as planned supply even if not yet sent, and remains visible in Restocking for review. This rule requires owner confirmation and is not sales forecasting.

**Prepare supplier order** rechecks the latest suggestion and opens a new purchase-order form with a supplier, product, and quantity filled in. The preferred supplier is used when it carries the product; otherwise an assigned alternative is selected. Review the supplier and quantity and enter its purchase cost before saving. Nothing is saved or sent automatically. Products without an assigned source link to supplier catalog management. The server still checks supplier availability and active products when saving an order; suggestions do not lock or reserve stock or prevent all manual duplicate orders.

Run the calculation checks with `node --test tests/reorderSuggestions.test.js` from `backend`.

The local database uses confidentiality aliases: **Northline Hobby Supply** and **Harborpoint Tactical Supply** share the 49 current catalog products provisionally. **ForgeLine Airsoft Supply** represents the supplier carrying APS/SRC stock; no current product is labeled APS or SRC, so its catalog is empty pending those items. These names are pseudonyms, not verified business names. Purchase costs and contact details still require owner confirmation. Existing order and stock history is retained.

Under **Restocking → Manage supplier products**, select a supplier, check its products, and save. A product can belong to multiple supplier catalogs; its preferred supplier in Product Management remains a single supplier. Purchase-order product choices follow the selected supplier's saved catalog, and the server rejects unassigned items. Switching suppliers clears the draft order items. Newly created suppliers retain unrestricted ordering until their product list is first saved; saving an empty list blocks ordering for that supplier. These local aliases and assignments are database records and are not automatically copied to other installations by a code push.

Open **Restocking** and create a purchase order with an existing supplier and catalog products. Use **Copy order message** to paste the order into Messenger or Viber, or use **Print PO** to save a PDF and attach it. Select **Mark as sent** after sending it to the supplier. For each delivery, enter the good and damaged units that arrived. Good units update stock, damaged units appear in **Notes**, and outstanding units stay open for the next delivery. Each receipt is listed in **Delivery history** and links to its stock movements.

## Import suppliers and opening inventory

In Product Management, open **Import suppliers and opening inventory** and download the CSV templates. Keep the header row and add up to 250 data rows per file. You can preview either file by itself or both files together.

- Supplier rows create new suppliers. The opening inventory CSV can refer to a supplier by name from the database or the same batch.
- Enter the verified opening quantity for each SKU, including zero when applicable. Prices are in pesos without currency symbols or thousands separators. A blank low-stock threshold defaults to 5.
- Review the rows before confirming. Existing SKUs, including archived ones, and existing supplier names are rejected. Remove those rows from the CSV and preview again. Every batch is saved in one transaction, with an opening movement for each positive quantity.

## Scope decision on customer restock requests

Customer restock waitlists and automatic customer restock notifications have been removed from both inventory and browser demonstration interfaces, including the demonstration API. Out-of-stock products remain visible with their availability label. Owner stock alerts and purchasing suggestions remain included. Existing browser data is not consumed by the removed feature. The revised Word sections record this exclusion; the source PDF remains unchanged pending the paper merge.

## Repair billing and release

At intake choose **Repair**, **Upgrade**, or **Build a unit**. Each ticket carries a fixed ₱700 customer labor charge. The gunsmith compensation reference is also ₱700 per unit; recording customer payment does not settle the gunsmith payout. Parts are charged using the selling-price snapshots saved when the assigned gunsmith records them. They reduce inventory and appear as shop part sales once; bill approval and payment never create another sale or stock deduction. The merchandise sales dashboard continues to exclude repair labor and compensation.

For a build, the owner enters and approves the total quotation, including labor and planned parts. The owner or sales staff records its 50% downpayment, rounded up to the next cent if necessary. Owner and assigned gunsmith start-work actions are blocked until that deposit is recorded. Quotations may be changed only while the build awaits work and has no payments. Repairs and upgrades are paid after work rather than taking deposits.

When work is ready for pickup, the owner reviews the saved parts and approves the final bill of ₱700 plus actual shop parts. Only the owner can approve quotations or final bills. Final approval is blocked if the deposit exceeds the calculated bill; resolve that difference outside this workflow before release. Payment reversals/refunds and gunsmith payout settlement are not implemented.

The owner or sales staff can record Cash or GCash. The amount is calculated automatically: the build deposit or the entire approved remaining balance. Check the actual GCash receipt in the shop account and enter its transaction reference, or confirm the cash received. The payment history retains method, reference, timestamp, and operator email. Payment retries retain the same request ID; a lost response can be retried without another payment. If the bill or payment history changed, refresh tickets before attempting a new payment.

**Mark picked up** is enabled only when the approved final bill is fully paid. Both owner and sales staff can release; the server also enforces this check, with no unpaid-release override. Customers see the approved quotation/final bill, payments total, and remaining balance through their existing linked repair account or private ticket link. Existing picked-up tickets retain their history; older open tickets require billing approval and payment before future release.

Run the calculation and release-rule checks with `node --test tests/*.test.js` from `backend`.

## Repair queue and service history

The confirmed store process is drop-off followed by the owner contacting and assigning an available gunsmith. There are no booked appointment slots. **Repair tickets → Repair queue** defaults to active jobs, ordered by oldest ticket number first. Filter jobs waiting for assignment, waiting to start, in progress, work complete/awaiting pickup, picked up, or all jobs. Picked-up and all-job views show newest tickets first. Search by customer, linked email, item, or ticket number. These views do not change work progress, billing, or the full-payment release check.

Owner and staff can open **Service history** from Home or the menu. Select a customer account to review its past and current tickets, newest first, including issue, assigned gunsmith, diagnosis, work performed, parts used, and approved bill/payment totals. The link on an account-linked repair ticket opens that account's history. Search within the selected history. History identity is the account ID, so matching names do not combine different customers. Walk-in records are listed separately; verify the ticket with the customer because a name match does not prove identity. Refresh the history to see saved changes. Gunsmiths retain access to their assigned tickets, and customers retain their own linked repair views; this owner/staff history screen grants no additional account permissions.

The paper's appointment-slot descriptions should be replaced by this confirmed queue workflow when the source paper is reconciled. The original PDF and General Problem are unchanged.
