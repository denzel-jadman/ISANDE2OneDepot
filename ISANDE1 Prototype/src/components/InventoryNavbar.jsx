import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useOwnerSession } from "../ownerSession.jsx";
import BackLink from "./BackLink.jsx";

const screens = { "/": "Home", "/walk-in-sales": "Walk-in sales", "/reports": "Sales dashboard", "/products": "Products", "/restocking": "Restocking", "/order-requests": "Order requests", "/repair-tickets": "Repair tickets", "/service-history": "Service history", "/stock-alerts": "Stock alerts", "/staff-accounts": "Staff accounts", "/gunsmith-payouts": "Gunsmith payouts", "/account-recovery": "Account recovery", "/shop": "Shop" };
const staffPaths = ["/", "/walk-in-sales", "/products", "/repair-tickets", "/service-history", "/shop"];

function navClass({ isActive }) {
  return `inline-flex min-h-11 items-center rounded-card px-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${isActive
    ? "bg-gunmetal text-amber"
    : "text-gray-200 hover:text-amber"}`;
}

export default function InventoryNavbar() {
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef(null);
  const { signOut, inventoryAccount } = useOwnerSession();
  const staff = inventoryAccount?.role === "STAFF";
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const prior = state?.backTo;
  const backTo = Object.hasOwn(screens, prior) && prior !== pathname && (!staff || staffPaths.includes(prior))
    ? prior
    : pathname === "/restocking" ? "/products" : "/";

  const groups = [
    { label: "Sales", paths: ["/walk-in-sales", "/reports"] },
    { label: "Inventory", paths: ["/products", "/stock-alerts", "/restocking"] },
    { label: "Repairs", paths: ["/repair-tickets", "/service-history", "/gunsmith-payouts"] },
    { label: "More", paths: ["/staff-accounts", "/account-recovery", "/shop"] },
  ].map((group) => ({ ...group, paths: group.paths.filter((path) => !staff || staffPaths.includes(path)) }));

  useEffect(() => { setOpenGroup(null); setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    function outside(event) { if (!navRef.current?.contains(event.target)) { setOpenGroup(null); setMobileOpen(false); } }
    function escape(event) {
      if (event.key !== "Escape") return;
      if (openGroup) document.getElementById(`inventory-nav-${openGroup}`)?.focus();
      else if (mobileOpen) document.getElementById("inventory-mobile-toggle")?.focus();
      setOpenGroup(null); setMobileOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [openGroup, mobileOpen]);

  function closeMenus() { setOpenGroup(null); setMobileOpen(false); }
  function menuLink(path) {
    return <NavLink key={path} end to={path} state={{ backTo: pathname }} onClick={closeMenus}
      className={(props) => `${navClass(props)} w-full`}>{screens[path]}</NavLink>;
  }
  const logoutButton = <button type="button" disabled={signingOut} onClick={logout}
    className="min-h-11 w-full rounded-card px-3 text-left text-base font-semibold text-amber hover:bg-gunmetal disabled:opacity-60">
    {signingOut ? "Signing out…" : "Sign out"}
  </button>;

  async function logout() {
    setError("");
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-panel">
      <nav ref={navRef} aria-label={staff ? "Staff menu" : "Owner menu"} className="mx-auto max-w-7xl px-5 py-3">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <NavLink to="/" onClick={closeMenus} className="shrink-0 font-heading text-xl">OneDepot {staff ? "Staff" : "Owner"}</NavLink>
          <div className="hidden items-center gap-1 lg:flex">
            <NavLink end to="/" state={{ backTo: pathname }} className={navClass} onClick={closeMenus}>Home</NavLink>
            {[groups[0], groups[1], ...(!staff ? [{ label: "Order requests", direct: "/order-requests", paths: [] }] : []), groups[2], groups[3]].map((group) => group.direct
              ? <NavLink key={group.label} end to={group.direct} state={{ backTo: pathname }} className={navClass} onClick={closeMenus}>{group.label}</NavLink>
              : <div key={group.label} className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpenGroup(null); }}>
                <button type="button" id={`inventory-nav-${group.label}`} aria-expanded={openGroup === group.label}
                  aria-controls={`inventory-links-${group.label}`} onClick={() => setOpenGroup(openGroup === group.label ? null : group.label)}
                  className={navClass({ isActive: group.paths.includes(pathname) || openGroup === group.label })}>
                  {group.label}<span aria-hidden="true" className="ml-2 text-xs">▾</span>
                </button>
                {openGroup === group.label && <div id={`inventory-links-${group.label}`} className={`absolute top-full z-50 mt-2 w-64 space-y-1 rounded-card border border-gray-600 bg-panel p-2 shadow-xl ${group.label === "More" ? "right-0" : "left-0"}`}>
                  {group.paths.map(menuLink)}
                  {group.label === "More" && <div className="border-t border-gray-700 pt-1">{logoutButton}</div>}
                </div>}
              </div>)}
          </div>
          <button type="button" id="inventory-mobile-toggle" aria-expanded={mobileOpen} aria-controls="inventory-mobile-links"
            onClick={() => setMobileOpen(!mobileOpen)} className="inline-flex min-h-11 items-center gap-2 rounded-card border border-gray-600 px-4 font-semibold text-amber lg:hidden">
            <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>{mobileOpen ? "Close" : "Menu"}
          </button>
        </div>
        {mobileOpen && <div id="inventory-mobile-links" className="mt-3 space-y-4 border-t border-gray-700 pt-3 lg:hidden">
          {menuLink("/")}
          <div className="grid gap-4 sm:grid-cols-2">
            {groups.map((group) => <div key={group.label} className="space-y-1 rounded-card bg-panel p-3">
              <p className="px-3 text-sm font-semibold text-gray-400">{group.label}</p>
              {group.paths.map(menuLink)}
              {group.label === "Sales" && !staff && menuLink("/order-requests")}
              {group.label === "More" && logoutButton}
            </div>)}
          </div>
        </div>}
        {error && <p role="alert" className="mt-3 text-sm text-[#F6A59F]">{error}</p>}
      </nav>
      {pathname !== "/" && <div className="mx-auto max-w-7xl px-5 pb-1">
        <BackLink to={backTo} replace>Back to {screens[backTo]}</BackLink>
      </div>}
    </header>
  );
}
