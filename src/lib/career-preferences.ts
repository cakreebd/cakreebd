import { z } from "zod";

export const careerPreferencesSchema = z.object({
  jobTitles: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  locations: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  categories: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  employmentTypes: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  workModes: z.array(z.string().trim().min(1).max(40)).max(5).default([]),
  minimumSalary: z.number().int().min(0).max(100_000_000).nullable().default(null),
  experienceLevel: z.string().trim().max(80).nullable().default(null),
  educationRequirement: z.string().trim().max(120).nullable().default(null),
});

export type CareerPreferences = z.infer<typeof careerPreferencesSchema>;

export function parseCareerPreferences(value: string): CareerPreferences {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    throw new Error("Could not load saved career preferences.", { cause: error });
  }
  const result = careerPreferencesSchema.safeParse(parsed);
  if (!result.success) throw new Error("Saved career preferences have an invalid format.");
  return result.data;
}

export const defaultCareerPreferences: CareerPreferences = careerPreferencesSchema.parse({});
