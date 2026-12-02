const productModel = require("../model/productSchema");
const userModel = require("../model/userSchema");
const Cart = require("../model/cartSchema");
const LoginHistory = require("../model/loginHistorySchema");

exports.getStats = async (req, res) => {
  try {
    const products = await productModel.find({}).select("stock isAvailable lowStockThreshold").lean();
    const availableProducts = products.filter((product) => product.isAvailable !== false);
    return res.status(200).json({
      mse: "Admin stats fetched...",
      stats: {
        productCount: products.length,
        visibleProductCount: availableProducts.length,
        totalStock: products.reduce((total, product) => total + Number(product.stock || 0), 0),
        lowStockCount: products.filter((product) => {
          const stock = Number(product.stock || 0);
          return stock > 0 && stock <= Number(product.lowStockThreshold ?? 5);
        }).length,
        outOfStockCount: products.filter((product) => Number(product.stock || 0) <= 0).length,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};
exports.getSales = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.getBestSellers = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.getProducts = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.getLowStock = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.getCustomers = async (req, res) => {
  try {
    const customers = await userModel.find({ isAdmin: { $ne: true } })
      .select("_id name email createdAt")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({
      mse: "Customers fetched",
      customers: customers.map((customer) => ({
        _id: String(customer._id),
        name: customer.name,
        email: customer.email,
        createdAt: customer.createdAt || null,
        accountStatus: "Not tracked",
      })),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mse: "Unable to fetch customers" });
  }
};

exports.getCarts = async (req, res) => {
  try {
    const carts = await Cart.find({})
      .select("_id userId products totalPrice createdAt updatedAt")
      .sort({ updatedAt: -1 });
    const referencesByCartId = new Map(carts.map((cart) => [
      String(cart._id),
      {
        customerId: String(cart.userId),
        productIds: cart.products.map((line) => String(line.productId)),
      },
    ]));
    await Cart.populate(carts, [
      { path: "userId", select: "_id name email isAdmin" },
      { path: "products.productId", select: "_id name price" },
    ]);

    const customerCarts = carts
      .filter((cart) => !cart.userId || cart.userId.isAdmin !== true)
      .map((cart) => {
        const references = referencesByCartId.get(String(cart._id));
        let totalPrice = 0;
        let unavailableProductCount = 0;
        const products = cart.products.map((line, index) => {
          const product = line.productId;
          if (!product) {
            unavailableProductCount += 1;
            return {
              productId: references.productIds[index],
              name: null,
              quantity: line.quantity,
              unitPrice: null,
              lineTotal: null,
            };
          }

          const unitPrice = Number(product.price);
          const lineTotal = Number.isFinite(unitPrice) ? unitPrice * line.quantity : null;
          if (lineTotal === null) {
            unavailableProductCount += 1;
          } else {
            totalPrice += lineTotal;
          }
          return {
            productId: String(product._id),
            name: product.name,
            quantity: line.quantity,
            unitPrice: Number.isFinite(unitPrice) ? unitPrice : null,
            lineTotal,
          };
        });

        return {
          _id: String(cart._id),
          customerId: references.customerId,
          customer: cart.userId
            ? {
                _id: String(cart.userId._id),
                name: cart.userId.name,
                email: cart.userId.email,
              }
            : null,
          products,
          totalPrice,
          unavailableProductCount,
          createdAt: cart.createdAt || null,
          updatedAt: cart.updatedAt || null,
        };
      });

    return res.status(200).json({ mse: "Cart activity fetched", carts: customerCarts });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mse: "Unable to fetch cart activity" });
  }
};

exports.getCartsByProduct = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.getLoginHistory = async (req, res) => {
  try {
    const loginHistory = await LoginHistory.find({})
      .select("_id userId userName userEmail status createdAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ mse: "Login history fetched", loginHistory });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mse: "Unable to fetch login history" });
  }
};

exports.getOrders = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
exports.updateOrderStatus = async (req, res) => res.status(501).json({ mse: "Admin implementation pending" });
