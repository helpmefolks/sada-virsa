import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "../db";
import * as schema from "../db/schema";
import { noteAccess } from "./access-log";

// Secret and address come from BETTER_AUTH_SECRET and BETTER_AUTH_URL
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: { database: { joins: true } }, // the session and its account in one question
  emailAndPassword: { enabled: true, disableSignUp: true },
  databaseHooks: {
    // Changing a password makes a session too, which is not a sign-in
    session: { create: { after: async (made, context) => { if (context?.path === "/sign-in/email") await noteAccess({ by: made.userId, did: "signed-in" }); } } },
  },
  plugins: [
    admin({ bannedUserMessage: "This account is turned off. Ask the person who runs this site." }),
    nextCookies(), // must stay last
  ],
});
