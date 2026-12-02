import { useEffect, useMemo, useRef, useState } from "react";
import api, { API_BASE_URL, clearAuthSession, readAuthToken } from "../api.js";
import { Link } from "react-router-dom";

const CURRENCY = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const IMAGE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='600' viewBox='0 0 800 600'%3E%3Crect width='800' height='600' fill='%23f1f5f9'/%3E%3Cpath d='M300 360l75-90 55 65 40-45 95 110H235z' fill='%23cbd5e1'/%3E%3Ccircle cx='530' cy='195' r='34' fill='%23cbd5e1'/%3E%3Ctext x='400' y='470' text-anchor='middle' font-family='Arial' font-size='24' fill='%2364758b'%3EImage unavailable%3C/text%3E%3C/svg%3E";

function productIdFromLine(line) {
  return String(line?.productId?._id || line?.productId || "");
}

function imageSource(path) {
  if (!path || path === "0") return IMAGE_FALLBACK;
  if (/^(https?:|data:)/i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function responseMessage(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "Something went wrong. Please try again.";
}

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    cart: <><path d="M3 4h2l2.4 11.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    minus: <path d="M5 12h14" />,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8M12 13v9" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

export default function Products() {
  const [token, setToken] = useState(readAuthToken);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [cartLoading, setCartLoading] = useState(() => Boolean(readAuthToken()));
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authPending, setAuthPending] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [quantities, setQuantities] = useState({});
  const [pending, setPending] = useState({});
  const [notice, setNotice] = useState(null);
  const noticeTimer = useRef(null);
  const queuedCartAction = useRef(null);
  const cartMutation = useRef(false);
  const cartRevision = useRef(0);

  const notify = (message, type = "success") => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ message, type });
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const expireSession = () => {
    clearAuthSession();
    setToken(null);
    setCart(null);
    setCartLoading(false);
    setAuthMode("login");
    setAuthError("");
    setAuthOpen(true);
    notify("Your session expired. Please sign in again.", "error");
  };

  useEffect(() => {
    const controller = new AbortController();
    api.get("/product", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          if (!Array.isArray(response.data?.product)) {
            throw new Error("The server returned an invalid product collection.");
          }
          setProducts(response.data.product);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted && requestError.code !== "ERR_CANCELED") {
          setError(responseMessage(requestError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    const revision = cartRevision.current;
    api.get("/cart", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted && revision === cartRevision.current) {
          setCart(response.data?.cart || null);
        }
      })
      .catch((requestError) => {
        if (controller.signal.aborted || requestError.code === "ERR_CANCELED") return;
        if (requestError.response?.status === 401) {
          clearAuthSession();
          setToken(null);
          setCart(null);
          setCartLoading(false);
          setAuthMode("login");
          setAuthError("");
          setAuthOpen(true);
          setNotice({ message: "Your session expired. Please sign in again.", type: "error" });
          window.clearTimeout(noticeTimer.current);
          noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
        } else {
          setCart(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCartLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((product) => product.category).filter(Boolean))],
    [products],
  );

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const minValue = minimum === "" ? Number.NEGATIVE_INFINITY : Number(minimum);
    const maxValue = maximum === "" ? Number.POSITIVE_INFINITY : Number(maximum);
    const filtered = products.filter((product) => {
      const matchesText = !query ||
        `${product.name || ""} ${product.description || ""}`.toLowerCase().includes(query);
      const matchesCategory = category === "All" || product.category === category;
      const price = Number(product.price);
      return matchesText && matchesCategory && price >= minValue && price <= maxValue;
    });

    return filtered.sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      if (sort === "rating") return Number(b.rating?.average || 0) - Number(a.rating?.average || 0);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [products, search, category, sort, minimum, maximum]);

  const cartCount = (cart?.products || []).reduce((count, item) => count + Number(item.quantity || 0), 0);
  const cartQuantity = (productId) =>
    (cart?.products || []).find((line) => productIdFromLine(line) === String(productId))?.quantity || 0;

  const updateCart = async (product, action, selectedQuantity = 1, accessToken = token) => {
    if (!accessToken) {
      queuedCartAction.current = { product, action, selectedQuantity };
      setAuthMode("login");
      setAuthError("");
      setAuthOpen(true);
      return;
    }
    const productId = String(product._id);
    if (pending[productId] || cartMutation.current) return;
    if (product.isAvailable === false || Number(product.stock) < 1) {
      notify("This product is currently out of stock.", "error");
      return;
    }
    cartMutation.current = true;
    cartRevision.current += 1;
    setCartBusy(true);
    setPending((current) => ({ ...current, [productId]: true }));
    try {
      let response;
      if (action === "add") {
        const quantity = Number(selectedQuantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > Number(product.stock)) {
          notify("Choose a quantity within the available stock.", "error");
          return;
        }
        response = await api.post("/cart/add", { productId, quantity });
      } else {
        const route = action === "increase" ? "increase" : "decrease";
        response = await api.put(`/cart/${route}/${productId}`, {});
      }
      if (response.data?.cart) {
        cartRevision.current += 1;
        setCart(response.data.cart);
      }
      notify(response.data?.mse || (action === "add" ? "Added to your cart." : "Cart updated."));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        queuedCartAction.current = { product, action, selectedQuantity };
        expireSession();
      } else {
        notify(responseMessage(requestError), "error");
      }
    } finally {
      cartMutation.current = false;
      setCartBusy(false);
      setPending((current) => ({ ...current, [productId]: false }));
    }
  };

  const removeFromCart = async (productId) => {
    if (!token || pending[productId] || cartMutation.current) return;
    cartMutation.current = true;
    cartRevision.current += 1;
    setCartBusy(true);
    setPending((current) => ({ ...current, [productId]: true }));
    try {
      const response = await api.delete(`/cart/remove/${productId}`);
      if (response.data?.cart) {
        cartRevision.current += 1;
        setCart(response.data.cart);
      }
      notify(response.data?.mse || "Removed from your cart.");
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        expireSession();
      } else {
        notify(responseMessage(requestError), "error");
      }
    } finally {
      cartMutation.current = false;
      setCartBusy(false);
      setPending((current) => ({ ...current, [productId]: false }));
    }
  };

  const submitAuthentication = async (event) => {
    event.preventDefault();
    if (authPending) return;
    setAuthPending(true);
    setAuthError("");
    try {
      if (authMode === "register") {
        await api.post("/auth/register", {
          name: authName.trim(),
          email: authEmail.trim(),
          password: authPassword,
        });
      }
      const response = await api.post("/auth/login", {
        email: authEmail.trim(),
        password: authPassword,
      });
      const accessToken = response.data?.token;
      if (!accessToken) throw new Error("The authentication response did not include a token.");

      window.localStorage.setItem("token", accessToken);
      window.localStorage.setItem("user", JSON.stringify(response.data?.user || {}));
      setToken(accessToken);
      setCartLoading(true);
      setAuthOpen(false);
      setAuthPassword("");
      const queued = queuedCartAction.current;
      queuedCartAction.current = null;
      notify("Signed in successfully.");
      if (queued) {
        await updateCart(queued.product, queued.action, queued.selectedQuantity, accessToken);
      }
    } catch (requestError) {
      setAuthError(responseMessage(requestError));
    } finally {
      setAuthPending(false);
    }
  };

  const closeAuthentication = () => {
    if (authPending) return;
    setAuthOpen(false);
    queuedCartAction.current = null;
    setAuthPassword("");
    setAuthError("");
  };

  return (
    <div className="shop-page">
      <style>{`
        .shop-page{--shop-ink:#17243a;--shop-muted:#65738a;--shop-brand:#153e75;--shop-accent:#e8a63a;--shop-line:#e4e9f0;--shop-surface:#fff;--shop-bg:#f5f7fa;color:var(--shop-ink);background:var(--shop-bg);min-height:100vh;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
        .shop-page *{box-sizing:border-box}.shop-shell{width:min(1280px,calc(100% - 48px));margin:0 auto}
        .shop-hero{padding:42px 0 25px;background:linear-gradient(115deg,#102c53,#1a4a7b 62%,#356b91);color:#fff}
        .shop-hero-inner{display:grid;grid-template-columns:1fr auto;align-items:center;gap:24px}
        .shop-eyebrow{display:flex;align-items:center;gap:8px;color:#c9d8e8;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
        .shop-eyebrow:before{content:"";width:22px;height:2px;background:#e8a63a}
        .shop-title{font-size:clamp(30px,4vw,48px);line-height:1.05;letter-spacing:-.04em;margin:12px 0 10px;color:#fff;font-weight:780}
        .shop-lead{max-width:620px;color:#d4dfeb;font-size:15px;line-height:1.7;margin:0}
        .shop-cart-link{display:flex;align-items:center;gap:12px;color:#fff;text-decoration:none;padding:13px 16px;border:1px solid #ffffff55;border-radius:14px;background:#ffffff12;font-weight:700;transition:.18s}
        .shop-cart-link{font:inherit;cursor:pointer}.shop-cart-link:hover{background:#ffffff22;color:#fff;transform:translateY(-2px)}
        .shop-cart-icon{position:relative;display:grid;place-items:center}.shop-cart-badge{position:absolute;top:-9px;right:-11px;min-width:19px;height:19px;border-radius:99px;background:#e9a83b;color:#152642;font-size:11px;font-weight:900;display:grid;place-items:center;padding:0 4px}
        .shop-cart-panel{position:relative;z-index:3;margin-top:-1px;padding:17px 19px;background:#fff;border:1px solid var(--shop-line);border-radius:0 0 15px 15px;box-shadow:0 14px 28px #10284615}
        .shop-cart-panel-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}.shop-cart-panel-head h2{margin:0;font-size:15px}.shop-cart-close{border:0;background:transparent;color:#607189;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
        .shop-cart-line{display:grid;grid-template-columns:1fr auto;gap:8px;padding:9px 0;border-top:1px solid #edf0f4;color:#40536b;font-size:12px}.shop-cart-line small{display:block;color:#8490a0;font-size:10px;margin-top:3px}
        .shop-cart-remove{grid-column:1/-1;justify-self:start;padding:2px 0;border:0;background:transparent;color:#a34343;font:inherit;font-size:10px;font-weight:750;cursor:pointer}.shop-cart-remove:hover{text-decoration:underline}
        .shop-auth-backdrop{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:18px;background:#102037b8;backdrop-filter:blur(4px)}
        .shop-auth-card{width:min(440px,100%);padding:25px;border:1px solid #e4e9f0;border-radius:17px;background:#fff;box-shadow:0 24px 70px #07162845}
        .shop-auth-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:19px}.shop-auth-head h2{margin:0 0 5px;color:#19283c;font-size:21px;letter-spacing:-.03em}.shop-auth-head p{margin:0;color:#6b798b;font-size:12px;line-height:1.55}
        .shop-auth-close{width:34px;height:34px;border:1px solid #e1e6ed;border-radius:9px;background:#fff;color:#5f6e82;font:inherit;font-size:20px;cursor:pointer}
        .shop-auth-form{display:grid;gap:12px}.shop-auth-form label{display:grid;gap:6px;color:#506178;font-size:11px;font-weight:750}
        .shop-auth-form input{height:42px;width:100%;border:1px solid #dfe5ec;border-radius:9px;padding:0 11px;color:#1f3047;font:inherit;font-size:13px;outline:none}
        .shop-auth-form input:focus{border-color:#4b78aa;box-shadow:0 0 0 3px #1c57851c}
        .shop-auth-error{padding:10px 11px;border:1px solid #f0d7d7;border-radius:8px;background:#fff4f4;color:#9e3f3f;font-size:11px}
        .shop-auth-submit{height:44px;border:0;border-radius:9px;background:#173f70;color:#fff;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
        .shop-auth-submit:disabled{opacity:.6;cursor:wait}.shop-auth-switch{padding:5px;border:0;background:transparent;color:#255785;font:inherit;font-size:11px;font-weight:750;cursor:pointer}
        .shop-cart-total{display:flex;justify-content:space-between;margin-top:7px;padding-top:12px;border-top:1px solid var(--shop-line);font-size:13px;font-weight:800}
        .shop-main{padding:28px 0 56px}.shop-toolbar{display:grid;grid-template-columns:minmax(220px,1.5fr) repeat(3,minmax(130px,.7fr));gap:11px;padding:14px;background:#fff;border:1px solid var(--shop-line);border-radius:16px;box-shadow:0 8px 26px #152b4710}
        .shop-search{position:relative}.shop-search-icon{position:absolute;top:50%;left:14px;transform:translateY(-50%);color:#7c8999;pointer-events:none}
        .shop-input,.shop-select{height:46px;width:100%;border:1px solid #dfe5ec;border-radius:10px;background:#fff;color:#203047;font:inherit;font-size:13px;padding:0 13px;outline:none}
        .shop-search .shop-input{padding-left:42px}.shop-input:focus,.shop-select:focus{border-color:#4b78aa;box-shadow:0 0 0 3px #1c57851c}
        .shop-price-range{display:flex;gap:7px}.shop-price-range .shop-input{min-width:0}
        .shop-category-row{display:flex;align-items:center;gap:8px;overflow-x:auto;padding:17px 0 13px;scrollbar-width:thin}
        .shop-category-label{font-size:12px;font-weight:800;color:#52637a;white-space:nowrap;margin-right:3px}
        .shop-chip{border:1px solid #dfe5ec;background:#fff;color:#596a80;border-radius:999px;padding:8px 14px;font:inherit;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer;transition:.18s}
        .shop-chip:hover{border-color:#aabbd0;color:var(--shop-brand)}.shop-chip-active{background:#163e70;color:white;border-color:#163e70}
        .shop-results{display:flex;justify-content:space-between;align-items:center;margin:7px 0 14px;color:var(--shop-muted);font-size:13px}
        .shop-results strong{color:var(--shop-ink)}.shop-results-note{font-size:12px}
        .shop-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:17px}
        .shop-card{display:flex;flex-direction:column;min-width:0;overflow:hidden;background:#fff;border:1px solid var(--shop-line);border-radius:15px;box-shadow:0 5px 18px #172b4508;transition:transform .2s ease,box-shadow .2s ease}
        .shop-card:hover{transform:translateY(-4px);box-shadow:0 15px 32px #172b451a}
        .shop-image-wrap{height:205px;background:#f2f5f8;overflow:hidden;position:relative}
        .shop-image{width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s ease}.shop-card:hover .shop-image{transform:scale(1.035)}
        .shop-category-tag{position:absolute;top:12px;left:12px;padding:6px 9px;border-radius:999px;background:#fffE;color:#354b65;font-size:10px;font-weight:800;letter-spacing:.035em}
        .shop-card-body{display:flex;flex:1;flex-direction:column;padding:15px}
        .shop-card-title{font-size:15px;line-height:1.35;letter-spacing:-.01em;font-weight:760;color:#1c2a3e;margin:0 0 7px;min-height:40px}
        .shop-card-title a{color:inherit;text-decoration:none}.shop-card-title a:hover{text-decoration:underline}
        .shop-description{color:#69788c;font-size:12px;line-height:1.6;margin:0 0 12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:38px}
        .shop-rating{display:flex;align-items:center;gap:5px;color:#69788c;font-size:11px;margin:0 0 9px}.shop-stars{color:#d7951f;letter-spacing:1px;font-size:12px}.shop-rating strong{color:#30445e}
        .shop-price{font-size:22px;font-weight:850;letter-spacing:-.035em;color:#142d4b}.shop-price-row{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
        .shop-old-price{font-size:12px;color:#8894a3;text-decoration:line-through}.shop-discount{font-size:10px;font-weight:800;color:#278056}
        .shop-stock{font-size:11px;font-weight:750;margin:0 0 12px}.shop-stock-good{color:#278056}.shop-stock-low{color:#b16b17}.shop-stock-out{color:#b64747}
        .shop-card-actions{display:flex;align-items:center;gap:8px;margin-top:auto}.shop-quantity-select{height:40px;width:68px;border:1px solid #dce3eb;border-radius:9px;background:#fff;color:#26364b;padding:0 8px;font:inherit;font-size:12px}
        .shop-primary-btn,.shop-secondary-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;border:0;border-radius:10px;padding:0 14px;font:inherit;font-size:12px;font-weight:800;cursor:pointer;transition:transform .16s ease,background .16s ease;white-space:nowrap}
        .shop-primary-btn{flex:1;background:#173f70;color:#fff}.shop-primary-btn:hover:not(:disabled){background:#23588f;transform:translateY(-1px)}.shop-primary-btn:disabled{opacity:.55;cursor:not-allowed}
        .shop-stepper{display:flex;flex:1;align-items:center;justify-content:space-between;gap:10px;border:1px solid #dce3eb;border-radius:10px;height:42px;padding:4px;background:#fff}
        .shop-step-btn{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:7px;color:#183d69;background:#edf3f9;cursor:pointer}.shop-step-btn:hover:not(:disabled){background:#dce9f5}.shop-step-btn:disabled{opacity:.45;cursor:not-allowed}
        .shop-step-count{font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}
        .shop-skeleton{height:365px;border-radius:15px;background:linear-gradient(100deg,#e9edf2 20%,#f7f8fa 38%,#e9edf2 58%);background-size:200% 100%;animation:shop-shimmer 1.35s linear infinite}
        @keyframes shop-shimmer{to{background-position-x:-200%}}
        .shop-state{padding:54px 24px;text-align:center;background:#fff;border:1px solid var(--shop-line);border-radius:16px}
        .shop-state-mark{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 15px;border-radius:16px;background:#eaf1f8;color:#214f80}
        .shop-state h2{margin:0 0 7px;font-size:20px;letter-spacing:-.02em}.shop-state p{margin:0 auto 16px;max-width:440px;color:#69788c;font-size:13px;line-height:1.65}
        .shop-retry{border:0;border-radius:9px;background:#173f70;color:#fff;padding:11px 17px;font:inherit;font-weight:750;cursor:pointer}
        .shop-toast{position:fixed;z-index:20;right:22px;bottom:22px;max-width:min(420px,calc(100vw - 32px));padding:14px 18px;border-radius:12px;background:#173e35;color:#fff;font-size:13px;font-weight:700;box-shadow:0 15px 38px #091a2b33;animation:shop-toast-in .22s ease-out}
        .shop-toast-error{background:#8c3535}@keyframes shop-toast-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        .shop-footer{background:#102844;color:#d3dce7;padding:26px 0}.shop-footer-inner{display:flex;justify-content:space-between;gap:20px;align-items:center;font-size:12px}.shop-footer-brand{font-weight:850;color:#fff;font-size:14px}.shop-footer a{color:#d3dce7;text-decoration:none}.shop-footer a:hover{color:#fff}
        @media(max-width:1100px){.shop-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.shop-image-wrap{height:195px}}
        @media(max-width:820px){.shop-shell{width:min(100% - 32px,680px)}.shop-toolbar{grid-template-columns:1fr 1fr}.shop-search{grid-column:1/-1}.shop-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.shop-image-wrap{height:190px}.shop-hero{padding:34px 0 24px}}
        @media(max-width:520px){.shop-shell{width:calc(100% - 26px)}.shop-hero-inner{grid-template-columns:1fr;gap:18px}.shop-cart-link{justify-self:start;padding:10px 13px}.shop-title{font-size:33px}.shop-toolbar{grid-template-columns:1fr}.shop-search{grid-column:auto}.shop-price-range{grid-column:auto}.shop-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.shop-image-wrap{height:145px}.shop-card-body{padding:11px}.shop-card-title{font-size:13px;min-height:36px}.shop-description{font-size:11px;min-height:35px}.shop-price{font-size:18px}.shop-card-actions{gap:5px}.shop-primary-btn{padding:0 8px;font-size:11px}.shop-quantity-select{width:54px}.shop-footer-inner{align-items:flex-start;flex-direction:column;gap:8px}}
        @media(max-width:360px){.shop-grid{grid-template-columns:1fr}.shop-image-wrap{height:210px}.shop-card-title{font-size:15px}.shop-card-body{padding:14px}}
        @media(prefers-reduced-motion:reduce){.shop-page *,.shop-page *:before,.shop-page *:after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
      `}</style>

      <section className="shop-hero">
        <div className="shop-shell shop-hero-inner">
          <div>
            <div className="shop-eyebrow">Thoughtfully selected essentials</div>
            <h1 className="shop-title">Find your next favourite.</h1>
            <p className="shop-lead">Explore a considered collection of everyday technology and design, selected for quality, usefulness and lasting value.</p>
          </div>
          <button type="button" className="shop-cart-link" onClick={() => setCartOpen((open) => !open)} aria-label={`View cart summary, ${cartCount} items`} aria-expanded={cartOpen} aria-haspopup="dialog">
            <span className="shop-cart-icon"><Icon name="cart" size={23} /><span className="shop-cart-badge">{cartLoading ? "…" : cartCount}</span></span>
            <span>Cart summary <span aria-hidden="true">→</span></span>
          </button>
        </div>
      </section>

      {cartOpen && <section className="shop-shell shop-cart-panel" role="dialog" aria-label="Cart summary">
        <div className="shop-cart-panel-head"><h2>Your cart</h2><button className="shop-cart-close" type="button" onClick={() => setCartOpen(false)}>Close <span aria-hidden="true">×</span></button></div>
        {!token ? <p className="shop-description">Sign in to see your saved cart and quantities.</p> : cartLoading ? <p className="shop-description">Loading your cart…</p> : !cartCount ? <p className="shop-description">Your cart is empty. Add an item to get started.</p> : <>
          {(cart?.products || []).map((line) => {
            const product = line.productId && typeof line.productId === "object" ? line.productId : null;
            const productId = productIdFromLine(line);
            return <div className="shop-cart-line" key={product?._id || productId}><span>{product?.name || "Product"}<small>Qty {line.quantity} · {CURRENCY.format(Number(product?.price || 0))} each</small></span><strong>{CURRENCY.format(Number(product?.price || 0) * Number(line.quantity || 0))}</strong><button className="shop-cart-remove" type="button" onClick={() => removeFromCart(productId)} disabled={Boolean(pending[productId])}>{pending[productId] ? "Removing…" : "Remove item"}</button></div>;
          })}
          <div className="shop-cart-total"><span>Cart subtotal</span><span>{CURRENCY.format(Number(cart?.totalPrice || 0))}</span></div>
        </>}
      </section>}

      <main className="shop-main">
        <div className="shop-shell">
          <section className="shop-toolbar" aria-label="Product filters">
            <label className="shop-search">
              <span className="shop-search-icon"><Icon name="search" /></span>
              <input className="shop-input" type="search" placeholder="Search products" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products" />
            </label>
            <label>
              <span className="visually-hidden">Sort products</span>
              <select className="shop-select" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products">
                <option value="newest">Newest first</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
            <div className="shop-price-range" aria-label="Filter by price range">
              <input className="shop-input" type="number" min="0" placeholder="Min ₹" value={minimum} onChange={(event) => setMinimum(event.target.value)} aria-label="Minimum price" />
              <input className="shop-input" type="number" min="0" placeholder="Max ₹" value={maximum} onChange={(event) => setMaximum(event.target.value)} aria-label="Maximum price" />
            </div>
            <div className="shop-results-note" style={{ alignSelf: "center", textAlign: "right" }}>
              Prices shown in <strong>INR</strong>
            </div>
          </section>

          {categories.length > 1 && (
            <nav className="shop-category-row" aria-label="Product categories">
              <span className="shop-category-label">Browse:</span>
              {categories.map((item) => (
                <button key={item} type="button" className={`shop-chip ${category === item ? "shop-chip-active" : ""}`} onClick={() => setCategory(item)} aria-pressed={category === item}>
                  {item}
                </button>
              ))}
            </nav>
          )}

          <div className="shop-results">
            <span><strong>{loading ? " " : visibleProducts.length}</strong> {visibleProducts.length === 1 ? "item" : "items"} available</span>
            <span className="shop-results-note">Curated for everyday living</span>
          </div>

          {loading ? (
            <div className="shop-grid" aria-label="Loading products" aria-busy="true">
              {Array.from({ length: 8 }, (_, index) => <div className="shop-skeleton" key={index} />)}
            </div>
          ) : error ? (
            <div className="shop-state" role="alert">
              <div className="shop-state-mark"><Icon name="box" size={23} /></div>
              <h2>We couldn’t load the collection</h2>
              <p>{error}</p>
              <button type="button" className="shop-retry" onClick={() => {
                setLoading(true);
                setError("");
                setRefreshKey((current) => current + 1);
              }}>Try again</button>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="shop-state">
              <div className="shop-state-mark"><Icon name="search" size={23} /></div>
              <h2>No matching products</h2>
              <p>Try a different search, category or price range to see more of the collection.</p>
              <button type="button" className="shop-retry" onClick={() => { setSearch(""); setCategory("All"); setMinimum(""); setMaximum(""); }}>Clear filters</button>
            </div>
          ) : (
            <div className="shop-grid">
              {visibleProducts.map((product) => {
                const quantityInCart = cartQuantity(product._id);
                const outOfStock = product.isAvailable === false || Number(product.stock) <= 0;
                const quantity = quantities[product._id] || 1;
                const busy = Boolean(pending[product._id]);
                const currentPrice = Number(product.price);
                const rating = Number(product.rating?.average || 0);
                return (
                  <article className="shop-card" key={product._id}>
                    <div className="shop-image-wrap">
                      <img className="shop-image" src={imageSource(product.image)} alt={product.name || "Product image"} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = IMAGE_FALLBACK; }} />
                      {product.category && <span className="shop-category-tag">{product.category}</span>}
                    </div>
                    <div className="shop-card-body">
                      <h2 className="shop-card-title"><Link to={`/product/${product._id}`}>{product.name}</Link></h2>
                      <p className="shop-description">{product.description || "A considered everyday essential, selected for quality and lasting value."}</p>
                      {rating > 0 && (
                        <div className="shop-rating" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
                          <span className="shop-stars" aria-hidden="true">★★★★★</span>
                          <strong>{rating.toFixed(1)}</strong>
                          <span>({Number(product.rating?.count || 0)})</span>
                        </div>
                      )}
                      <div className="shop-price-row">
                        <span className="shop-price">{CURRENCY.format(currentPrice || 0)}</span>
                      </div>
                      <p className={`shop-stock ${outOfStock ? "shop-stock-out" : Number(product.stock) <= 5 ? "shop-stock-low" : "shop-stock-good"}`}>
                        {outOfStock ? "Currently unavailable" : Number(product.stock) <= 5 ? `Only ${product.stock} left` : "In stock"}
                      </p>
                      <div className="shop-card-actions">
                        {!quantityInCart && !outOfStock && (
                          <select className="shop-quantity-select" value={Math.min(quantity, Number(product.stock))} onChange={(event) => setQuantities((current) => ({ ...current, [product._id]: Number(event.target.value) }))} aria-label={`Quantity for ${product.name}`}>
                            {Array.from({ length: Math.min(Number(product.stock), 10) }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
                          </select>
                        )}
                        {quantityInCart > 0 ? (
                          <div className="shop-stepper" aria-label={`${quantityInCart} ${product.name} in cart`}>
                            <button type="button" className="shop-step-btn" onClick={() => updateCart(product, "decrease")} disabled={busy || cartBusy} aria-label={`Remove one ${product.name}`}><Icon name="minus" size={16} /></button>
                            <span className="shop-step-count">{quantityInCart}</span>
                            <button type="button" className="shop-step-btn" onClick={() => updateCart(product, "increase")} disabled={busy || cartBusy || quantityInCart >= Number(product.stock)} aria-label={`Add one ${product.name}`}><Icon name="plus" size={16} /></button>
                          </div>
                        ) : (
                          <button type="button" className="shop-primary-btn" onClick={() => updateCart(product, "add", quantity)} disabled={outOfStock || busy || cartBusy || cartLoading}>
                            {outOfStock ? "Unavailable" : busy ? "Adding…" : "Add to cart"}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <footer className="shop-footer">
        <div className="shop-shell shop-footer-inner">
          <span className="shop-footer-brand">KEC Market</span>
          <span>Quality essentials, thoughtfully selected.</span>
          <Link to="/products">Browse collection ↑</Link>
        </div>
      </footer>
      {authOpen && <div className="shop-auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAuthentication(); }}>
        <section className="shop-auth-card" role="dialog" aria-modal="true" aria-labelledby="shop-auth-title">
          <div className="shop-auth-head"><div><h2 id="shop-auth-title">{authMode === "login" ? "Sign in to continue" : "Create your account"}</h2><p>Your cart will be updated as soon as your account is verified.</p></div><button className="shop-auth-close" type="button" onClick={closeAuthentication} disabled={authPending} aria-label="Close sign-in dialog">×</button></div>
          <form className="shop-auth-form" onSubmit={submitAuthentication}>
            {authMode === "register" && <label>Name<input type="text" autoComplete="name" minLength={2} required value={authName} onChange={(event) => setAuthName(event.target.value)} /></label>}
            <label>Email<input type="email" autoComplete="email" required value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} /></label>
            <label>Password<input type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={authMode === "register" ? 8 : 1} required value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} /></label>
            {authError && <div className="shop-auth-error" role="alert">{authError}</div>}
            <button className="shop-auth-submit" type="submit" disabled={authPending}>{authPending ? "Please wait…" : authMode === "login" ? "Sign in and add item" : "Create account and add item"}</button>
            <button className="shop-auth-switch" type="button" onClick={() => { setAuthMode((mode) => mode === "login" ? "register" : "login"); setAuthError(""); }}>{authMode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}</button>
          </form>
        </section>
      </div>}
      {notice && <div className={`shop-toast ${notice.type === "error" ? "shop-toast-error" : ""}`} role={notice.type === "error" ? "alert" : "status"}>{notice.message}</div>}
    </div>
  );
}
