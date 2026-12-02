const mongoose = require("mongoose");

const loginHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userName: { type: String, required: true, trim: true },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    status: { type: String, enum: ["success"], required: true },
  },
  { timestamps: true },
);

loginHistorySchema.index({ createdAt: -1 });

module.exports = mongoose.model("LoginHistory", loginHistorySchema);
