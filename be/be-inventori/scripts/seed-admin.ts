import "dotenv/config";
import mongoose from "mongoose";
import UserModel from "../src/models/user.model";
import { hashPassword } from "../src/utils/password";

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Set DATABASE_URL");

  await mongoose.connect(databaseUrl, { dbName: "db-inventori" });
  try {
    const admin = await UserModel.findOne({ email });
    if (admin) {
      if (!process.argv.includes("--reset")) {
        console.log("admin already exists; pass --reset to update and activate it");
        return;
      }

      admin.password = hashPassword(password);
      admin.role = "admin";
      admin.isActive = true;
      await admin.save();
      console.log("admin updated and activated");
    } else {
      await UserModel.create({
        name: "Administrator",
        email,
        password: hashPassword(password),
        role: "admin",
        isActive: true,
      });
      console.log("admin created and activated");
    }
  } finally {
    await mongoose.disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
