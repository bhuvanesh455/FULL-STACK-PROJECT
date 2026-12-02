import { useEffect, useMemo, useRef, useState } from "react";
import api, { API_BASE_URL, clearAuthSession, readAuthToken } from "../api.js";
import { Link } from "react-router-dom";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

function messageFrom(error) {
  return error?.response?.data?.mse || error?.response?.data?.message || error?.message || "The request could not be completed.";
}

function productsFromResponse(response) {
  if (!Array.isArray(response.data?.product)) {
    throw new Error("The server returned an invalid product collection.");
  }
  return response.data.product;
}

function imageUrl(path) {
  if (!path) return "";
  if (/^(https?:|data:)/i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function formatTimestamp(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : date.toLocaleString();
}

const ACTIVITY_ENDPOINTS = {
  customers: { endpoint: "/admin/customers", responseKey: "customers" },
  carts: { endpoint: "/admin/carts", responseKey: "carts" },
  logins: { endpoint: "/admin/login-history", responseKey: "loginHistory" },
};

const newDraft = () => ({
  name: "", description: "", price: "", stock: "", category: "General",
  image: "", lowStockThreshold: 5, isAvailable: true, ratingAverage: 0, ratingCount: 0,
});

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8M12 13v9" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    cart: <><path d="M3 4h2l2.4 11.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 8H6" /><circle cx="10" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    bars: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function Adminproduct() {
  const token = useMemo(() => readAuthToken(), []);
  const [adminAccess, setAdminAccess] = useState(token ? null : false);
  const [accessMessage, setAccessMessage] = useState(token ? "" : "An authenticated administrator session is required to manage products.");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [pageError, setPageError] = useState("");
  const [section, setSection] = useState("overview");
  const [activityData, setActivityData] = useState({ customers: [], carts: [], loginHistory: [] });
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [activityRefresh, setActivityRefresh] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(newDraft);
  const [saving, setSaving] = useState(false);
  const [imageReading, setImageReading] = useState(false);
  const [busy, setBusy] = useState({});
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const imageReader = useRef(null);

  const notify = (text) => {
    window.clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  };
  const expireSession = () => {
    clearAuthSession();
    setAdminAccess(false);
    setAccessMessage("Your session expired. Sign in again to continue.");
  };

  const fetchProducts = async (signal) => {
    const response = await api.get("/product/admin", { signal });
    setProducts(productsFromResponse(response));
    setPageError("");
  };

  const refresh = async () => {
    setLoading(true);
    setPageError("");
    try {
      await fetchProducts();
    } catch (error) {
      if (error.response?.status === 401) expireSession();
      setPageError(messageFrom(error));
    } finally {
      setLoading(false);
    }
  };

  const refreshActivity = () => {
    setActivityError("");
    setActivityLoading(true);
    setActivityRefresh((current) => current + 1);
  };

  const selectSection = (nextSection) => {
    setSection(nextSection);
    setSidebarOpen(false);
    if (ACTIVITY_ENDPOINTS[nextSection]) {
      setActivityError("");
      setActivityLoading(true);
    }
  };

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    const config = {
      signal: controller.signal,
    };
    const loadInitialData = async () => {
      try {
        await api.get("/admin/stats", config);
        if (controller.signal.aborted) return;
        setAdminAccess(true);
      } catch (error) {
        if (controller.signal.aborted || error.code === "ERR_CANCELED") return;
        if (error.response?.status === 401) {
          clearAuthSession();
          setAdminAccess(false);
          setAccessMessage("Your session expired. Sign in again to continue.");
          return;
        }
        if (error.response?.status === 403) {
          setAdminAccess(false);
          setAccessMessage("This account is not permitted to access the admin dashboard.");
          return;
        }
        setAdminAccess(null);
        setPageError(messageFrom(error));
        return;
      }

      try {
        const response = await api.get("/product/admin", config);
        if (!controller.signal.aborted) {
          setProducts(productsFromResponse(response));
          setPageError("");
        }
      } catch (error) {
        if (!controller.signal.aborted && error.code !== "ERR_CANCELED") {
          if (error.response?.status === 401) {
            clearAuthSession();
            setAdminAccess(false);
            setAccessMessage("Your session expired. Sign in again to continue.");
          } else {
            setPageError(messageFrom(error));
          }
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadInitialData();
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    const activityConfig = ACTIVITY_ENDPOINTS[section];
    if (adminAccess !== true || !activityConfig) return undefined;

    const controller = new AbortController();
    api.get(activityConfig.endpoint, { signal: controller.signal })
      .then((response) => {
        const records = response.data?.[activityConfig.responseKey];
        if (!Array.isArray(records)) {
          throw new Error("The server returned an invalid activity response.");
        }
        if (!controller.signal.aborted) {
          setActivityData((current) => ({ ...current, [activityConfig.responseKey]: records }));
          setActivityError("");
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.code === "ERR_CANCELED") return;
        if (error.response?.status === 401) {
          clearAuthSession();
          setAdminAccess(false);
          setAccessMessage("Your session expired. Sign in again to continue.");
        } else if (error.response?.status === 403) {
          setAdminAccess(false);
          setAccessMessage("This account is not permitted to access admin activity.");
        }
        setActivityError(messageFrom(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setActivityLoading(false);
      });

    return () => controller.abort();
  }, [adminAccess, activityRefresh, section]);

  useEffect(() => () => {
    window.clearTimeout(toastTimer.current);
    const reader = imageReader.current;
    imageReader.current = null;
    reader?.abort();
  }, []);

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category).filter(Boolean))].sort(),
    [products],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesText = !query || `${product.name || ""} ${product.description || ""} ${product.category || ""}`.toLowerCase().includes(query);
      const matchesCategory = category === "all" || product.category === category;
      const stock = Number(product.stock || 0);
      const threshold = Number(product.lowStockThreshold ?? 5);
      const matchesStock = stockFilter === "all" ||
        (stockFilter === "out" && stock <= 0) ||
        (stockFilter === "low" && stock > 0 && stock <= threshold) ||
        (stockFilter === "available" && stock > 0);
      return matchesText && matchesCategory && matchesStock;
    }).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  }, [products, search, category, stockFilter]);

  const stats = useMemo(() => ({
    visibleCount: products.length,
    totalStock: products.reduce((sum, product) => sum + Math.max(0, Number(product.stock || 0)), 0),
    lowStock: products.filter((product) => Number(product.stock || 0) > 0 && Number(product.stock || 0) <= Number(product.lowStockThreshold ?? 5)).length,
    outOfStock: products.filter((product) => Number(product.stock || 0) <= 0).length,
  }), [products]);

  const startCreate = () => {
    setEditing(null);
    setDraft(newDraft());
    setDialogOpen(true);
  };
  const startEdit = (product) => {
    setEditing(product);
    setDraft({
      name: product.name || "",
      description: product.description || "",
      price: product.price ?? "",
      stock: product.stock ?? 0,
      category: product.category || "General",
      image: product.image || "",
      lowStockThreshold: product.lowStockThreshold ?? 5,
      isAvailable: product.isAvailable !== false,
      ratingAverage: product.rating?.average ?? 0,
      ratingCount: product.rating?.count ?? 0,
    });
    setDialogOpen(true);
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    const price = Number(draft.price);
    const stock = Number(draft.stock);
    const threshold = Number(draft.lowStockThreshold);
    if (!draft.name.trim() || !draft.description.trim() || !Number.isFinite(price) || price < 0 ||
      !Number.isInteger(stock) || stock < 0 || !Number.isFinite(threshold) || threshold < 0 ||
      !Number.isFinite(Number(draft.ratingAverage)) || Number(draft.ratingAverage) < 0 || Number(draft.ratingAverage) > 5 ||
      !Number.isInteger(Number(draft.ratingCount)) || Number(draft.ratingCount) < 0) {
      notify("Enter valid product details and a non-negative whole-number stock.");
      return;
    }
    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      price,
      stock,
      category: draft.category.trim() || "General",
      image: draft.image.trim(),
      lowStockThreshold: threshold,
      isAvailable: Boolean(draft.isAvailable),
      rating: { average: Number(draft.ratingAverage || 0), count: Number(draft.ratingCount || 0) },
    };
    setSaving(true);
    try {
      const response = editing
        ? await api.put(`/product/${editing._id}`, payload)
        : await api.post("/product", payload);
      const saved = response.data?.product;
      if (saved) {
        setProducts((current) => editing
          ? current.map((item) => item._id === saved._id ? saved : item)
          : [saved, ...current]);
      } else {
        await fetchProducts();
      }
      setDialogOpen(false);
      notify(editing ? "Product updated." : "Product created.");
    } catch (error) {
      if (error.response?.status === 401) expireSession();
      notify(messageFrom(error));
    } finally {
      setSaving(false);
    }
  };

  const updateProduct = async (product, changes, successMessage) => {
    setBusy((current) => ({ ...current, [product._id]: true }));
    try {
      const response = await api.put(`/product/${product._id}`, changes);
      const updated = response.data?.product;
      if (updated) setProducts((current) => current.map((item) => item._id === updated._id ? updated : item));
      else await fetchProducts();
      notify(successMessage);
    } catch (error) {
      if (error.response?.status === 401) expireSession();
      notify(messageFrom(error));
    } finally {
      setBusy((current) => ({ ...current, [product._id]: false }));
    }
  };

  const changeStock = async (product) => {
    const value = window.prompt(`Set stock for ${product.name}`, String(product.stock ?? 0));
    if (value === null) return;
    if (!/^\d+$/.test(value)) {
      notify("Stock must be a non-negative whole number.");
      return;
    }
    await updateProduct(product, { stock: Number(value) }, "Inventory updated.");
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete “${product.name}”? This cannot be undone.`)) return;
    setBusy((current) => ({ ...current, [product._id]: true }));
    try {
      await api.delete(`/product/${product._id}`);
      setProducts((current) => current.filter((item) => item._id !== product._id));
      notify("Product deleted.");
    } catch (error) {
      if (error.response?.status === 401) expireSession();
      notify(messageFrom(error));
    } finally {
      setBusy((current) => ({ ...current, [product._id]: false }));
    }
  };

  const selectImageFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 600 * 1024) {
      notify("Image files must be 600 KB or smaller.");
      return;
    }

    const previousReader = imageReader.current;
    imageReader.current = null;
    previousReader?.abort();
    const reader = new FileReader();
    imageReader.current = reader;
    setImageReading(true);
    reader.onload = () => {
      if (imageReader.current !== reader) return;
      imageReader.current = null;
      setImageReading(false);
      if (typeof reader.result !== "string") {
        notify("The selected image could not be read.");
        return;
      }
      setDraft((current) => ({ ...current, image: reader.result }));
      notify("Image selected. Save the product to apply it.");
    };
    reader.onerror = () => {
      if (imageReader.current !== reader) return;
      imageReader.current = null;
      setImageReading(false);
      notify("The selected image could not be read.");
    };
    reader.onabort = () => {
      if (imageReader.current !== reader) return;
      imageReader.current = null;
      setImageReading(false);
    };
    reader.readAsDataURL(file);
  };

  const navSections = [
    { id: "overview", label: "Overview", icon: "grid" },
    { id: "products", label: "Products", icon: "box" },
    { id: "inventory", label: "Inventory", icon: "box" },
    { id: "customers", label: "Customer activity", icon: "users" },
    { id: "carts", label: "Cart activity", icon: "cart" },
    { id: "logins", label: "Login history", icon: "clock" },
  ];
  const title = navSections.find((item) => item.id === section)?.label || "Overview";

  const styles = `
    .adm-app{--ink:#19283c;--muted:#68778a;--blue:#183f6d;--line:#e3e8ef;--bg:#f3f5f8;min-height:100vh;display:flex;background:var(--bg);color:var(--ink);font:14px Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    .adm-app *{box-sizing:border-box}.adm-sidebar{position:sticky;top:0;display:flex;flex-direction:column;flex:0 0 242px;width:242px;height:100vh;padding:22px 14px;background:#13243a;color:#c5cfdd;z-index:10}
    .adm-brand{display:flex;align-items:center;gap:11px;padding:2px 9px 26px;color:#fff;text-decoration:none}.adm-brand-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;background:#244d79;font-weight:900}.adm-brand-title{font-size:15px;font-weight:850}.adm-brand-sub{display:block;color:#9eafc4;font-size:10px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;margin-top:3px}
    .adm-nav-caption{padding:10px 11px 7px;color:#7f92ab;font-size:10px;font-weight:850;letter-spacing:.13em;text-transform:uppercase}.adm-nav{display:grid;gap:4px}
    .adm-nav-button{width:100%;display:flex;align-items:center;gap:11px;padding:11px 12px;border:0;border-radius:9px;background:transparent;color:#aebbd0;text-align:left;font:inherit;font-size:12px;font-weight:650;cursor:pointer;transition:background .16s,color .16s}
    .adm-nav-button:hover{background:#ffffff0c;color:#fff}.adm-nav-active{background:#25466b;color:#fff;box-shadow:inset 3px 0 #e7ae54}
    .adm-sidebar-bottom{margin-top:auto;border-top:1px solid #ffffff17;padding:17px 9px 0;color:#8798ae;font-size:11px;line-height:1.6}
    .adm-main{min-width:0;flex:1}.adm-topbar{position:sticky;top:0;z-index:5;height:68px;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:0 30px;background:#ffffffed;border-bottom:1px solid var(--line);backdrop-filter:blur(12px)}
    .adm-top-left{display:flex;align-items:center;gap:13px}.adm-menu-toggle{display:none;place-items:center;width:38px;height:38px;border:1px solid var(--line);border-radius:9px;background:#fff;color:#35475e;cursor:pointer}
    .adm-breadcrumb{font-size:12px;color:#7b899a}.adm-breadcrumb strong{color:#26364b}.adm-top-right{display:flex;align-items:center;gap:13px}.adm-live{display:flex;align-items:center;gap:7px;color:#718096;font-size:11px;font-weight:650}.adm-live:before{content:"";width:7px;height:7px;background:#48a879;border-radius:50%;box-shadow:0 0 0 3px #48a8791b}.adm-avatar{display:grid;place-items:center;width:35px;height:35px;border-radius:50%;background:#e8eef5;color:#244a72;font-size:12px;font-weight:850}
    .adm-content{width:min(1360px,100%);margin:0 auto;padding:29px 30px 54px}.adm-heading-row{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:23px}
    .adm-kicker{color:#66778d;font-size:10px;font-weight:850;letter-spacing:.14em;text-transform:uppercase}.adm-title{margin:6px 0 5px;color:#1a293d;font-size:clamp(23px,3vw,30px);letter-spacing:-.04em;line-height:1.15;font-weight:820}.adm-desc{margin:0;color:#6b798b;font-size:12px;line-height:1.55}
    .adm-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 14px;border:0;border-radius:9px;background:#193f6d;color:#fff;font:inherit;font-size:12px;font-weight:800;cursor:pointer;transition:background .16s,transform .16s}
    .adm-primary:hover:not(:disabled){background:#24588d;transform:translateY(-1px)}.adm-primary:disabled{opacity:.55;cursor:not-allowed}.adm-quiet{border:1px solid var(--line);background:#fff;color:#34475f;border-radius:8px;padding:8px 11px;font:inherit;font-size:11px;font-weight:750;cursor:pointer}.adm-quiet:hover{background:#f4f7fa}
    .adm-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0 0 21px}.adm-stat{padding:17px 18px;border:1px solid var(--line);border-radius:13px;background:#fff;box-shadow:0 4px 14px #13263a06}
    .adm-stat-top{display:flex;align-items:center;justify-content:space-between;color:#718096;font-size:11px;font-weight:700}.adm-stat-icon{display:grid;place-items:center;width:31px;height:31px;border-radius:9px;background:#eff4f9;color:#214e7b}.adm-stat-value{margin-top:11px;font-size:24px;line-height:1;font-weight:850;letter-spacing:-.04em;color:#1b2d43;font-variant-numeric:tabular-nums}.adm-stat-note{margin-top:7px;color:#8490a0;font-size:10px}
    .adm-panel{border:1px solid var(--line);border-radius:13px;background:#fff;box-shadow:0 4px 15px #13263a06;overflow:hidden}.adm-panel-head{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:17px 19px;border-bottom:1px solid #edf0f4}.adm-panel-title{margin:0;font-size:14px;font-weight:820}.adm-panel-subtitle{margin:4px 0 0;color:#7a8798;font-size:11px}
    .adm-overview-grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(270px,.7fr);gap:15px}.adm-activity-list{padding:4px 18px 10px}.adm-activity-row{display:grid;grid-template-columns:36px 1fr auto;align-items:center;gap:11px;padding:12px 0;border-bottom:1px solid #eff2f5}.adm-activity-row:last-child{border-bottom:0}
    .adm-thumb{width:38px;height:38px;object-fit:cover;border-radius:8px;background:#eef2f6}.adm-activity-name{font-size:11px;font-weight:760;color:#27384e}.adm-activity-meta{margin-top:4px;color:#8490a0;font-size:10px}
    .adm-stock-list{padding:3px 18px 12px}.adm-stock-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid #eff2f5}.adm-stock-row:last-child{border:0}.adm-stock-name{font-size:11px;font-weight:730}.adm-stock-value{font-size:11px;font-weight:850;color:#9b651b}.adm-stock-out{color:#b24848}
    .adm-table-wrap{overflow:auto}.adm-table{width:100%;border-collapse:collapse;min-width:760px;text-align:left}.adm-table th{position:sticky;top:0;padding:11px 13px;background:#f8fafc;color:#738196;font-size:10px;font-weight:850;letter-spacing:.07em;text-transform:uppercase;white-space:nowrap;border-bottom:1px solid var(--line)}
    .adm-table td{padding:12px 13px;border-bottom:1px solid #eef1f5;color:#46566b;font-size:11px;vertical-align:middle}.adm-table tbody tr:hover{background:#fbfcfe}.adm-table-product{display:flex;align-items:center;gap:10px;min-width:185px}.adm-table-thumb{width:39px;height:39px;object-fit:cover;border-radius:8px;background:#eef2f6}.adm-name{color:#24364c;font-size:11px;font-weight:780}.adm-category{color:#8a95a4;font-size:10px;margin-top:4px}.adm-price{color:#253d59;font-weight:800;font-variant-numeric:tabular-nums}
    .adm-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 8px;border-radius:99px;background:#edf7f1;color:#28724f;font-size:10px;font-weight:800;white-space:nowrap}.adm-pill:before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor}.adm-pill-low{background:#fff5e7;color:#9b671c}.adm-pill-out{background:#fff0f0;color:#aa4c4c}.adm-pill-muted{background:#f0f2f5;color:#697789}
    .adm-row-actions{display:flex;justify-content:flex-end;gap:5px}.adm-action{height:29px;padding:0 7px;border:1px solid var(--line);border-radius:7px;background:#fff;color:#43556e;font:inherit;font-size:10px;font-weight:750;cursor:pointer}.adm-action:hover{background:#f2f6fa;color:#1c4d7f}.adm-action:disabled{opacity:.5;cursor:wait}.adm-action-danger{color:#ad4b4b}
    .adm-toolbar{display:flex;align-items:center;justify-content:space-between;gap:11px;padding:13px 15px;border-bottom:1px solid #edf0f4;flex-wrap:wrap}.adm-filters{display:flex;align-items:center;gap:8px;flex:1;flex-wrap:wrap}.adm-search{position:relative;min-width:200px;max-width:320px;flex:1}.adm-search-icon{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:#8290a1}
    .adm-input,.adm-select{height:36px;width:100%;border:1px solid #dfe5ec;border-radius:8px;background:white;color:#31435a;padding:0 10px;font:inherit;font-size:11px;outline:none}.adm-search .adm-input{padding-left:34px}.adm-input:focus,.adm-select:focus{border-color:#6485aa;box-shadow:0 0 0 3px #1c57851c}.adm-select{width:auto;min-width:125px}
    .adm-empty,.adm-message{padding:34px 20px;text-align:center;color:#718095;font-size:11px;line-height:1.6}.adm-empty strong,.adm-message strong{display:block;color:#34465d;font-size:13px;margin-bottom:5px}.adm-alert{margin:0 0 16px;padding:11px 13px;border:1px solid #ecd9b5;border-radius:9px;background:#fff9ed;color:#79571f;font-size:11px;line-height:1.55}
    .adm-activity-products{margin:0;padding-left:17px;min-width:250px}.adm-activity-products li+li{margin-top:5px}.adm-activity-products small{display:block;color:#8490a0}
    .adm-inventory-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 17px}.adm-inventory-card{padding:15px 17px;border:1px solid var(--line);border-radius:11px;background:#fff}.adm-inventory-card span{display:block;color:#718096;font-size:10px;font-weight:700}.adm-inventory-card strong{display:block;margin-top:8px;color:#21364f;font-size:20px;font-variant-numeric:tabular-nums}
    .adm-modal-backdrop{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:20px;background:#101b2bc9;backdrop-filter:blur(4px)}.adm-modal{width:min(650px,100%);max-height:min(90vh,820px);overflow:auto;border-radius:15px;background:#fff;box-shadow:0 28px 80px #06101f55}
    .adm-modal-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;padding:18px 21px;background:#fff;border-bottom:1px solid var(--line)}.adm-modal-head h2{margin:0;font-size:16px}.adm-close{display:grid;place-items:center;width:33px;height:33px;border:1px solid var(--line);border-radius:8px;background:white;color:#4f6075;cursor:pointer}
    .adm-form{padding:18px 21px 21px}.adm-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px}.adm-field{display:grid;gap:6px}.adm-wide{grid-column:1/-1}.adm-field label{font-size:10px;font-weight:800;color:#52637a}.adm-form .adm-input{height:40px;font-size:12px}.adm-form textarea.adm-input{height:90px;padding:10px;resize:vertical;line-height:1.5}
    .adm-check{display:flex;align-items:center;gap:8px;color:#52637a;font-size:11px;font-weight:700}.adm-check input{width:15px;height:15px;accent-color:#1c4b79}.adm-preview{display:flex;align-items:center;gap:12px;color:#7d8999;font-size:10px}.adm-preview img{width:66px;height:52px;object-fit:cover;border-radius:8px;background:#eef2f6}
    .adm-note{padding:10px 11px;border-radius:8px;background:#f3f6f9;color:#68788c;font-size:10px;line-height:1.5}.adm-form-actions{display:flex;justify-content:flex-end;gap:8px;padding-top:16px;margin-top:16px;border-top:1px solid #edf0f4}
    .adm-toast{position:fixed;right:22px;bottom:22px;z-index:50;max-width:min(420px,calc(100vw - 32px));padding:13px 16px;border-radius:10px;background:#1e5945;color:#fff;font-size:12px;font-weight:750;box-shadow:0 14px 36px #07162838;animation:adm-in .2s ease-out}@keyframes adm-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
    .adm-overlay{display:none}
    @media(max-width:1050px){.adm-sidebar{flex-basis:218px;width:218px}.adm-content{padding:25px 20px 44px}.adm-topbar{padding:0 20px}.adm-overview-grid{grid-template-columns:1fr}.adm-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:760px){.adm-sidebar{position:fixed;left:0;top:0;width:255px;transform:translateX(-100%);transition:transform .22s ease;box-shadow:10px 0 35px #06101f33}.adm-sidebar-open{transform:translateX(0)}.adm-overlay{position:fixed;inset:0;z-index:8;display:block;border:0;background:#0d18276e}.adm-main{width:100%}.adm-topbar{height:60px;padding:0 14px}.adm-content{padding:22px 14px 38px}.adm-menu{display:grid}.adm-heading-row{align-items:flex-start;flex-direction:column}.adm-heading-row .adm-primary{align-self:flex-start}.adm-search{max-width:none;flex-basis:100%}.adm-select{flex:1}.adm-toolbar{align-items:stretch}.adm-form-grid{grid-template-columns:1fr}.adm-wide{grid-column:auto}}
    @media(max-width:460px){.adm-stats{grid-template-columns:1fr 1fr;gap:8px}.adm-stat{padding:13px}.adm-stat-value{font-size:21px}.adm-top-right .adm-live{display:none}.adm-inventory-grid{grid-template-columns:1fr}.adm-content{padding-inline:11px}.adm-panel-head{padding:14px}}
    @media(prefers-reduced-motion:reduce){.adm-app *,.adm-app *:before,.adm-app *:after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
  `;

  if (loading && adminAccess === null) {
    return <div className="adm-preflight"><style>{`.adm-preflight{min-height:70vh;display:grid;place-items:center;background:#f3f5f8;color:#52637a;font:600 14px Inter,system-ui,sans-serif}.adm-preflight-card{padding:20px 24px;border:1px solid #e1e6ed;border-radius:14px;background:white;box-shadow:0 10px 28px #14253d0b}`}</style><div className="adm-preflight-card">Verifying administrator access…</div></div>;
  }
  if (adminAccess === false) {
    return <div className="adm-denied"><style>{`.adm-denied{min-height:72vh;padding:32px;display:grid;place-items:center;background:#f3f5f8;color:#1b2b40;font-family:Inter,system-ui,sans-serif}.adm-denied-card{width:min(480px,100%);padding:36px 30px;background:#fff;border:1px solid #e1e6ed;border-radius:18px;text-align:center;box-shadow:0 18px 48px #13263b12}.adm-denied-card h1{margin:0 0 9px;font-size:23px}.adm-denied-card p{margin:0 0 21px;color:#66758a;font-size:14px;line-height:1.6}.adm-denied-card a{display:inline-flex;padding:11px 17px;border-radius:9px;background:#173f70;color:white;text-decoration:none;font-size:13px;font-weight:750}`}</style><section className="adm-denied-card"><h1>Administrator access required</h1><p>{accessMessage}</p><Link to="/login" state={{ from: "/admin" }}>Go to sign in</Link></section></div>;
  }
  if (adminAccess !== true) {
    return <div className="adm-denied"><style>{`.adm-denied{min-height:72vh;padding:32px;display:grid;place-items:center;background:#f3f5f8;color:#1b2b40;font-family:Inter,system-ui,sans-serif}.adm-denied-card{width:min(480px,100%);padding:36px 30px;background:#fff;border:1px solid #e1e6ed;border-radius:18px;text-align:center;box-shadow:0 18px 48px #13263b12}.adm-denied-card h1{margin:0 0 9px;font-size:23px}.adm-denied-card p{margin:0 0 21px;color:#66758a;font-size:14px;line-height:1.6}.adm-denied-card button{border:0;border-radius:9px;background:#173f70;color:white;padding:11px 17px;font:inherit;font-size:13px;font-weight:750;cursor:pointer}`}</style><section className="adm-denied-card"><h1>Could not verify administrator access</h1><p>{pageError || "The server did not confirm an administrator session."}</p><button type="button" onClick={() => window.location.reload()}>Retry verification</button></section></div>;
  }

  return (
    <div className="adm-app">
      <style>{styles}</style>
      {sidebarOpen && <button className="adm-overlay" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`adm-sidebar ${sidebarOpen ? "adm-sidebar-open" : ""}`} aria-label="Admin navigation">
        <Link className="adm-brand" to="/"><span className="adm-brand-mark">K</span><span><span className="adm-brand-title">KEC Market</span><span className="adm-brand-sub">Commerce console</span></span></Link>
        <div className="adm-nav-caption">Workspace</div>
        <nav className="adm-nav">{navSections.map((item) => <button key={item.id} type="button" className={`adm-nav-button ${section === item.id ? "adm-nav-active" : ""}`} onClick={() => selectSection(item.id)} aria-current={section === item.id ? "page" : undefined}><Icon name={item.icon} size={17} />{item.label}</button>)}</nav>
        <div className="adm-sidebar-bottom">Product data is managed through your authenticated store API.</div>
      </aside>

      <main className="adm-main">
        <header className="adm-topbar">
          <div className="adm-top-left"><button className="adm-menu-toggle adm-menu" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Icon name="bars" /></button><div className="adm-breadcrumb">Workspace / <strong>{title}</strong></div></div>
          <div className="adm-top-right"><span className="adm-live">Admin session verified</span><span className="adm-avatar" aria-label="Administrator">AD</span></div>
        </header>
        <div className="adm-content">
          {accessMessage && adminAccess && <div className="adm-alert" role="status">{accessMessage}</div>}
          {pageError && <div className="adm-alert" role="alert">{pageError} <button type="button" className="adm-quiet" onClick={refresh}>Retry</button></div>}

          {section === "overview" && <>
            <div className="adm-heading-row"><div><div className="adm-kicker">Store operations</div><h1 className="adm-title">Overview</h1><p className="adm-desc">A live view of product availability and inventory currently exposed by the product API.</p></div><button className="adm-primary" type="button" onClick={startCreate}><Icon name="plus" size={16} /> Add product</button></div>
            <section className="adm-stats" aria-label="Product inventory summary">
              <article className="adm-stat"><div className="adm-stat-top">Catalog products<span className="adm-stat-icon"><Icon name="box" size={16} /></span></div><div className="adm-stat-value">{loading ? "—" : stats.visibleCount}</div><div className="adm-stat-note">Returned by protected GET /product/admin</div></article>
              <article className="adm-stat"><div className="adm-stat-top">Total units in stock<span className="adm-stat-icon"><Icon name="grid" size={16} /></span></div><div className="adm-stat-value">{loading ? "—" : stats.totalStock.toLocaleString("en-IN")}</div><div className="adm-stat-note">Sum of listed product stock</div></article>
              <article className="adm-stat"><div className="adm-stat-top">Low stock<span className="adm-stat-icon"><Icon name="box" size={16} /></span></div><div className="adm-stat-value">{loading ? "—" : stats.lowStock}</div><div className="adm-stat-note">At or below configured threshold</div></article>
              <article className="adm-stat"><div className="adm-stat-top">Out of stock<span className="adm-stat-icon"><Icon name="box" size={16} /></span></div><div className="adm-stat-value">{loading ? "—" : stats.outOfStock}</div><div className="adm-stat-note">Listed products with zero stock</div></article>
            </section>
            <div className="adm-alert">Hidden products remain manageable here; they are excluded from the public collection until made available.</div>
            <div className="adm-overview-grid">
              <section className="adm-panel"><div className="adm-panel-head"><div><h2 className="adm-panel-title">Recently updated products</h2><p className="adm-panel-subtitle">Based on product timestamps returned by the API.</p></div><button className="adm-quiet" type="button" onClick={() => setSection("products")}>View products <Icon name="arrow" size={13} /></button></div>
                {loading ? <div className="adm-message">Loading product activity…</div> : products.length === 0 ? <div className="adm-empty"><strong>No product activity yet</strong><span>Products appear when returned by the API.</span></div> : <div className="adm-activity-list">{products.slice().sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)).slice(0, 5).map((product) => <div className="adm-activity-row" key={product._id}><img className="adm-thumb" src={imageUrl(product.image)} alt="" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.style.visibility = "hidden"; }} /><div><div className="adm-activity-name">{product.name}</div><div className="adm-activity-meta">{product.category || "General"} · {product.updatedAt ? new Date(product.updatedAt).toLocaleDateString() : "Date unavailable"}</div></div><span className="adm-price">{INR.format(Number(product.price) || 0)}</span></div>)}</div>}
              </section>
              <section className="adm-panel"><div className="adm-panel-head"><div><h2 className="adm-panel-title">Inventory watch</h2><p className="adm-panel-subtitle">At or below reorder threshold.</p></div></div>
                {loading ? <div className="adm-message">Checking stock levels…</div> : products.filter((item) => Number(item.stock || 0) <= Number(item.lowStockThreshold ?? 5)).length === 0 ? <div className="adm-empty"><strong>Inventory is in good shape</strong><span>No listed items are at or below threshold.</span></div> : <div className="adm-stock-list">{products.filter((item) => Number(item.stock || 0) <= Number(item.lowStockThreshold ?? 5)).slice(0, 6).map((product) => <div className="adm-stock-row" key={product._id}><span className="adm-stock-name">{product.name}</span><span className={`adm-stock-value ${Number(product.stock) === 0 ? "adm-stock-out" : ""}`}>{Number(product.stock) === 0 ? "Out of stock" : `${product.stock} left`}</span></div>)}</div>}
              </section>
            </div>
          </>}

          {(section === "products" || section === "inventory") && <>
            <div className="adm-heading-row"><div><div className="adm-kicker">Catalog & inventory</div><h1 className="adm-title">{section === "inventory" ? "Inventory" : "Products"}</h1><p className="adm-desc">Create, update and maintain products using the protected product endpoints.</p></div>{section === "products" && <button className="adm-primary" type="button" onClick={startCreate}><Icon name="plus" size={16} /> New product</button>}</div>
            <div className="adm-alert">Products are managed through protected <code>GET /product/admin</code>. Hidden products can be edited or made available here.</div>
            {section === "inventory" && <div className="adm-inventory-grid"><div className="adm-inventory-card"><span>Units on hand</span><strong>{stats.totalStock.toLocaleString("en-IN")}</strong></div><div className="adm-inventory-card"><span>Low-stock products</span><strong>{stats.lowStock}</strong></div><div className="adm-inventory-card"><span>Out of stock</span><strong>{stats.outOfStock}</strong></div></div>}
            <section className="adm-panel">
              <div className="adm-toolbar"><div className="adm-filters"><label className="adm-search"><span className="adm-search-icon"><Icon name="search" size={16} /></span><input className="adm-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, description or category" aria-label="Search products" /></label><select className="adm-select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category"><option value="all">All categories</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select><select className="adm-select" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)} aria-label="Filter by stock status"><option value="all">Any stock</option><option value="available">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></div><button className="adm-quiet" type="button" onClick={refresh} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</button></div>
              {loading ? <div className="adm-message">Loading products…</div> : filtered.length === 0 ? <div className="adm-empty"><strong>No products found</strong><span>Adjust your search or filters, or add a product.</span></div> : <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Availability</th><th>Updated</th><th><span className="visually-hidden">Actions</span></th></tr></thead><tbody>
                {filtered.map((product) => {
                  const stock = Number(product.stock || 0);
                  const threshold = Number(product.lowStockThreshold ?? 5);
                  const stockClass = stock === 0 ? "adm-pill-out" : stock <= threshold ? "adm-pill-low" : "";
                  return <tr key={product._id}><td><div className="adm-table-product"><img className="adm-table-thumb" src={imageUrl(product.image)} alt="" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.style.visibility = "hidden"; }} /><div><div className="adm-name">{product.name}</div><div className="adm-category">{product.category || "General"}</div></div></div></td><td><span className="adm-price">{INR.format(Number(product.price) || 0)}</span></td><td><span className={`adm-pill ${stockClass}`}>{stock === 0 ? "Out of stock" : `${stock} units`}</span></td><td><span className={`adm-pill ${product.isAvailable === false ? "adm-pill-muted" : ""}`}>{product.isAvailable === false ? "Hidden" : "Listed"}</span></td><td>{product.updatedAt ? new Date(product.updatedAt).toLocaleDateString() : "—"}</td><td><div className="adm-row-actions"><button className="adm-action" type="button" onClick={() => startEdit(product)} aria-label={`Edit ${product.name}`}>Edit</button><button className="adm-action" type="button" onClick={() => changeStock(product)} disabled={busy[product._id]} aria-label={`Change stock for ${product.name}`}>Stock</button><button className="adm-action" type="button" onClick={() => updateProduct(product, { isAvailable: product.isAvailable === false }, product.isAvailable === false ? "Product made available." : "Product marked unavailable.")} disabled={busy[product._id]} aria-label={`${product.isAvailable === false ? "Show" : "Hide"} ${product.name}`}>{product.isAvailable === false ? "Show" : "Hide"}</button><button className="adm-action adm-action-danger" type="button" onClick={() => removeProduct(product)} disabled={busy[product._id]} aria-label={`Delete ${product.name}`}>Delete</button></div></td></tr>;
                })}
              </tbody></table></div>}
            </section>
          </>}

          {section === "customers" && (
            <>
              <div className="adm-heading-row">
                <div>
                  <div className="adm-kicker">Store relationships</div>
                  <h1 className="adm-title">Customer activity</h1>
                  <p className="adm-desc">Customer accounts registered in the store.</p>
                </div>
              </div>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h2 className="adm-panel-title">Customers</h2>
                    <p className="adm-panel-subtitle">Administrators are excluded. Account status is shown only when tracked.</p>
                  </div>
                  <button className="adm-quiet" type="button" onClick={refreshActivity} disabled={activityLoading}>
                    {activityLoading ? "Refreshing…" : "Refresh"}
                  </button>
                </div>
                {activityLoading ? (
                  <div className="adm-message" role="status">Loading customer accounts…</div>
                ) : activityError ? (
                  <div className="adm-empty" role="alert">
                    <strong>Could not load customer accounts</strong>
                    <span>{activityError}</span>
                    <button className="adm-quiet" type="button" onClick={refreshActivity}>Try again</button>
                  </div>
                ) : activityData.customers.length === 0 ? (
                  <div className="adm-empty"><strong>No customer accounts found</strong><span>Registered non-admin accounts will appear here.</span></div>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead><tr><th>Customer ID</th><th>Name</th><th>Email</th><th>Registered</th><th>Account status</th></tr></thead>
                      <tbody>
                        {activityData.customers.map((customer) => (
                          <tr key={customer._id}>
                            <td>{customer._id}</td>
                            <td>{customer.name}</td>
                            <td>{customer.email}</td>
                            <td>{formatTimestamp(customer.createdAt)}</td>
                            <td><span className="adm-pill adm-pill-muted">{customer.accountStatus || "Not tracked"}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          {section === "carts" && (
            <>
              <div className="adm-heading-row">
                <div>
                  <div className="adm-kicker">Customer intent</div>
                  <h1 className="adm-title">Cart activity</h1>
                  <p className="adm-desc">Current carts linked to customer accounts, including empty carts.</p>
                </div>
              </div>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h2 className="adm-panel-title">Customer carts</h2>
                    <p className="adm-panel-subtitle">Prices are read from the current product records; deleted product references are identified.</p>
                  </div>
                  <button className="adm-quiet" type="button" onClick={refreshActivity} disabled={activityLoading}>
                    {activityLoading ? "Refreshing…" : "Refresh"}
                  </button>
                </div>
                {activityLoading ? (
                  <div className="adm-message" role="status">Loading customer carts…</div>
                ) : activityError ? (
                  <div className="adm-empty" role="alert">
                    <strong>Could not load cart activity</strong>
                    <span>{activityError}</span>
                    <button className="adm-quiet" type="button" onClick={refreshActivity}>Try again</button>
                  </div>
                ) : activityData.carts.length === 0 ? (
                  <div className="adm-empty"><strong>No customer carts found</strong><span>Existing customer cart records will appear here.</span></div>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead><tr><th>Customer</th><th>Cart ID</th><th>Products and quantities</th><th>Cart total</th><th>Last updated</th></tr></thead>
                      <tbody>
                        {activityData.carts.map((cart) => (
                          <tr key={cart._id}>
                            <td>
                              <div className="adm-name">{cart.customer?.name || "Customer account unavailable"}</div>
                              <div className="adm-category">{cart.customer?.email || `Customer ID: ${cart.customerId}`}</div>
                            </td>
                            <td>{cart._id}</td>
                            <td>
                              {cart.products.length === 0 ? (
                                <span>Empty cart</span>
                              ) : (
                                <>
                                  <ul className="adm-activity-products">
                                    {cart.products.map((product, index) => (
                                      <li key={`${product.productId || "missing"}-${index}`}>
                                        {product.name || `Deleted product (${product.productId})`} × {product.quantity}
                                        <small>
                                          {Number.isFinite(product.unitPrice) ? `${INR.format(product.unitPrice)} each` : "Price unavailable"}
                                          {Number.isFinite(product.lineTotal) ? ` · ${INR.format(product.lineTotal)}` : ""}
                                        </small>
                                      </li>
                                    ))}
                                  </ul>
                                  {cart.unavailableProductCount > 0 && <small>{cart.unavailableProductCount} unavailable product reference(s) excluded from total.</small>}
                                </>
                              )}
                            </td>
                            <td><span className="adm-price">{INR.format(Number(cart.totalPrice) || 0)}</span></td>
                            <td>{formatTimestamp(cart.updatedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          {section === "logins" && (
            <>
              <div className="adm-heading-row">
                <div>
                  <div className="adm-kicker">Security events</div>
                  <h1 className="adm-title">Login history</h1>
                  <p className="adm-desc">Successful logins recorded from this release onward; no historical events are fabricated.</p>
                </div>
              </div>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h2 className="adm-panel-title">Recent successful logins</h2>
                    <p className="adm-panel-subtitle">Showing up to the latest 100 recorded events.</p>
                  </div>
                  <button className="adm-quiet" type="button" onClick={refreshActivity} disabled={activityLoading}>
                    {activityLoading ? "Refreshing…" : "Refresh"}
                  </button>
                </div>
                {activityLoading ? (
                  <div className="adm-message" role="status">Loading login history…</div>
                ) : activityError ? (
                  <div className="adm-empty" role="alert">
                    <strong>Could not load login history</strong>
                    <span>{activityError}</span>
                    <button className="adm-quiet" type="button" onClick={refreshActivity}>Try again</button>
                  </div>
                ) : activityData.loginHistory.length === 0 ? (
                  <div className="adm-empty"><strong>No login events recorded yet</strong><span>New successful logins will appear here.</span></div>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead><tr><th>User ID</th><th>Name</th><th>Email</th><th>Login time</th><th>Status</th></tr></thead>
                      <tbody>
                        {activityData.loginHistory.map((login) => (
                          <tr key={login._id}>
                            <td>{login.userId}</td>
                            <td>{login.userName}</td>
                            <td>{login.userEmail}</td>
                            <td>{formatTimestamp(login.createdAt)}</td>
                            <td><span className="adm-pill">{login.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      {dialogOpen && <div className="adm-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !imageReading) setDialogOpen(false); }}><section className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="adm-dialog-title"><div className="adm-modal-head"><h2 id="adm-dialog-title">{editing ? "Edit product" : "Create product"}</h2><button className="adm-close" type="button" onClick={() => setDialogOpen(false)} disabled={saving || imageReading} aria-label="Close product form"><Icon name="close" size={17} /></button></div>
        <form className="adm-form" onSubmit={saveProduct}><div className="adm-form-grid">
          <div className="adm-field adm-wide"><label htmlFor="adm-name">Product name</label><input id="adm-name" className="adm-input" required maxLength={120} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></div>
          <div className="adm-field adm-wide"><label htmlFor="adm-description">Description</label><textarea id="adm-description" className="adm-input" required maxLength={2000} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} /></div>
          <div className="adm-field"><label htmlFor="adm-price">Price (INR)</label><input id="adm-price" className="adm-input" required type="number" min="0" step="0.01" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} /></div>
          <div className="adm-field"><label htmlFor="adm-stock">Stock quantity</label><input id="adm-stock" className="adm-input" required type="number" min="0" step="1" value={draft.stock} onChange={(event) => setDraft((current) => ({ ...current, stock: event.target.value }))} /></div>
          <div className="adm-field"><label htmlFor="adm-category">Category</label><input id="adm-category" className="adm-input" list="adm-categories" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} /><datalist id="adm-categories">{categories.map((item) => <option value={item} key={item} />)}</datalist></div>
          <div className="adm-field"><label htmlFor="adm-threshold">Low-stock threshold</label><input id="adm-threshold" className="adm-input" type="number" min="0" step="1" value={draft.lowStockThreshold} onChange={(event) => setDraft((current) => ({ ...current, lowStockThreshold: event.target.value }))} /></div>
          <div className="adm-field adm-wide"><label htmlFor="adm-image">Product image URL or /uploads path</label><input id="adm-image" className="adm-input" type="text" inputMode="url" placeholder="https://… or /uploads/image.jpg" value={draft.image.startsWith("data:") ? "" : draft.image} onChange={(event) => setDraft((current) => ({ ...current, image: event.target.value }))} /><label htmlFor="adm-image-file">Or select an image (JPEG, PNG or WebP; up to 600 KB)</label><input id="adm-image-file" className="adm-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImageFile} disabled={saving || imageReading} />{imageReading && <span role="status">Reading image…</span>}<div className="adm-preview">{draft.image ? <><img src={imageUrl(draft.image)} alt="Product image preview" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.style.visibility = "hidden"; }} /><button className="adm-action" type="button" onClick={() => setDraft((current) => ({ ...current, image: "" }))} disabled={saving || imageReading}>Remove image</button></> : <span>No image selected</span>}</div></div>
          <div className="adm-field"><label htmlFor="adm-rating">Rating (0–5)</label><input id="adm-rating" className="adm-input" type="number" min="0" max="5" step="0.1" value={draft.ratingAverage} onChange={(event) => setDraft((current) => ({ ...current, ratingAverage: event.target.value }))} /></div>
          <div className="adm-field"><label htmlFor="adm-rating-count">Rating count</label><input id="adm-rating-count" className="adm-input" type="number" min="0" step="1" value={draft.ratingCount} onChange={(event) => setDraft((current) => ({ ...current, ratingCount: event.target.value }))} /></div>
          <div className="adm-field adm-wide"><label className="adm-check"><input type="checkbox" checked={draft.isAvailable} onChange={(event) => setDraft((current) => ({ ...current, isAvailable: event.target.checked }))} /> Product is available to customers</label></div>
          <div className="adm-wide adm-note">Selected images are sent as data URLs in the existing product JSON field; file size is limited to fit the backend's 1 MB request limit.</div>
        </div><div className="adm-form-actions"><button className="adm-quiet" type="button" onClick={() => setDialogOpen(false)} disabled={saving || imageReading}>Cancel</button><button className="adm-primary" type="submit" disabled={saving || imageReading}>{imageReading ? "Reading image…" : saving ? "Saving…" : editing ? "Save changes" : "Create product"}</button></div></form>
      </section></div>}
      {toast && <div className="adm-toast" role="status">{toast}</div>}
    </div>
  );
}