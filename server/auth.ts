import type { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { z } from "zod";
import { pool } from "./db";
import { storage } from "./storage";
import { runWithUser } from "./context";

const scryptAsync = promisify(scrypt) as (password: string, salt: string, keylen: number) => Promise<Buffer>;

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  password: z.string().min(8, "Password needs at least 8 characters.").max(200),
});

// Routes that work without signing in (cron routes check CRON_SECRET themselves)
const PUBLIC_API_PREFIXES = ["/api/auth/", "/api/cron/"];

export function setupAuth(app: Express): void {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET must be set to enable sign-in");
  }

  const PgStore = connectPgSimple(session);
  app.set("trust proxy", 1);
  app.use(
    session({
      store: new PgStore({ pool, tableName: "session", createTableIfMissing: false }),
      secret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      },
    }),
  );

  app.post("/api/auth/signup", async (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Invalid details" });
    }
    const { email, password } = parsed.data;
    try {
      if (await storage.getUserByEmail(email)) {
        return res.status(409).json({ error: "An account with this email already exists. Try signing in." });
      }
      const isFirstUser = (await storage.countUsers()) === 0;
      const user = await storage.createUser({ email, passwordHash: await hashPassword(password) });
      if (isFirstUser) {
        // Data created before accounts existed belongs to the first account
        await storage.claimLegacyData(user.id);
      }
      await runWithUser(user.id, () => storage.seedNewUserDefaults());
      req.session.regenerate((err) => {
        if (err) return res.status(500).json({ error: "Could not start session" });
        req.session.userId = user.id;
        res.status(201).json({ id: user.id, email: user.email });
      });
    } catch (error) {
      console.error("[AUTH] Signup failed:", error);
      res.status(500).json({ error: "Could not create account" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const parsed = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Please enter your email and password." });
    }
    try {
      const user = await storage.getUserByEmail(parsed.data.email);
      if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
        return res.status(401).json({ error: "That email and password do not match." });
      }
      req.session.regenerate((err) => {
        if (err) return res.status(500).json({ error: "Could not start session" });
        req.session.userId = user.id;
        res.json({ id: user.id, email: user.email });
      });
    } catch (error) {
      console.error("[AUTH] Login failed:", error);
      res.status(500).json({ error: "Could not sign in" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    const userId = req.session.userId;
    if (!userId) return res.status(401).json({ error: "Not signed in" });
    const user = await storage.getUser(userId);
    if (!user) return res.status(401).json({ error: "Not signed in" });
    res.json({ id: user.id, email: user.email });
  });

  // Every other /api route needs a signed-in user. The request then runs inside
  // that user's context so storage only reads and writes their own data.
  app.use("/api", (req: Request, res: Response, next: NextFunction) => {
    if (PUBLIC_API_PREFIXES.some((p) => req.originalUrl.startsWith(p))) {
      return next();
    }
    const userId = req.session.userId;
    if (!userId) {
      return res.status(401).json({ error: "Please sign in" });
    }
    runWithUser(userId, () => next());
  });
}

/** Returns the signed-in user's email (for routes that email the user). */
export async function currentUserEmail(req: Request): Promise<string | undefined> {
  const userId = req.session.userId;
  if (!userId) return undefined;
  return (await storage.getUser(userId))?.email;
}

/**
 * Re-enters the signed-in user's context. Use after middleware that resumes
 * from stream events (such as multer uploads), which can drop async context.
 */
export function withUserContext(req: Request, res: Response, next: NextFunction): void {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "Please sign in" });
    return;
  }
  runWithUser(userId, () => next());
}
