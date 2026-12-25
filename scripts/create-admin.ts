// Creates the admin account, once. After rebuilding from a download, which has no passwords, it gives the admin theirs. Run with: npm run create-admin
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../src/db";
import { account, user } from "../src/db/schema";
import { auth } from "../src/lib/auth";

const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.role, "admin"));

const [waiting] = existing ? await db.select({ id: account.id }).from(account).where(and(eq(account.userId, existing.id), eq(account.providerId, "credential"), isNull(account.password))) : [];

if (existing && !waiting) {
  console.log("There is already an admin account. Nothing changed.");
} else if (!password || (!waiting && (!name || !email))) {
  console.error("Fill in ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first.");
  process.exitCode = 1;
} else if (password.length < 8) {
  console.error("ADMIN_PASSWORD needs at least 8 characters.");
  process.exitCode = 1;
} else if (waiting) {
  const { password: safe } = await auth.$context;
  await db.update(account).set({ password: await safe.hash(password) }).where(eq(account.id, waiting.id));
  console.log("The admin has a password again. Sign in with the email from before.");
} else {
  await auth.api.createUser({ body: { name: name!, email: email!, password, role: "admin" } });
  console.log("Admin account created. You can now remove ADMIN_PASSWORD from .env.local.");
}
await pool.end();
