import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().trim().min(1),
});

export const createTargetSchema = z.object({
  hostname: z.string().trim().min(1),
});

export const createAllowlistRootSchema = z.object({
  rootDomain: z.string().trim().min(1),
});

export const scanTypeSchema = z.enum(["port", "subdomain", "sqli", "xss", "zap_baseline"]);

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(z.string(), jsonValueSchema)]),
);

export const createScanSchema = z.object({
  targetId: z.number().int().positive(),
  type: scanTypeSchema,
  options: z.record(z.string(), jsonValueSchema).optional(),
});

export const createReportSchema = z.object({
  title: z.string().trim().min(1).max(120).default("Defensive Security Report"),
  jobIds: z.array(z.number().int().positive()).min(1),
});
