const express = require("express");
const router = express.Router();
const { authMiddleware, adminMiddleware } = require("../middleware/authMiddleware");
const adminController = require("../controller/adminController");

router.use(authMiddleware, adminMiddleware);
router.get("/stats", adminController.getStats);
router.get("/sales", adminController.getSales);
router.get("/best-sellers", adminController.getBestSellers);
router.get("/products", adminController.getProducts);
router.get("/products/low-stock", adminController.getLowStock);
router.get("/customers", adminController.getCustomers);
router.get("/carts", adminController.getCarts);
router.get("/login-history", adminController.getLoginHistory);
router.get("/carts/by-product", adminController.getCartsByProduct);
router.get("/orders", adminController.getOrders);
router.patch("/orders/:id/status", adminController.updateOrderStatus);

module.exports = router;
