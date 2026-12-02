const express = require("express");
const rateLimit = require("express-rate-limit");
const { body } = require("express-validator");
const router = express.Router();
const { registerUser, Login } = require("../controller/usercontroller");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { mse: "Too many authentication attempts" },
});

router.post(
  "/register",
  authLimiter,
  [
    body("name").trim().isLength({ min: 2 }).withMessage("Name must have at least 2 characters"),
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  ],
  registerUser,
);
router.post(
  "/login",
  authLimiter,
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 1 }),
  ],
  Login,
);

module.exports = router;