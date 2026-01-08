export const ENV = {
  // App identification
  appId: process.env.VITE_APP_ID ?? "pinetest",
  appUrl: process.env.APP_URL ?? "https://pinetest.tradehook.org",
  
  // Authentication secrets
  cookieSecret: process.env.JWT_SECRET ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "default-jwt-secret-for-development",
  
  // Database
  databaseUrl: process.env.DATABASE_URL ?? "",
  
  // Admin/Owner
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  
  // Environment
  isProduction: process.env.NODE_ENV === "production",
  
  // External APIs
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};
