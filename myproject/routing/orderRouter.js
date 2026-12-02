const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/authMiddleware");
const orderController = require("../controller/orderController");

router.post("/", authMiddleware, orderController.createOrder);
router.get("/mine", authMiddleware, orderController.getMyOrders);

module.exports = router;
