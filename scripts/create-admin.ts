// Creates the admin account, once. Run with: npm run create-admin
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { user } from "../src/db/schema";
import { auth } from "../src/lib/auth";

const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.role, "admin"));

if (existing) {
  console.log("There is already an admin account. Nothing changed.");
} else if (!name || !email || !password) {
  console.error("Fill in ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first.");
  process.exitCode = 1;
} else if (password.length < 8) {
  console.error("ADMIN_PASSWORD needs at least 8 characters.");
  process.exitCode = 1;
} else {
  await auth.api.createUser({ body: { name, email, password, role: "admin" } });
  console.log("Admin account created. You can now remove ADMIN_PASSWORD from .env.local.");
}
await pool.end();
