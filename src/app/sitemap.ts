import type { MetadataRoute } from "next";
import { CAREER_RESOURCES } from "@/lib/career-resources";
import { DEMO_COMPANY_PREFIX } from "@/lib/demo-content";
import { jobCategorySlug } from "@/lib/job-categories";
import { JOB_LOCATIONS } from "@/lib/job-locations";
import { getSiteUrl } from "@/lib/seo";
import { prisma } from "@/lib/prisma";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [jobs, companies, categories, activeCategories, portfolios, locations] = await Promise.all([
    prisma.job.findMany({
      where: {
        status: "ACTIVE",
        deadlineAt: { gt: now },
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
      },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 30_000,
    }),
    prisma.user.findMany({
      where: {
        role: "EMPLOYER",
        companyName: { not: null },
        jobs: {
          some: {
            status: "ACTIVE",
            deadlineAt: { gt: now },
            NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
          },
        },
      },
      select: {
        id: true,
        companyName: true,
        updatedAt: true,
        jobs: {
          where: {
            status: "ACTIVE",
            deadlineAt: { gt: now },
            NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
          },
          select: { companyName: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 2_000,
    }),
    prisma.jobCategory.findMany({
      where: { active: true },
      select: { name: true, updatedAt: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
    prisma.job.groupBy({
      by: ["category"],
      where: {
        status: "ACTIVE",
        deadlineAt: { gt: now },
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
      },
    }),
    prisma.candidatePortfolio.findMany({
      where: { isPublic: true },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 15_000,
    }),
    Promise.all(JOB_LOCATIONS.map(async (location) => {
      const count = await prisma.job.count({
        where: {
          status: "ACTIVE",
          deadlineAt: { gt: now },
          NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
          ...(location.slug === "remote"
            ? { OR: [{ location: { contains: "Remote" } }, { workMode: "Remote" }] }
            : { location: { contains: location.name } }),
        },
      });
      return count ? location : null;
    })),
  ]);
  const staticPages = [
    { path: "/", priority: 1, changeFrequency: "daily" as const },
    { path: "/jobs", priority: 0.9, changeFrequency: "daily" as const },
    { path: "/companies", priority: 0.7, changeFrequency: "weekly" as const },
    { path: "/career-resources", priority: 0.6, changeFrequency: "monthly" as const },
    ...CAREER_RESOURCES.map((resource) => ({
      path: `/career-resources/${resource.slug}`,
      priority: 0.5,
      changeFrequency: "monthly" as const,
    })),
  ];
  const categorySlugs = new Map<string, (typeof categories)[number]>();
  for (const category of categories) {
    const slug = jobCategorySlug(category.name);
    if (slug && activeCategories.some((active) => active.category === category.name) && !categorySlugs.has(slug)) {
      categorySlugs.set(slug, category);
    }
  }

  return [
    ...staticPages.map((page) => ({
      url: getSiteUrl(page.path),
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    ...[...categorySlugs.entries()].map(([slug, category]) => ({
      url: getSiteUrl(`/jobs/category/${slug}`),
      lastModified: category.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.75,
    })),
    ...locations.flatMap((location) => location ? [{
      url: getSiteUrl(`/jobs/location/${location.slug}`),
      changeFrequency: "daily" as const,
      priority: 0.7,
    }] : []),
    ...companies.filter((company) => company.jobs.some((job) => job.companyName === company.companyName)).map((company) => ({
      url: getSiteUrl(`/companies/${company.id}`),
      lastModified: company.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...portfolios.map((portfolio) => ({
      url: getSiteUrl(`/portfolio/${portfolio.slug}`),
      lastModified: portfolio.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
    ...jobs.map((job) => ({
      url: getSiteUrl(`/jobs/${job.id}`),
      lastModified: job.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
