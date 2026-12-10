import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "../storage";
import { setupAuth } from "../auth";
import { registerJobsRoutes } from "./jobs";
import { registerTasksRoutes } from "./tasks";
import { registerSettingsRoutes } from "./settings";
import { registerFilesRoutes } from "./files";
import { registerPortfolioRoutes } from "./portfolio";
import { registerCoachingRoutes } from "./coaching";
import { registerInterviewsRoutes } from "./interviews";
import { registerWeeklyEmailRoutes } from "./weekly-email";
import { registerCertificationsRoutes } from "./certifications";
import { registerFollowupsRoutes } from "./followups";
import { registerWeeklyRoutes } from "./weekly";
import { registerMarketRoutes } from "./market";
import { registerNetworkingRoutes } from "./networking";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  try {
    await storage.initialize();
  } catch (error) {
    console.error("Failed to initialize database (non-fatal):", error);
  }

  setupAuth(app);

  registerJobsRoutes(app, storage);
  registerTasksRoutes(app, storage);
  registerSettingsRoutes(app, storage);
  registerFilesRoutes(app, storage);
  registerPortfolioRoutes(app, storage);
  registerCoachingRoutes(app, storage);
  registerInterviewsRoutes(app, storage);
  registerWeeklyEmailRoutes(app, storage);
  registerCertificationsRoutes(app, storage);
  registerFollowupsRoutes(app, storage);
  registerWeeklyRoutes(app, storage);
  registerMarketRoutes(app, storage);
  registerNetworkingRoutes(app, storage);

  return httpServer;
}
