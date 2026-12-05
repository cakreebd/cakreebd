import { z } from "zod";

export const portfolioSchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  headline: z.string().trim().max(140),
  summary: z.string().trim().max(3000),
  website: z.string().trim().url().max(250).nullable(),
  links: z.array(z.object({
    label: z.string().trim().min(2).max(40),
    url: z.string().trim().url().max(250),
  })).max(10),
  projects: z.array(z.object({
    title: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000),
    url: z.string().trim().url().max(250).nullable(),
  })).max(12),
  isPublic: z.boolean(),
});

export type CandidatePortfolioData = z.infer<typeof portfolioSchema>;

export function parsePortfolioRecord(record: {
  slug: string;
  headline: string;
  summary: string;
  website: string | null;
  links: string;
  projects: string;
  isPublic: boolean;
}): CandidatePortfolioData {
  let links: unknown;
  let projects: unknown;
  try {
    links = JSON.parse(record.links);
    projects = JSON.parse(record.projects);
  } catch (error) {
    throw new Error("Saved portfolio data has an invalid format.", { cause: error });
  }
  const parsed = portfolioSchema.safeParse({
    ...record,
    links,
    projects,
  });
  if (!parsed.success) throw new Error("Saved portfolio data has an invalid format.");
  return parsed.data;
}
