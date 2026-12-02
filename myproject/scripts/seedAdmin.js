require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../model/userSchema");

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Store Admin";
  if (!email || !password) throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
  if (password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters");

  await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/KEC_demo_project");
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      const passwordMatches = await bcrypt.compare(password, existing.password);
      if (!passwordMatches) {
        throw new Error("ADMIN_PASSWORD must match the existing account password before it can be promoted");
      }
      if (!existing.isAdmin) {
        existing.isAdmin = true;
        await existing.save();
        console.log("Existing account promoted to admin.");
      } else {
        console.log("Admin account already configured.");
      }
    } else {
      await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        isAdmin: true,
      });
      console.log("Admin account created.");
    }
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
