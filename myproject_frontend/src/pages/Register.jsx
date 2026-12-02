import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api.js";

function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");

    try {
      await api.post("/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate("/login", {
        replace: true,
        state: { email: email.trim(), registered: true },
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.errors?.[0]?.msg ||
        requestError.response?.data?.mse ||
        requestError.message ||
        "Registration failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container py-5">
      <section className="mx-auto" style={{ maxWidth: "440px" }}>
        <h1 className="h3 mb-2">Create an account</h1>
        <p className="text-secondary mb-4">Register to save your cart and shop the collection.</p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form onSubmit={submitRegistration}>
          <div className="mb-3">
            <label className="form-label" htmlFor="register-name">Name</label>
            <input
              id="register-name"
              className="form-control"
              type="text"
              autoComplete="name"
              minLength={2}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="register-email">Email</label>
            <input
              id="register-email"
              className="form-control"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="form-label" htmlFor="register-password">Password</label>
            <input
              id="register-password"
              className="form-control"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button className="btn btn-primary w-100" type="submit" disabled={submitting}>
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-3 mb-0 text-secondary">
          Already registered? <Link to="/login">Sign in</Link>.
        </p>
      </section>
    </main>
  );
}

export default Register;
