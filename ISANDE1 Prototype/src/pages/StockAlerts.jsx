import InventoryNavbar from "../components/InventoryNavbar.jsx";
import StockAlerts from "../components/StockAlerts.jsx";

export default function StockAlertsPage() {
  return <><InventoryNavbar /><main className="mx-auto max-w-4xl px-5 py-7"><h1 className="font-heading text-3xl">Low stock and reorder suggestions</h1><StockAlerts /></main></>;
}
