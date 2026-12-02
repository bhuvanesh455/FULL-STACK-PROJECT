const productModel = require("../model/productSchema");

exports.postProduct = async (req, res) => {
  try {
    const product = await productModel.create(req.body);
    return res.status(201).json({
      mse: "Data added...",
      product: product,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};

exports.getProduct = async (req, res) => {
  try {
    const product = await productModel.find({ isAvailable: { $ne: false } }).sort({ createdAt: -1 });
    return res.status(200).json({
      mse: "Data fetched...",
      product: product,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};

exports.getAllProducts = async (req, res) => {
  try {
    const product = await productModel.find({}).sort({ createdAt: -1 });
    return res.status(200).json({
      mse: "Data fetched...",
      product: product,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const product = await productModel.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        mse: "Product not found...",
      });
    }
    return res.status(200).json({
      mse: "Data fetched...",
      product: product,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};
exports.getProductByIdAndUpdate = async (req, res) => {
  try {
    const product = await productModel.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      return res.status(404).json({
        mse: "Product not found...",
      });
    }
    return res.status(200).json({
      mse: "Data updated successfully...",
      product: product,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};
exports.getProductByIdAndDelete = async (req, res) => {
  try {
    const product = await productModel.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({
        mse: "Product not found...",
      });
    }
    return res.status(200).json({
      mse: "Data deleted successfully...",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ mse: "Something went wrong" });
  }
};