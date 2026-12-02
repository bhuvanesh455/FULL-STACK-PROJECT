const userModel = require("../model/userSchema");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { validationResult } = require("express-validator");
const LoginHistory = require("../model/loginHistorySchema");
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};
exports.registerUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ mse: "Validation failed", errors: errors.array() });
    }
    const { name, email, password } = req.body;
    const existed = await userModel.findOne({ email });
    if (existed) {
      return res.status(400).json({ mse: "User already existed..." });
    }

    const hashedpassword = await bcrypt.hash(password, 10);
    var userData = await userModel.create({
      name: name,
      email: email,
      password: hashedpassword,
      isAdmin: false,
    });
    res.status(201).json({ mse: "User Added Successfully", user: userData.toJSON() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ mse: "Something went wrong" });
  }
};
exports.Login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ mse: "Validation failed", errors: errors.array() });
    }
    const { email, password } = req.body;
    const user = await userModel.findOne({ email });
    if (!user) {
      return res.status(401).json({ mse: "Invalid email or password" });
    }
    if (user && (await bcrypt.compare(password, user.password))) {
      try {
        await LoginHistory.create({
          userId: user._id,
          userName: user.name,
          userEmail: user.email,
          status: "success",
        });
      } catch (historyError) {
        console.error("Unable to record successful login:", historyError);
      }
      return res
        .status(200)
        .json({
          mse: "Login successfully",
          user: user.toJSON(),
          token: generateToken(user._id),
        });
    }
    return res.status(401).json({ mse: "Invalid email or password" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ mse: "Something went wrong" });
  }
};