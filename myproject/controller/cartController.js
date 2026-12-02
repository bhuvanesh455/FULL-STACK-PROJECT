const mongoose = require("mongoose");
const Cart = require("../model/cartSchema");
const Product = require("../model/productSchema");

async function loadCart(userId) {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, products: [], totalPrice: 0 });
  }

  await cart.populate("products.productId");
  cart.totalPrice = cart.products.reduce((total, item) => {
    const product = item.productId;
    return product ? total + product.price * item.quantity : total;
  }, 0);
  await cart.save();
  await cart.populate("products.productId");
  return cart;
}

function sendCart(res, cart, status = 200, message = "Cart updated") {
  return res.status(status).json({ mse: message, cart });
}

function handleError(res, error) {
  console.error(error);
  return res.status(500).json({ mse: "Something went wrong" });
}

exports.getCart = async (req, res) => {
  try {
    return sendCart(res, await loadCart(req.user._id), 200, "Cart fetched");
  } catch (error) {
    return handleError(res, error);
  }
};

exports.addToCart = async (req, res) => {
  try {
    const { productId } = req.body;
    const quantity = req.body.quantity === undefined ? 1 : Number(req.body.quantity);
    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ mse: "A valid productId and positive quantity are required" });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ mse: "Product not found" });
    if (product.isAvailable === false || product.stock < 1) {
      return res.status(409).json({ mse: "Product is sold out or unavailable" });
    }

    const cart = await Cart.findOne({ userId: req.user._id }) ||
      await Cart.create({ userId: req.user._id, products: [] });
    const existing = cart.products.find((item) => item.productId.toString() === productId);
    const wantedQuantity = (existing ? existing.quantity : 0) + quantity;
    const capped = wantedQuantity > product.stock;
    if (existing) {
      existing.quantity = Math.min(wantedQuantity, product.stock);
    } else {
      cart.products.push({ productId, quantity: Math.min(quantity, product.stock) });
    }
    await cart.save();

    return sendCart(
      res,
      await loadCart(req.user._id),
      200,
      capped ? `Quantity capped at available stock (${product.stock})` : "Added to cart",
    );
  } catch (error) {
    return handleError(res, error);
  }
};

exports.increaseQty = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ mse: "Invalid productId" });
    }
    const [cart, product] = await Promise.all([
      Cart.findOne({ userId: req.user._id }),
      Product.findById(productId),
    ]);
    if (!cart) return res.status(404).json({ mse: "Cart not found" });
    const item = cart.products.find((entry) => entry.productId.toString() === productId);
    if (!item) return res.status(404).json({ mse: "Item not in cart" });
    if (!product || product.isAvailable === false || product.stock < 1) {
      return res.status(409).json({ mse: "Product is sold out or unavailable" });
    }
    if (item.quantity >= product.stock) {
      return sendCart(res, await loadCart(req.user._id), 200, `Quantity capped at available stock (${product.stock})`);
    }

    item.quantity += 1;
    await cart.save();
    return sendCart(res, await loadCart(req.user._id));
  } catch (error) {
    return handleError(res, error);
  }
};

exports.decreaseQty = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ mse: "Invalid productId" });
    }
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) return res.status(404).json({ mse: "Cart not found" });
    const itemIndex = cart.products.findIndex((entry) => entry.productId.toString() === productId);
    if (itemIndex === -1) return res.status(404).json({ mse: "Item not in cart" });

    if (cart.products[itemIndex].quantity <= 1) {
      cart.products.splice(itemIndex, 1);
    } else {
      cart.products[itemIndex].quantity -= 1;
    }
    await cart.save();
    return sendCart(res, await loadCart(req.user._id));
  } catch (error) {
    return handleError(res, error);
  }
};

exports.removeFromCart = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ mse: "Invalid productId" });
    }
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) return res.status(404).json({ mse: "Cart not found" });
    cart.products = cart.products.filter((item) => item.productId.toString() !== productId);
    await cart.save();
    return sendCart(res, await loadCart(req.user._id));
  } catch (error) {
    return handleError(res, error);
  }
};

exports.clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) return sendCart(res, await loadCart(req.user._id), 200, "Cart cleared");
    cart.products = [];
    cart.totalPrice = 0;
    await cart.save();
    return sendCart(res, await loadCart(req.user._id), 200, "Cart cleared");
  } catch (error) {
    return handleError(res, error);
  }
};

exports.loadCart = loadCart;
