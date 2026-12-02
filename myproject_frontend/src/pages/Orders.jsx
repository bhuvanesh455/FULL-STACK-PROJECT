import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { readAuthToken } from "../api.js";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

function messageFrom(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "The request could not be completed.";
}

export default function Orders() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = readAuthToken();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const orderPlaced = Boolean(location.state?.orderPlaced);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get("/order/mine", { signal: controller.signal })
      .then((response) => {
        if (!Array.isArray(response.data?.orders)) throw new Error("The server returned an invalid orders response.");
        if (!controller.signal.aborted) {
          setOrders(response.data.orders);
          setError("");
        }
      })
      .catch((requestError) => {
        if (controller.signal.aborted || requestError.code === "ERR_CANCELED") return;
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true, state: { from: "/orders", sessionExpired: true } });
          return;
        }
        setError(messageFrom(requestError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [navigate, retry, token]);

  if (!token) {
    return (
      <main className="container py-5">
        <h1 className="h3">Your orders</h1>
        <p className="text-secondary">Sign in to view your order history.</p>
        <Link className="btn btn-primary" to="/login" state={{ from: "/orders" }}>Sign in</Link>
      </main>
    );
  }

  return (
    <main className="container py-5" style={{ maxWidth: "960px" }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h3 mb-1">Your orders</h1>
          <p className="text-secondary mb-0">Order history from your account.</p>
        </div>
        <Link className="btn btn-outline-primary" to="/products">Browse products</Link>
      </div>
      {orderPlaced && <div className="alert alert-success" role="status">Your order was placed successfully.</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading ? (
        <p className="text-secondary" role="status">Loading your orders…</p>
      ) : error ? (
        <button className="btn btn-outline-primary" type="button" onClick={() => { setLoading(true); setRetry((current) => current + 1); }}>Try again</button>
      ) : orders.length === 0 ? (
        <section className="border rounded-3 bg-light p-4">
          <h2 className="h5">No orders yet</h2>
          <p className="text-secondary mb-3">Orders you place will appear here.</p>
          <Link className="btn btn-primary" to="/products">Browse products</Link>
        </section>
      ) : (
        <div className="vstack gap-3">
          {orders.map((order) => (
            <article className="card" key={order._id}>
              <div className="card-header d-flex flex-wrap justify-content-between gap-2">
                <span>Order #{String(order._id).slice(-8)}</span>
                <span className="badge text-bg-secondary text-uppercase">{order.status}</span>
              </div>
              <div className="card-body">
                <div className="small text-secondary mb-3">
                  {order.createdAt ? new Date(order.createdAt).toLocaleString() : "Date unavailable"}
                </div>
                <ul className="list-group list-group-flush">
                  {(Array.isArray(order.items) ? order.items : []).map((item, index) => (
                    <li className="list-group-item d-flex justify-content-between gap-3 px-0" key={`${item.productId}-${index}`}>
                      <span>{item.name} × {item.quantity}</span>
                      <strong>{INR.format(Number(item.price || 0) * Number(item.quantity || 0))}</strong>
                    </li>
                  ))}
                </ul>
                <div className="text-end fw-bold mt-3">Total: {INR.format(Number(order.totalAmount || 0))}</div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
