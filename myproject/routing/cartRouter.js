var express = require("express");
var router = express.Router();
var {
  getCart,
  addToCart,
  increaseQty,
  decreaseQty,
  removeFromCart,
  clearCart,
} = require("../controller/cartController");
var { authMiddleware } = require("../middleware/authMiddleware");

router.post("/", authMiddleware, getCart);
router.get("/", authMiddleware, getCart);
router.post("/add", authMiddleware, addToCart);
router.put("/increase/:productId", authMiddleware, increaseQty);
router.put("/decrease/:productId", authMiddleware, decreaseQty);
router.delete("/remove/:productId", authMiddleware, removeFromCart);
router.delete("/clear", authMiddleware, clearCart);

module.exports = router;