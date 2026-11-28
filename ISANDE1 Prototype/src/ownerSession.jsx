import { createContext, useContext, useEffect, useState } from "react";
import { inventoryApi, inventoryMode } from "./inventoryApi.js";
import { clearDemoSession } from "./api.js";

const OwnerSession = createContext(null);

export function useOwnerSession() {
  return useContext(OwnerSession);
}

export function OwnerSessionProvider({ children }) {
  const [status, setStatus] = useState(inventoryMode ? "checking" : "signed-out");
  const [repairAccount, setRepairAccount] = useState(null);
  const [inventoryAccount, setInventoryAccount] = useState(null);

  useEffect(() => {
    if (!inventoryMode) return;
    const check = new AbortController();
    const interceptor = inventoryApi.interceptors.response.use(undefined, (error) => {
      const { url, method } = error.config ?? {};
      if (error.response?.status === 401 && !(url === "/session" && method === "post")) {
        if (/^\/(repair-session|my-repairs|my-orders|assigned-repairs)(\/|$)/.test(url ?? "") || ((url === "/checkout" || url === "/customer-requests") && method === "post")) setRepairAccount(null);
        else { setStatus("signed-out"); setInventoryAccount(null); }
      }
      return Promise.reject(error);
    });
    Promise.allSettled([
      inventoryApi.get("/session", { signal: check.signal }),
      inventoryApi.get("/repair-session", { signal: check.signal }),
    ]).then(([owner, repair]) => {
      if (check.signal.aborted) return;
      setStatus(owner.status === "fulfilled" ? "signed-in"
        : owner.reason?.response?.status === 401 ? "signed-out" : "unavailable");
      if (owner.status === "fulfilled") setInventoryAccount(owner.value.status === 204 ? { role: "OWNER" } : owner.value.data.account);
      if (repair.status === "fulfilled") setRepairAccount(repair.value.data.account?.role === "STAFF" ? null : repair.value.data.account);
    });
    return () => {
      check.abort();
      inventoryApi.interceptors.response.eject(interceptor);
    };
  }, []);

  async function signIn(credentials) {
    try {
      const result = await inventoryApi.post("/session", credentials);
      if (result.status !== 204) throw new Error("Owner sign-in is unavailable.");
      clearDemoSession();
      setRepairAccount(null);
      setInventoryAccount({ role: "OWNER" });
      setStatus("signed-in");
      return true;
    } catch (error) {
      if (error.response?.status === 401) return false;
      throw error;
    }
  }

  async function signOut() {
    await inventoryApi.delete("/session");
    setInventoryAccount(null);
    setRepairAccount(null);
    setStatus("signed-out");
  }

  async function signInRepair(credentials) {
    const { data } = await inventoryApi.post("/repair-session", credentials);
    clearDemoSession();
    const staff = data.account.role === "STAFF";
    setRepairAccount(staff ? null : data.account);
    setInventoryAccount(staff ? data.account : null);
    setStatus(staff ? "signed-in" : "signed-out");
  }

  async function signOutRepair() {
    await inventoryApi.delete("/repair-session");
    setRepairAccount(null);
  }

  return <OwnerSession.Provider value={{ status, inventoryAccount, signIn, signOut, repairAccount, signInRepair, signOutRepair }}>{children}</OwnerSession.Provider>;
}
