import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import api from "../api.js";
import BackLink from "../components/BackLink.jsx";
import { inventoryApi, inventoryMode } from "../inventoryApi.js";
import { useOwnerSession } from "../ownerSession.jsx";

const control = "mt-1 w-full rounded-card border border-gray-700 bg-gunmetal px-3 py-2.5 text-base";

function LoginFieldError({ id, children }) {
  return children && <p id={id} className="mt-1 text-sm text-[#F6A59F]">{children}</p>;
}

export default function Login() {
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { status, signIn, repairAccount, signInRepair } = useOwnerSession();
  const checkoutReturn = new URLSearchParams(location.search).get("returnTo") === "checkout";
  const returnTo = ["/products", "/restocking", "/order-requests", "/walk-in-sales", "/reports", "/repair-tickets", "/service-history"].includes(location.state?.returnTo) ? location.state.returnTo : "/";

  if (status === "signed-in") return <Navigate to={returnTo} replace state={{ backTo: "/" }} />;
  if (inventoryMode && repairAccount) return <Navigate to={repairAccount.role === "GUNSMITH" ? "/assigned-repairs" : checkoutReturn ? "/cart?checkout=1" : location.state?.returnTo === "/orders" ? "/orders" : "/my-repairs"} replace />;

  const nameError = registering && !form.name.trim() ? "Enter your name." : "";
  const email = form.email.trim();
  const emailError = !email ? "Enter your email address."
    : !/^[^\s@]+@[^\s@]+$/.test(email) ? "Enter a valid email address, such as name@example.com." : "";
  const passwordError = !form.password ? "Enter your password."
    : inventoryMode && registering && (form.password.length < 12 || form.password.length > 128)
      ? "Choose a password of 12 to 128 characters." : "";
  const confirmationError = inventoryMode && registering && form.confirmPassword !== form.password
    ? "Enter the same password again." : "";

  function switchMode(value) {
    setRegistering(value);
    setChecked(false);
    setError("");
    setForm((current) => ({ ...current, confirmPassword: "" }));
  }

  function field(name, message) {
    const invalid = checked && Boolean(message);
    return { id: `login-${name}`, name, "aria-invalid": invalid || undefined, "aria-describedby": invalid ? `login-${name}-error` : undefined };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    setError("");
    const invalid = nameError ? "name" : emailError ? "email" : passwordError ? "password"
      : confirmationError ? "confirmPassword" : null;
    if (invalid) {
      setChecked(true);
      const input = event.currentTarget.elements.namedItem(invalid);
      requestAnimationFrame(() => input?.focus());
      return;
    }

    inFlight.current = true;
    setBusy(true);
    setChecked(false);
    let accountCreated = false;
    try {
      if (inventoryMode) {
        const credentials = { email, password: form.password };
        if (registering) {
          await inventoryApi.post("/customer-accounts", { name: form.name, ...credentials });
          accountCreated = true;
          await signInRepair(credentials);
          return;
        }
        if (!await signIn(credentials)) await signInRepair(credentials);
        return;
      }
      const endpoint = registering ? "/auth/register" : "/auth/login";
      const { data } = await api.post(endpoint, { ...form, email, shopOnly: inventoryMode });
      localStorage.setItem("onedepot_token", data.token);
      navigate(data.user?.role === "GUNSMITH" ? "/repairs" : "/", { replace: true });
    } catch (err) {
      const message = accountCreated
        ? "Your account was created, but sign-in could not finish. Choose Back to sign in and use your new password."
        : registering
        ? err.response?.data?.error ?? "Could not confirm account creation. Try signing in with these details before creating it again."
        : err.response?.status === 401
          ? "We couldn’t sign you in. Check your email and password and try again."
          : "Sign-in is unavailable. Please try again in a moment.";
      setError(message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-7 sm:py-14">
      <BackLink to={checkoutReturn ? "/cart" : "/"}>{checkoutReturn ? "Back to cart" : "Back to home"}</BackLink>
      <div className="mt-3 rounded-card border border-gray-700 bg-panel p-5 sm:p-8">
        <p className="font-heading text-lg text-amber">Justin’s Hobby Depot</p>
        <h1 className="mt-1 font-heading text-3xl">{registering ? "Create a customer account" : "Sign in to OneDepot"}</h1>
        <p className="mb-5 mt-2 text-base text-gray-300">
          {registering ? "Use an email address you can remember." : "Enter your email address and password."}
        </p>

        {checkoutReturn && <p className="mb-4 text-gray-300">Sign in or create an account to continue checkout. Your cart is saved in this browser.</p>}
        <form noValidate onSubmit={handleSubmit} className="guided-form" aria-busy={busy}>
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            {registering && (
              <div>
                <label htmlFor="login-name" className="font-medium">Name</label>
                <input {...field("name", nameError)} required maxLength={160} autoComplete="name" className={control}
                  value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                <LoginFieldError id="login-name-error">{checked && nameError}</LoginFieldError>
              </div>
            )}
            <div>
              <label htmlFor="login-email" className="font-medium">Email address</label>
              <input {...field("email", emailError)} required maxLength={254} type="email" autoComplete="username" className={control}
                value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              <LoginFieldError id="login-email-error">{checked && emailError}</LoginFieldError>
            </div>
            <div>
              <label htmlFor="login-password" className="font-medium">Password</label>
              <input {...field("password", passwordError)} required type={showPassword ? "text" : "password"}
                maxLength={inventoryMode ? 128 : undefined}
                autoComplete={registering ? "new-password" : "current-password"} className={control}
                value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
              <LoginFieldError id="login-password-error">{checked && passwordError}</LoginFieldError>
              {inventoryMode && registering && <p className="mt-1 text-sm text-gray-300">Use at least 12 characters.</p>}
              <label className="mt-1 inline-flex min-h-10 items-center gap-2 text-sm text-gray-200">
                <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
                Show password
              </label>
            </div>
            {inventoryMode && registering && <div>
              <label htmlFor="login-confirmPassword" className="font-medium">Confirm password</label>
              <input {...field("confirmPassword", confirmationError)} required maxLength={128}
                type={showPassword ? "text" : "password"} autoComplete="new-password" className={control}
                value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} />
              <LoginFieldError id="login-confirmPassword-error">{checked && confirmationError}</LoginFieldError>
            </div>}
            {error && <p role="alert" className="rounded-card border border-warning/60 bg-gunmetal p-3 text-sm text-[#F6A59F]">{error}</p>}
            <button type="submit" className="min-h-11 w-full rounded-card bg-amber px-4 py-2 text-base font-semibold text-gunmetal hover:bg-amber/80 disabled:opacity-60">
              {busy ? "Please wait…" : registering ? "Create account" : "Sign in"}
            </button>
          </fieldset>
        </form>
        {inventoryMode && !registering && <Link to="/forgot-password" className="mt-3 inline-flex min-h-11 items-center text-amber underline">Forgot your password?</Link>}

        <button type="button" disabled={busy} onClick={() => switchMode(!registering)}
          className="mt-3 inline-flex min-h-11 items-center text-base text-amber underline disabled:opacity-60">
          {registering ? "Back to sign in" : "Create a customer account"}
        </button>
      </div>
    </main>
  );
}
