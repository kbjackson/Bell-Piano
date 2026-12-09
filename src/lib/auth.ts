import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "./db";
import { rateLimit } from "./rate-limit";
import { audit } from "./audit";

declare module "next-auth" {
  interface Session {
    user: { id: string; isSuperAdmin: boolean } & DefaultSession["user"];
  }
}

const credsSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/login" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: async (raw) => {
        const parsed = credsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        if (!rateLimit(`login:${email}`, 10, 15 * 60 * 1000)) return null;
        const user = await db.user.findUnique({ where: { email } });
        if (!user || user.deletedAt || !user.passwordHash) return null;
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        await audit({ actorUserId: user.id, action: ok ? "auth.login" : "auth.login_failed" });
        if (!ok) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        const u = await db.user.findUnique({ where: { id: user.id }, select: { isSuperAdmin: true } });
        token.uid = user.id;
        token.sa = !!u?.isSuperAdmin;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.isSuperAdmin = !!token.sa;
      return session;
    },
  },
});

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
