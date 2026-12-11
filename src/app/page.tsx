import { Suspense } from "react";
import HomeClient, { type Job } from "@/components/home-client";
import SiteHeader from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { toPublicJob } from "@/lib/jobs";
import { expireJobs } from "@/lib/featured-jobs";
import { DEMO_COMPANY_PREFIX, isDemoCompany } from "@/lib/demo-content";
import { JOB_CATEGORIES } from "@/lib/job-categories";
import { getActiveJobCategories } from "@/lib/job-category-store";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import JsonLd from "@/components/json-ld";
import { getSiteUrl } from "@/lib/seo";

const logoTones = ["coral", "pink", "orange", "navy", "green", "blue", "teal", "purple"];

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "Cakree | Jobs and Careers in Bangladesh",
    description: "Search current jobs across Bangladesh and connect with employers on Cakree.",
    url: "/",
  },
  twitter: {
    title: "Cakree | Jobs and Careers in Bangladesh",
    description: "Search current jobs across Bangladesh and connect with employers on Cakree.",
  },
};

export default function HomePage() {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading jobs" />}><HomeContent /></Suspense>;
}

async function HomeContent() {
  const user = await getCurrentUser();
  await expireJobs();
  const [jobs, saved, activeJobCount, hiringCompanyCount, verifiedCompanyCount, categoryCounts, companies, activeCategories] = await Promise.all([
    prisma.job.findMany({
      where: { status: "ACTIVE" },
      orderBy: [
        { featuredUntil: "desc" },
        { createdAt: "desc" },
      ],
      take: 8,
      include: {
        employer: {
          select: {
            companyName: true,
            companyVerification: { select: { status: true } },
          },
        },
      },
    }),
    user?.role === "JOB_SEEKER"
      ? prisma.savedJob.findMany({
          where: { userId: user.id },
          select: { jobId: true },
        })
      : Promise.resolve([]),
    prisma.job.count({
      where: {
        status: "ACTIVE",
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
      },
    }),
    prisma.user.count({
      where: {
        role: "EMPLOYER",
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
        jobs: { some: { status: "ACTIVE", NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } } } },
      },
    }),
    prisma.user.count({
      where: {
        role: "EMPLOYER",
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
        jobs: { some: { status: "ACTIVE", NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } } } },
        companyVerification: { is: { status: "VERIFIED" } },
      },
    }),
    prisma.job.groupBy({
      by: ["category"],
      where: {
        status: "ACTIVE",
        NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
      },
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: {
        role: "EMPLOYER",
        companyName: { not: null },
        jobs: { some: { status: "ACTIVE" } },
      },
      orderBy: { companyName: "asc" },
      take: 6,
      select: {
        id: true,
        companyName: true,
        companyVerification: { select: { status: true } },
      },
    }),
    getActiveJobCategories(),
  ]);

  const initialJobs: Job[] = jobs.map((job, index) => {
    const publicJob = toPublicJob(job);
    return {
      ...publicJob,
      demo: isDemoCompany(job.companyName),
      companyVerified: job.companyName === job.employer.companyName &&
        job.employer.companyVerification?.status === "VERIFIED",
      logo: publicJob.company.charAt(0).toLowerCase(),
      logoTone: logoTones[index % logoTones.length],
    };
  });

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${getSiteUrl()}#organization`,
            name: "Cakree",
            url: getSiteUrl(),
            description: "A job search and career platform for opportunities across Bangladesh.",
            areaServed: { "@type": "Country", name: "Bangladesh" },
          },
          {
            "@type": "WebSite",
            "@id": `${getSiteUrl()}#website`,
            name: "Cakree",
            url: getSiteUrl(),
            publisher: { "@id": `${getSiteUrl()}#organization` },
            potentialAction: {
              "@type": "SearchAction",
              target: `${getSiteUrl("/jobs")}?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
        ],
      }} />
      <SiteHeader user={user} />
      <HomeClient
        initialJobs={initialJobs}
        initiallySavedJobIds={saved.map((item) => item.jobId)}
        categories={activeCategories.map(({ name }) => ({
          name,
          icon: JOB_CATEGORIES.find((category) => category.name === name)?.icon ?? "briefcase",
        }))}
        stats={{
          activeJobs: activeJobCount,
          hiringCompanies: hiringCompanyCount,
          verifiedCompanies: verifiedCompanyCount,
        }}
        categoryCounts={Object.fromEntries(
          activeCategories.map(({ name }) => [
            name,
            categoryCounts.find((item) => item.category === name)?._count._all ?? 0,
          ]),
        )}
        companies={companies.flatMap((company) => company.companyName
          ? [{
              id: company.id,
              name: company.companyName,
              verified: company.companyVerification?.status === "VERIFIED",
            }]
          : [])}
      />
    </>
  );
}
