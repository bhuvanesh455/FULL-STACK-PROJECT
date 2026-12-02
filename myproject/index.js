const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");

dotenv.config();

const database = require("./config/db");
const userRouter = require("./routing/userRouting");
const productRouter = require("./routing/productRouter");
const cartRouter = require("./routing/cartRouter");
const orderRouter = require("./routing/orderRouter");
const adminRouter = require("./routing/adminRouter");

const app = express();
const port = process.env.PORT || 5000;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: clientOrigin }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/auth", userRouter);
app.use("/product", productRouter);
app.use("/cart", cartRouter);
app.use("/order", orderRouter);
app.use("/admin", adminRouter);

app.use((req, res) => {
  res.status(404).json({ mse: "Route not found" });
});

app.use((error, req, res, next) => {
  console.error(error);
  const status = error.status || 500;
  res.status(status).json({
    mse: status === 500 ? "Something went wrong" : error.message,
  });
});

database()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server is running successfully on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Server failed to start because the database connection failed:", error.message);
    process.exitCode = 1;
  });