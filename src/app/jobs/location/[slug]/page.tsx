import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import DemoBadge from "@/components/demo-badge";
import FeaturedBadge from "@/components/featured-badge";
import SiteHeader from "@/components/site-header";
import VerifiedBadge from "@/components/verified-badge";
import { getCurrentUser } from "@/lib/auth";
import { jobLocationFromSlug } from "@/lib/job-locations";
import { formatSalary, postedLabel } from "@/lib/jobs";
import { DEMO_COMPANY_PREFIX, isDemoCompany } from "@/lib/demo-content";
import { expireJobs } from "@/lib/featured-jobs";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const location = jobLocationFromSlug(slug);
  if (!location) return { robots: { index: false, follow: true } };
  const liveJobCount = await prisma.job.count({
    where: {
      status: "ACTIVE",
      deadlineAt: { gt: new Date() },
      NOT: { companyName: { startsWith: DEMO_COMPANY_PREFIX } },
      ...(location.slug === "remote"
        ? { OR: [{ location: { contains: "Remote" } }, { workMode: "Remote" }] }
        : { location: { contains: location.name } }),
    },
  });
  return {
    title: `${location.name} Jobs in Bangladesh`,
    description: `${location.detail}. Search current ${location.name.toLowerCase()} job openings and career opportunities on Cakree.`,
    alternates: { canonical: `/jobs/location/${slug}` },
    openGraph: {
      title: `${location.name} Jobs in Bangladesh`,
      description: `${location.detail}. Search current ${location.name.toLowerCase()} job openings on Cakree.`,
      url: `/jobs/location/${slug}`,
    },
    twitter: {
      title: `${location.name} Jobs in Bangladesh`,
      description: `${location.detail}. Search current ${location.name.toLowerCase()} job openings on Cakree.`,
    },
    ...(liveJobCount === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function JobLocationPage({ params }: PageProps) {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading location jobs" />}><LocationContent params={params} /></Suspense>;
}

async function LocationContent({ params }: PageProps) {
  const [{ slug }, user] = await Promise.all([params, getCurrentUser()]);
  const location = jobLocationFromSlug(slug);
  if (!location) notFound();
  await expireJobs();

  const jobs = await prisma.job.findMany({
    where: {
      status: "ACTIVE",
      ...(location.slug === "remote"
        ? { OR: [{ location: { contains: "Remote" } }, { workMode: "Remote" }] }
        : { location: { contains: location.name } }),
    },
    orderBy: [
      { featuredUntil: "desc" },
      { createdAt: "desc" },
    ],
    take: 100,
    include: {
      employer: {
        select: {
          companyName: true,
          companyVerification: { select: { status: true } },
        },
      },
    },
  });

  return (
    <>
      <SiteHeader user={user} />
      <main className="page-shell">
        <nav aria-label="Breadcrumb" className="breadcrumbs"><Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/jobs">Jobs</Link><span aria-hidden="true">/</span><span>{location.name}</span></nav>
        <header className="page-heading category-page-heading">
          <p className="section-kicker">JOBS BY LOCATION</p>
          <h1>{location.name} jobs in Bangladesh</h1>
          <p>{location.detail}. Explore {jobs.length} {jobs.length === 1 ? "active opportunity" : "active opportunities"}.</p>
        </header>
        <p className="demo-notice">Listings marked DEMO are fictional examples for preview only; applications are disabled.</p>
        {jobs.length ? <div className="search-results">
          {jobs.map((job) => (
            <article className="result-card" key={job.id}>
              <div className="result-logo">{job.companyName.slice(0, 1).toUpperCase()}</div>
              <div className="result-body">
                <div className="result-company">{job.companyName}{isDemoCompany(job.companyName) && <DemoBadge />}{job.featuredUntil && job.featuredUntil > new Date() && <FeaturedBadge />}{job.companyName === job.employer.companyName && job.employer.companyVerification?.status === "VERIFIED" && <VerifiedBadge />}<span className="job-posted">{postedLabel(job.createdAt)}</span></div>
                <h2><Link href={`/jobs/${job.id}`}>{job.title}</Link></h2>
                <div className="result-meta"><span>{job.location}</span><span>{job.employmentType}</span><span>{job.workMode}</span><span>{job.category}</span></div>
                <p className="result-description">{job.description}</p>
                <strong className="result-salary">{formatSalary(job.salaryMin, job.salaryMax)} <small>/ month</small></strong>
              </div>
              <div className="result-actions"><Link className="button button-outline" href={`/jobs/${job.id}`}>View details</Link></div>
            </article>
          ))}
        </div> : <div className="dashboard-empty"><p>No active jobs listed for {location.name} right now.</p><Link className="text-link" href="/jobs">Explore all jobs →</Link></div>}
      </main>
    </>
  );
}
