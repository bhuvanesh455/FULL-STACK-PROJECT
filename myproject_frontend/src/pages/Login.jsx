import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api.js";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(() => location.state?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitLogin = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post("/auth/login", { email: email.trim(), password });
      const token = response.data?.token;
      if (!token) throw new Error("The login response did not include an authentication token.");
      const returnTo = location.state?.from;
      const allowedReturnPaths = ["/cart", "/checkout", "/orders"];
      const productPath = typeof returnTo === "string" && /^\/product\/[a-f\d]{24}$/i.test(returnTo);
      const destination = returnTo === "/admin" || allowedReturnPaths.includes(returnTo) || productPath
        ? returnTo
        : "/products";
      if (destination === "/admin" && response.data?.user?.isAdmin !== true) {
        setError("This account does not have administrator access. Sign in with an admin account.");
        return;
      }

      window.localStorage.setItem("token", token);
      window.localStorage.setItem("user", JSON.stringify(response.data?.user || {}));
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.mse ||
        requestError.message ||
        "Sign in failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container py-5">
      <section className="mx-auto" style={{ maxWidth: "440px" }}>
        <h1 className="h3 mb-2">Sign in</h1>
        <p className="text-secondary mb-4">Use your store account to continue.</p>
        {location.state?.registered && <div className="alert alert-success" role="status">Account created. Sign in to continue.</div>}
        {location.state?.sessionExpired && <div className="alert alert-warning" role="status">Your session expired. Sign in to continue.</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form onSubmit={submitLogin}>
          <div className="mb-3">
            <label className="form-label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="form-control"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="form-control"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button className="btn btn-primary w-100" type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-3 mb-0 text-secondary">
          Return to <Link to="/products">the product page</Link>.
        </p>
      </section>
    </main>
  );
}

export default Login;
