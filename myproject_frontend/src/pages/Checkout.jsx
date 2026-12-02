import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { readAuthToken } from "../api.js";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const EMPTY_ADDRESS = { fullName: "", phone: "", line1: "", city: "", postalCode: "" };

function messageFrom(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "The request could not be completed.";
}

export default function Checkout() {
  const navigate = useNavigate();
  const token = readAuthToken();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [submitting, setSubmitting] = useState(false);
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!token) return undefined;

    const controller = new AbortController();
    api.get("/cart", { signal: controller.signal })
      .then((response) => {
        if (!response.data?.cart) throw new Error("The server returned an invalid cart response.");
        if (!controller.signal.aborted) setCart(response.data.cart);
      })
      .catch((requestError) => {
        if (controller.signal.aborted || requestError.code === "ERR_CANCELED") return;
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true, state: { from: "/checkout", sessionExpired: true } });
          return;
        }
        setError(messageFrom(requestError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [navigate, retry, token]);

  const submitOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post("/order", { shippingAddress: address });
      if (!response.data?.order?._id) throw new Error("The server response did not include the created order.");
      navigate("/orders", { replace: true, state: { orderPlaced: true } });
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate("/login", { replace: true, state: { from: "/checkout", sessionExpired: true } });
      } else {
        setError(messageFrom(requestError));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <main className="container py-5">
        <h1 className="h3">Checkout</h1>
        <p className="text-secondary">Sign in to continue with your saved cart.</p>
        <Link className="btn btn-primary" to="/login" state={{ from: "/checkout" }}>Sign in</Link>
      </main>
    );
  }

  const lines = Array.isArray(cart?.products) ? cart.products : [];
  return (
    <main className="container py-5" style={{ maxWidth: "900px" }}>
      <h1 className="h3 mb-4">Checkout</h1>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading ? (
        <p className="text-secondary" role="status">Loading your order summary…</p>
      ) : error && !cart ? (
        <button className="btn btn-outline-primary" type="button" onClick={() => { setError(""); setLoading(true); setRetry((current) => current + 1); }}>Try again</button>
      ) : lines.length === 0 ? (
        <section className="border rounded-3 bg-light p-4">
          <h2 className="h5">Your cart is empty</h2>
          <p className="text-secondary">Add products before checking out.</p>
          <Link className="btn btn-primary" to="/products">Browse products</Link>
        </section>
      ) : (
        <div className="row g-4">
          <section className="col-lg-7">
            <h2 className="h5 mb-3">Shipping address</h2>
            <form onSubmit={submitOrder} className="vstack gap-3">
              {[
                ["fullName", "Full name", "text"],
                ["phone", "Phone", "tel"],
                ["line1", "Address", "text"],
                ["city", "City", "text"],
                ["postalCode", "Postal code", "text"],
              ].map(([field, label, type]) => (
                <label className="form-label mb-0" key={field}>
                  {label}
                  <input
                    className="form-control mt-1"
                    type={type}
                    autoComplete={field === "fullName" ? "name" : field === "phone" ? "tel" : "shipping"}
                    required
                    value={address[field]}
                    onChange={(event) => setAddress((current) => ({ ...current, [field]: event.target.value }))}
                  />
                </label>
              ))}
              <button className="btn btn-primary btn-lg" type="submit" disabled={submitting || loading}>
                {submitting ? "Placing order…" : "Place order (Cash on Delivery)"}
              </button>
            </form>
          </section>
          <aside className="col-lg-5">
            <h2 className="h5 mb-3">Order summary</h2>
            <div className="list-group mb-3">
              {lines.map((line) => {
                const product = line.productId && typeof line.productId === "object" ? line.productId : null;
                const price = Number(product?.price || 0);
                return (
                  <div className="list-group-item d-flex justify-content-between gap-3" key={product?._id || String(line.productId)}>
                    <span>{product?.name || "Unavailable product"} <span className="text-secondary">× {line.quantity}</span></span>
                    <strong>{INR.format(price * Number(line.quantity || 0))}</strong>
                  </div>
                );
              })}
            </div>
            <div className="d-flex justify-content-between fs-5 fw-bold">
              <span>Total</span><span>{INR.format(Number(cart?.totalPrice || 0))}</span>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
