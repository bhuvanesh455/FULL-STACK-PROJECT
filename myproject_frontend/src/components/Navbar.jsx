import { Link } from "react-router-dom";

const Navbar = () => {
  return (
    <div>
      <nav className="navbar navbar-expand-lg bg-body-tertiary">
        <div className="container-fluid">
          <Link className="navbar-brand" to="/">A to Z</Link>
          <div className="navbar-nav ms-auto">
            <Link className="nav-link" to="/products">Products</Link>
            <Link className="nav-link" to="/admin">Admin</Link>
            <Link className="nav-link" to="/cart">Cart</Link>
            <Link className="nav-link" to="/orders">Orders</Link>
            <Link className="btn btn-outline-success my-1" to="/login">Login</Link>
            <Link className="btn btn-outline-danger my-1" to="/register">Register</Link>
          </div>
        </div>
      </nav>
    </div>
  );
}
export default Navbar;