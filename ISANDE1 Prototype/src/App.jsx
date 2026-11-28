import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import Login from "./pages/Login.jsx";
import OwnerHome from "./pages/OwnerHome.jsx";
import OrderRequests from "./pages/OrderRequests.jsx";
import WalkInSales from "./pages/WalkInSales.jsx";
import BackLink from "./components/BackLink.jsx";
import { OwnerSessionProvider, useOwnerSession } from "./ownerSession.jsx";
import { inventoryMode } from "./inventoryApi.js";
import Shop from "./pages/Shop.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import CustomerOrderStatus from "./pages/CustomerOrderStatus.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ServiceTicket from "./pages/ServiceTicket.jsx";
import ProductManagement from "./pages/ProductManagement.jsx";
import Settings from "./pages/Settings.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import CustomerOrders from "./pages/CustomerOrders.jsx";
import Repairs from "./pages/Repairs.jsx";
import { AccountRepairs, CustomerRepairTracking, OwnerRepairTickets } from "./pages/RepairTracking.jsx";
import Customers from "./pages/Customers.jsx";
import Reports from "./pages/Reports.jsx";
import DailySalesReport from "./pages/DailySalesReport.jsx";
import Restocking from "./pages/Restocking.jsx";
import StaffStock from "./pages/StaffStock.jsx";
import StockAlertsPage from "./pages/StockAlerts.jsx";
import ServiceHistory from "./pages/ServiceHistory.jsx";
import GunsmithPayouts from "./pages/GunsmithPayouts.jsx";
import StaffAccounts from "./pages/StaffAccounts.jsx";
import AccountRecovery, { ForgotPassword, ResetPassword } from "./pages/PasswordRecovery.jsx";

function CustomerShopRoute({ children }) {
  const token = localStorage.getItem("onedepot_token");
  if (token) {
    try {
      const user = JSON.parse(atob(token.split(".")[1]));
      if (user.role === "GUNSMITH") return <Navigate to="/repairs" replace />;
    } catch {
    }
  }
  return children;
}

function OwnerRoute({ children, allowStaff = false }) {
  const { status, inventoryAccount } = useOwnerSession();
  const location = useLocation();
  if (!inventoryMode) return children;
  if (status === "signed-in") return inventoryAccount?.role === "STAFF" && !allowStaff
    ? <Navigate to="/" replace /> : children;
  if (status === "unavailable") {
    return (
      <main className="mx-auto max-w-lg px-5 py-12">
        <BackLink to="/">Back to home</BackLink>
        <h1 className="mt-4 font-heading text-2xl">Could not open inventory</h1>
        <p role="alert" className="mt-2 text-gray-300">The sign-in service is unavailable. Reload the page to try again.</p>
      </main>
    );
  }
  return <Navigate to="/login" replace state={{ returnTo: location.pathname }} />;
}

function AppRoutes() {
  const { status, inventoryAccount, repairAccount } = useOwnerSession();
  const { hash } = useLocation();
  if (status === "checking") {
    return <p role="status" className="p-6 text-base text-gray-200">Opening OneDepot…</p>;
  }

  return (
    <Routes>
      <Route path="/" element={status === "signed-in" ? <OwnerHome /> : <CustomerShopRoute><Shop /></CustomerShopRoute>} />
      <Route path="/login" element={<Login />} />
      {inventoryMode && <Route path="/forgot-password" element={<ForgotPassword />} />}
      {inventoryMode && <Route path="/reset-password" element={<ResetPassword />} />}
      {inventoryMode && <Route path="/account-recovery" element={<OwnerRoute><AccountRecovery /></OwnerRoute>} />}
      {inventoryMode && <Route path="/shop" element={<Shop />} />}
      <Route path="/cart" element={<CustomerShopRoute><Cart /></CustomerShopRoute>} />
      <Route path="/checkout" element={inventoryMode ? <Navigate to="/cart" replace /> : <CustomerShopRoute><Checkout /></CustomerShopRoute>} />
      {inventoryMode && <Route path="/order-status" element={<CustomerOrderStatus key={hash} orderKey={hash.slice(1)} />} />}
      <Route path="/orders" element={inventoryMode ? repairAccount?.role === "CUSTOMER" ? <CustomerOrders /> : <Navigate to="/login" replace state={{ returnTo: "/orders" }} /> : <MyOrders />} />
      {inventoryMode && <Route path="/order-requests" element={<OwnerRoute><OrderRequests /></OwnerRoute>} />}
      {inventoryMode && <Route path="/walk-in-sales" element={<OwnerRoute allowStaff><WalkInSales /></OwnerRoute>} />}
      {inventoryMode && <Route path="/gunsmith-payouts" element={<OwnerRoute><GunsmithPayouts /></OwnerRoute>} />}
      {inventoryMode && <Route path="/staff-accounts" element={<OwnerRoute><StaffAccounts /></OwnerRoute>} />}
      {inventoryMode && <Route path="/stock-alerts" element={<OwnerRoute><StockAlertsPage /></OwnerRoute>} />}
      <Route path="/dashboard" element={inventoryMode ? <OwnerRoute><Navigate to="/order-requests" replace /></OwnerRoute> : <Dashboard />} />
      <Route path="/repairs/:id" element={inventoryMode ? <Navigate to="/repairs" replace /> : <ServiceTicket />} />
      <Route path="/repairs" element={inventoryMode
        ? !hash && repairAccount?.role === "CUSTOMER" ? <Navigate to="/my-repairs" replace />
          : <CustomerRepairTracking key={hash} trackingKey={hash.slice(1)} />
        : <Repairs />} />
      {inventoryMode && <Route path="/my-repairs" element={repairAccount?.role === "CUSTOMER"
        ? <AccountRepairs key={repairAccount.id} /> : <Navigate to="/login" replace />} />}
      {inventoryMode && <Route path="/assigned-repairs" element={repairAccount?.role === "GUNSMITH"
        ? <AccountRepairs key={repairAccount.id} gunsmith /> : <Navigate to="/login" replace />} />}
      {inventoryMode && <Route path="/service-history" element={<OwnerRoute allowStaff><ServiceHistory /></OwnerRoute>} />}
      {inventoryMode && <Route path="/repair-tickets" element={<OwnerRoute allowStaff><OwnerRepairTickets /></OwnerRoute>} />}
      <Route path="/customers" element={<Customers />} />
      <Route path="/reports" element={inventoryMode ? <OwnerRoute><DailySalesReport /></OwnerRoute> : <Reports />} />
      <Route path="/restocking" element={<OwnerRoute><Restocking /></OwnerRoute>} />
      <Route path="/products" element={<OwnerRoute allowStaff>{inventoryAccount?.role === "STAFF" ? <StaffStock /> : <ProductManagement />}</OwnerRoute>} />
      <Route path="/settings" element={<Settings />} />
    </Routes>
  );
}

export default function App() {
  return <OwnerSessionProvider><AppRoutes /></OwnerSessionProvider>;
}
