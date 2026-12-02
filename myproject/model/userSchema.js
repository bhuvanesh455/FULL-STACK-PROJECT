const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    password: { type: String, required: true, minlength: 8 },
    isAdmin: { type: Boolean, default: false },
  },
  { timestamps: true },
);

userSchema.set("toJSON", {
  transform: (document, returned) => {
    delete returned.password;
    delete returned.__v;
    return returned;
  },
});

module.exports = mongoose.model("User", userSchema);