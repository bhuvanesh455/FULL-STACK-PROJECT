import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api, { API_BASE_URL, readAuthToken } from "../api.js";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const FALLBACK_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='600'%3E%3Crect width='100%25' height='100%25' fill='%23f1f5f9'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2364758b' font-family='Arial' font-size='24'%3EImage unavailable%3C/text%3E%3C/svg%3E";

function imageUrl(image) {
  if (!image) return FALLBACK_IMAGE;
  if (/^(https?:|data:)/i.test(image)) return image;
  return `${API_BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function messageFrom(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "The request could not be completed.";
}

export default function ProductDetails() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loadedId, setLoadedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/product/${id}`, { signal: controller.signal })
      .then((response) => {
        if (!response.data?.product) throw new Error("The server returned an invalid product response.");
        if (!controller.signal.aborted) {
          setProduct(response.data.product);
          setError("");
          setLoadedId(id);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted && requestError.code !== "ERR_CANCELED") {
          setError(messageFrom(requestError));
          setProduct(null);
          setLoadedId(id);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, retry]);

  const addToCart = async () => {
    if (!product || adding) return;
    if (!readAuthToken()) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    setAdding(true);
    setNotice("");
    setError("");
    try {
      const response = await api.post("/cart/add", { productId: product._id, quantity: 1 });
      setNotice(response.data?.mse || "Added to your cart.");
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate("/login", { replace: true, state: { from: location.pathname, sessionExpired: true } });
      } else {
        setError(messageFrom(requestError));
      }
    } finally {
      setAdding(false);
    }
  };

  if (loading || loadedId !== id) {
    return <main className="container py-5" aria-busy="true"><p className="text-secondary" role="status">Loading product…</p></main>;
  }

  if (error || !product) {
    return (
      <main className="container py-5">
        <div className="alert alert-danger" role="alert">{error || "Product not found."}</div>
        <button className="btn btn-outline-primary me-2" type="button" onClick={() => { setLoading(true); setRetry((current) => current + 1); }}>Try again</button>
        <Link className="btn btn-link" to="/products">Back to products</Link>
      </main>
    );
  }

  const unavailable = product.isAvailable === false || Number(product.stock) < 1;
  return (
    <main className="container py-5" style={{ maxWidth: "1100px" }}>
      <p className="mb-4"><Link to="/products">Products</Link>{product.category ? ` / ${product.category}` : ""}</p>
      <div className="row g-4 align-items-start">
        <div className="col-md-6">
          <img
            className="img-fluid rounded-3 bg-light w-100"
            style={{ maxHeight: "520px", objectFit: "cover" }}
            src={imageUrl(product.image)}
            alt={product.name}
            onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = FALLBACK_IMAGE; }}
          />
        </div>
        <section className="col-md-6">
          <div className="text-uppercase small text-secondary fw-semibold mb-2">{product.category || "General"}</div>
          <h1 className="display-6 fw-bold">{product.name}</h1>
          <p className="text-secondary lh-lg">{product.description}</p>
          <div className="fs-3 fw-bold mb-3">{INR.format(Number(product.price || 0))}</div>
          <p className={unavailable ? "text-danger" : "text-success"}>{unavailable ? "Currently unavailable" : `${product.stock} in stock`}</p>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          {notice && <div className="alert alert-success" role="status">{notice}</div>}
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-primary btn-lg" type="button" onClick={addToCart} disabled={unavailable || adding}>
              {adding ? "Adding…" : "Add to cart"}
            </button>
            <Link className="btn btn-outline-primary btn-lg" to="/cart">View cart</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
