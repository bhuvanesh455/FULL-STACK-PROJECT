const mongoose = require("mongoose");
const Cart = require("../model/cartSchema");
const Order = require("../model/orderSchema");
const Product = require("../model/productSchema");

async function restoreStock(decremented) {
  for (const item of decremented.reverse()) {
    await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity } });
  }
}

function validAddress(address) {
  return address && ["fullName", "phone", "line1", "city", "postalCode"]
    .every((field) => typeof address[field] === "string" && address[field].trim());
}

exports.createOrder = async (req, res) => {
  const decremented = [];
  let createdOrder;
  try {
    const shippingAddress = req.body.shippingAddress;
    if (!validAddress(shippingAddress)) {
      return res.status(400).json({ mse: "Complete shippingAddress is required" });
    }

    const cart = await Cart.findOne({ userId: req.user._id }).populate("products.productId");
    if (!cart || cart.products.length === 0) {
      return res.status(400).json({ mse: "Your cart is empty" });
    }

    const items = [];
    const unavailable = [];
    for (const line of cart.products) {
      const product = line.productId;
      if (!product || product.isAvailable === false || !mongoose.isValidObjectId(product._id)) {
        unavailable.push({ productId: product ? product._id : line.productId, name: product ? product.name : "Unavailable product" });
        continue;
      }

      const updatedProduct = await Product.findOneAndUpdate(
        { _id: product._id, stock: { $gte: line.quantity }, isAvailable: { $ne: false } },
        { $inc: { stock: -line.quantity } },
        { new: true },
      );
      if (!updatedProduct) {
        unavailable.push({ productId: product._id, name: product.name });
        continue;
      }

      decremented.push({ productId: product._id, quantity: line.quantity });
      items.push({
        productId: product._id,
        name: product.name,
        image: product.image || "",
        price: product.price,
        quantity: line.quantity,
      });
    }

    if (unavailable.length) {
      await restoreStock(decremented);
      return res.status(409).json({
        mse: "Some items are unavailable in the requested quantities",
        unavailable,
      });
    }

    const totalAmount = items.reduce((total, item) => total + item.price * item.quantity, 0);
    createdOrder = await Order.create({
      userId: req.user._id,
      items,
      totalAmount,
      shippingAddress: Object.fromEntries(
        Object.entries(shippingAddress).map(([key, value]) => [key, value.trim()]),
      ),
      paymentMethod: "COD",
    });

    cart.products = [];
    cart.totalPrice = 0;
    await cart.save();
    return res.status(201).json({
      mse: "Order placed successfully",
      order: createdOrder,
    });
  } catch (error) {
    console.error(error);
    try {
      if (createdOrder) await Order.deleteOne({ _id: createdOrder._id });
      await restoreStock(decremented);
    } catch (rollbackError) {
      console.error("Order rollback failed:", rollbackError);
    }
    return res.status(500).json({ mse: "Unable to place order" });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ mse: "Orders fetched", orders });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mse: "Unable to fetch orders" });
  }
};
