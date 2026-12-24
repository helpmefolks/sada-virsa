import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "../db";
import * as schema from "../db/schema";

// Secret and address come from BETTER_AUTH_SECRET and BETTER_AUTH_URL
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: { database: { joins: true } }, // the session and its account in one question
  emailAndPassword: { enabled: true, disableSignUp: true },
  plugins: [
    admin({ bannedUserMessage: "This account is turned off. Ask the person who runs this site." }),
    nextCookies(), // must stay last
  ],
});
