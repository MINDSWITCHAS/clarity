import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-content-engine-change-in-production";

export interface AuthUser {
  id: number;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.token as string | undefined;
  if (!token) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthUser;

    const [dbUser] = await db
      .select({ id: usersTable.id, email: usersTable.email, active: usersTable.active })
      .from(usersTable)
      .where(eq(usersTable.id, payload.id));

    if (!dbUser) {
      res.clearCookie("token");
      res.status(401).json({ error: "Account no longer exists" });
      return;
    }

    if (dbUser.active === false) {
      res.clearCookie("token");
      res.status(403).json({ error: "Account has been disabled" });
      return;
    }

    req.user = { id: dbUser.id, email: dbUser.email };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, async () => {
    try {
      const [user] = await db
        .select({ role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.id, req.user!.id));

      if (!user || user.role !== "admin") {
        res.status(403).json({ error: "Access denied" });
        return;
      }
      next();
    } catch {
      res.status(500).json({ error: "Internal server error" });
    }
  });
}

export function makeToken(user: AuthUser): string {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "30d" });
}
