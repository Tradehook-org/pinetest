import type { Express, Request, Response } from "express";

// OAuth routes are not used in standalone deployment
// Authentication is handled via email/password in the auth router
export function registerOAuthRoutes(app: Express) {
  // Health check endpoint
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });
}
