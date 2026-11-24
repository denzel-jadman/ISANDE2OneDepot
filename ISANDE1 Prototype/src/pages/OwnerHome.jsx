import { Link } from "react-router-dom";
import InventoryNavbar from "../components/InventoryNavbar.jsx";
import { useOwnerSession } from "../ownerSession.jsx";
import StockAlerts from "../components/StockAlerts.jsx";

const tasks = [
  { path: "/walk-in-sales", label: "Walk-in sales", description: "Record counter purchases and see past walk-in sales." },
  { path: "/reports", label: "Sales dashboard", description: "Review sales totals, top-selling products, and the daily breakdown." },
  { path: "/products", label: "Products", description: "Check low stock, add products, and manage suppliers." },
  { path: "/restocking", label: "Restocking", description: "Create purchase orders and record deliveries as they arrive." },
  { path: "/order-requests", label: "Order requests", description: "Review requests from shoppers and contact them to arrange orders." },
  { path: "/repair-tickets", label: "Repair tickets", description: "Log drop-offs, assign available gunsmiths, and manage the repair queue." },
  { path: "/service-history", label: "Service history", description: "Review a customer’s previous jobs, diagnoses, parts, and bills." },
  { path: "/staff-accounts", label: "Staff accounts", description: "Create a staff sign-in or turn staff access on and off." },
];

export default function OwnerHome() {
  const { inventoryAccount } = useOwnerSession();
  const staff = inventoryAccount?.role === "STAFF";
  return (
    <>
      <InventoryNavbar />
      <main className="mx-auto max-w-4xl px-5 py-10 sm:py-14">
        <h1 className="font-heading text-3xl sm:text-4xl">{staff ? "Staff home" : "Owner home"}</h1>
        <p className="mt-3 text-base text-gray-300">Choose what you’d like to do.</p>
        {!staff && <StockAlerts compact />}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {tasks.filter(({ path }) => !staff || ["/products", "/walk-in-sales", "/repair-tickets", "/service-history"].includes(path)).map(({ path, label, description }) => (
            <section key={path} className="rounded-card border border-gray-700 bg-panel p-5">
              <h2 className="font-heading text-2xl">{label}</h2>
              <p className="mt-2 text-base text-gray-300">{staff && path === "/products" ? "Look up available quantities and selling prices." : description}</p>
              <Link to={path} state={{ backTo: "/" }}
                className="mt-5 inline-flex min-h-11 items-center rounded-card bg-amber px-4 font-semibold text-gunmetal hover:bg-amber/80">
                Open {label}
              </Link>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
