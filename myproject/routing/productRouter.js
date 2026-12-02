var express = require("express");
var router = express.Router();
var {
  postProduct,
  getProduct,
  getAllProducts,
  getProductById,
  getProductByIdAndUpdate,
  getProductByIdAndDelete,
} = require("../controller/productController");
var { authMiddleware, adminMiddleware } = require("../middleware/authMiddleware");

router.post("/", authMiddleware,adminMiddleware, postProduct);
router.get("/admin", authMiddleware, adminMiddleware, getAllProducts);
router.get("/", getProduct);
router.get("/:id", getProductById);
router.put("/:id", authMiddleware,adminMiddleware, getProductByIdAndUpdate);
router.delete("/:id", authMiddleware,adminMiddleware, getProductByIdAndDelete);
module.exports = router;