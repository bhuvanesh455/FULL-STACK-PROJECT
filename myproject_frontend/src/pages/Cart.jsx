import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { API_BASE_URL, readAuthToken } from "../api.js";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

function messageFrom(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "The request could not be completed.";
}

function imageUrl(image) {
  if (!image) return "";
  if (/^(https?:|data:)/i.test(image)) return image;
  return `${API_BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function signInFor(path) {
  return { pathname: "/login", state: { from: path } };
}

export default function Cart() {
  const navigate = useNavigate();
  const token = readAuthToken();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [busy, setBusy] = useState(false);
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
          navigate("/login", { replace: true, state: { from: "/cart", sessionExpired: true } });
          return;
        }
        setError(messageFrom(requestError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [navigate, retry, token]);

  const updateCart = async (productId, action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = action === "remove"
        ? await api.delete(`/cart/remove/${productId}`)
        : await api.put(`/cart/${action}/${productId}`, {});
      if (!response.data?.cart) throw new Error("The server returned an invalid cart response.");
      setCart(response.data.cart);
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate("/login", { replace: true, state: { from: "/cart", sessionExpired: true } });
      } else {
        setError(messageFrom(requestError));
      }
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <main className="container py-5">
        <h1 className="h3 mb-2">Your cart</h1>
        <p className="text-secondary">Sign in to view your saved cart.</p>
        <Link className="btn btn-primary" to={signInFor("/cart")}>Sign in</Link>
      </main>
    );
  }

  const lines = Array.isArray(cart?.products) ? cart.products : [];

  return (
    <main className="container py-5" style={{ maxWidth: "900px" }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h3 mb-1">Your cart</h1>
          <p className="text-secondary mb-0">Your saved items and quantities.</p>
        </div>
        <Link className="btn btn-outline-primary" to="/products">Continue shopping</Link>
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading ? (
        <div className="text-secondary py-4" role="status">Loading your cart…</div>
      ) : error && !cart ? (
        <button className="btn btn-outline-primary" type="button" onClick={() => { setError(""); setLoading(true); setRetry((current) => current + 1); }}>Try again</button>
      ) : lines.length === 0 ? (
        <section className="border rounded-3 bg-light p-4">
          <h2 className="h5">Your cart is empty</h2>
          <p className="text-secondary mb-3">Browse the collection and add something you like.</p>
          <Link className="btn btn-primary" to="/products">Browse products</Link>
        </section>
      ) : (
        <>
          <div className="list-group mb-4">
            {lines.map((line) => {
              const product = line.productId && typeof line.productId === "object" ? line.productId : null;
              const productId = String(product?._id || line.productId || "");
              const price = Number(product?.price || 0);
              return (
                <article className="list-group-item p-3" key={productId}>
                  <div className="d-flex flex-wrap align-items-center gap-3">
                    {imageUrl(product?.image) && (
                      <img src={imageUrl(product.image)} alt="" width="76" height="76" className="rounded object-fit-cover" />
                    )}
                    <div className="flex-grow-1">
                      {product?._id
                        ? <Link className="fw-semibold text-decoration-none" to={`/product/${product._id}`}>{product.name}</Link>
                        : <span className="fw-semibold">Unavailable product</span>}
                      <div className="small text-secondary">{INR.format(price)} each</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => updateCart(productId, "decrease")} disabled={busy} aria-label={`Decrease ${product?.name || "product"} quantity`}>−</button>
                      <span className="fw-semibold" aria-label="Quantity">{line.quantity}</span>
                      <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => updateCart(productId, "increase")} disabled={busy || (product && Number(line.quantity) >= Number(product.stock))} aria-label={`Increase ${product?.name || "product"} quantity`}>+</button>
                    </div>
                    <strong className="ms-auto">{INR.format(price * Number(line.quantity || 0))}</strong>
                    <button className="btn btn-link text-danger text-decoration-none" type="button" onClick={() => updateCart(productId, "remove")} disabled={busy}>Remove</button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 border-top pt-3">
            <div className="fs-5 fw-bold">Subtotal: {INR.format(Number(cart?.totalPrice || 0))}</div>
            <Link className="btn btn-primary" to="/checkout">Proceed to checkout</Link>
          </div>
        </>
      )}
    </main>
  );
}