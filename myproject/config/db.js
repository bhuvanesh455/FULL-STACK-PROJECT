const mongoose = require("mongoose");

const connectDB = async () => {
  await mongoose.connect(
    process.env.MONGO_URI || "mongodb://localhost:27017/KEC_demo_project",
  );
  console.log("MongoDB connected successfully");
};

module.exports = connectDB;