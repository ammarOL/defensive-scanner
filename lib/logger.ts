import pino from "pino";

export const logger = pino({
  name: "defensive-dashboard",
  level: process.env.LOG_LEVEL ?? "info",
});
