import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import JobSearchResults, { type SearchResultJob } from "@/components/job-search-results";
import SiteHeader from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { dateDaysAgo, findJobsBySalaryAscending, formatSalary, postedLabel } from "@/lib/jobs";
import { isDemoCompany } from "@/lib/demo-content";
import { expireJobs } from "@/lib/featured-jobs";
import { getActiveJobCategories } from "@/lib/job-category-store";
import { prisma } from "@/lib/prisma";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const hasFilters = Object.values(params).some((value) =>
    (Array.isArray(value) ? value.some(Boolean) : Boolean(value)),
  );
  return {
    title: "Browse Jobs in Bangladesh",
    description: "Search job openings across Bangladesh by title, company, location, salary, experience, and work arrangement.",
    alternates: { canonical: "/jobs" },
    openGraph: {
      title: "Browse Jobs in Bangladesh",
      description: "Search job openings across Bangladesh by title, company, location, salary, experience, and work arrangement.",
      url: "/jobs",
    },
    twitter: {
      title: "Browse Jobs in Bangladesh",
      description: "Search job openings across Bangladesh by title, company, location, salary, experience, and work arrangement.",
    },
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

const locations = ["Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna", "Barishal", "Rangpur", "Mymensingh", "Remote"];
const types = ["Full-time", "Part-time", "Contract", "Internship", "Temporary"];
const workModes = ["On-site", "Hybrid", "Remote"];
const experienceLevels = ["Entry level", "1-2 years", "3-5 years", "6-10 years", "10+ years"];
const educationLevels = ["Secondary", "Diploma", "Bachelor's", "Master's", "Doctorate"];

export default function JobsPage({ searchParams }: PageProps) {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading job search" />}><JobsContent searchParams={searchParams} /></Suspense>;
}

async function JobsContent({ searchParams }: PageProps) {
  const [params, user, activeCategories] = await Promise.all([
    searchParams,
    getCurrentUser(),
    getActiveJobCategories(),
  ]);
  const categories = activeCategories.map((item) => item.name);
  await expireJobs();
  const get = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value ?? "").trim().slice(0, 120);
  };
  const q = get("q");
  const location = get("location");
  const category = get("category");
  const employmentType = get("employmentType");
  const workMode = get("workMode");
  const experienceLevel = get("experienceLevel");
  const educationRequirement = get("educationRequirement");
  const deadlineWithin = ["7", "14", "30"].includes(get("deadlineWithin")) ? Number(get("deadlineWithin")) : undefined;
  const requestedSort = get("sort");
  const sort = ["salary-high", "salary-low"].includes(requestedSort)
    ? requestedSort
    : "newest";
  const minSalaryValue = Number(get("minSalary"));
  const minSalary = Number.isFinite(minSalaryValue) && minSalaryValue > 0
    ? Math.floor(minSalaryValue)
    : undefined;
  const maxSalaryValue = Number(get("maxSalary"));
  const maxSalary = Number.isFinite(maxSalaryValue) && maxSalaryValue > 0
    ? Math.floor(maxSalaryValue)
    : undefined;
  const postedWithin = ["1", "7", "30"].includes(get("postedWithin"))
    ? Number(get("postedWithin"))
    : undefined;
  const pageValue = Number(get("page") || 1);
  const page = Number.isFinite(pageValue) ? Math.max(1, Math.floor(pageValue)) : 1;
  const pageSize = 12;
  const salaryRangeInvalid = minSalary !== undefined && maxSalary !== undefined && minSalary > maxSalary;
  const postedAfter = postedWithin
    ? dateDaysAgo(postedWithin)
    : undefined;
  const deadlineBefore = deadlineWithin
    ? dateDaysAgo(-deadlineWithin)
    : undefined;

  const searchConditions: Prisma.JobWhereInput[] = [];
  if (q) {
    searchConditions.push({
      OR: [
        { title: { contains: q } },
        { companyName: { contains: q } },
        { description: { contains: q } },
        { requirements: { contains: q } },
        { tags: { contains: q } },
      ],
    });
  }
  if (location === "Remote") {
    searchConditions.push({
      OR: [{ location: { contains: "Remote" } }, { workMode: "Remote" }],
    });
  }
  const where: Prisma.JobWhereInput = {
    status: "ACTIVE",
    ...(searchConditions.length > 0 ? { AND: searchConditions } : {}),
    ...(location && location !== "Remote" ? { location: { contains: location } } : {}),
    ...(categories.includes(category) ? { category } : {}),
    ...(types.includes(employmentType) ? { employmentType } : {}),
    ...(workModes.includes(workMode) ? { workMode } : {}),
    ...(experienceLevels.includes(experienceLevel) ? { experienceLevel } : {}),
    ...(educationLevels.includes(educationRequirement) ? { educationRequirement } : {}),
    ...(minSalary ? { salaryMax: { gte: minSalary } } : {}),
    ...(maxSalary ? { salaryMin: { lte: maxSalary } } : {}),
    ...(postedAfter ? { createdAt: { gte: postedAfter } } : {}),
    ...(deadlineBefore ? {
      deadlineAt: {
        gte: new Date(),
        lte: deadlineBefore,
      },
    } : {}),
    ...(salaryRangeInvalid ? { id: { in: [] } } : {}),
  };
  const [jobs, total, saved] = await Promise.all([
    sort === "salary-low"
      ? findJobsBySalaryAscending(where, (page - 1) * pageSize, pageSize)
      : prisma.job.findMany({
          where,
          orderBy: sort === "salary-high"
            ? [
                { featuredUntil: "desc" },
                { salaryMax: "desc" },
                { createdAt: "desc" },
              ]
            : [{ featuredUntil: "desc" }, { createdAt: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            employer: {
              select: {
                companyName: true,
                companyVerification: { select: { status: true } },
              },
            },
          },
        }),
    prisma.job.count({ where }),
    user?.role === "JOB_SEEKER"
      ? prisma.savedJob.findMany({ where: { userId: user.id }, select: { jobId: true } })
      : Promise.resolve([]),
  ]);
  const savedIds = new Set(saved.map((item) => item.jobId));
  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
      <SiteHeader user={user} />
      <main className="page-shell">
        <div className="page-heading">
          <p className="section-kicker">YOUR NEXT STEP STARTS HERE</p>
          <h1>Find a role that fits.</h1>
          <p>Search opportunities from teams across Bangladesh.</p>
        </div>
        <form action="/jobs" className="filter-panel">
          <label className="filter-search">Search jobs, skills, or companies
            <input defaultValue={q} name="q" placeholder="e.g. product designer" />
          </label>
          <label>Location / district
            <input autoComplete="address-level2" defaultValue={location} list="job-search-locations" maxLength={100} name="location" placeholder="Type a district or city" />
            <datalist id="job-search-locations">{locations.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
          <label>Category
            <select defaultValue={category} name="category">
              <option value="">All categories</option>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Job type
            <select defaultValue={employmentType} name="employmentType">
              <option value="">Any type</option>
              {types.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Work arrangement
            <select defaultValue={workMode} name="workMode">
              <option value="">Any arrangement</option>
              {workModes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Experience level
            <select defaultValue={experienceLevel} name="experienceLevel">
              <option value="">Any experience</option>
              {experienceLevels.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Education
            <select defaultValue={educationRequirement} name="educationRequirement">
              <option value="">Any education</option>
              {educationLevels.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Minimum monthly salary (BDT)
            <input defaultValue={get("minSalary")} min="0" name="minSalary" placeholder="e.g. 50000" type="number" />
          </label>
          <label>Maximum monthly salary (BDT)
            <input defaultValue={get("maxSalary")} min="0" name="maxSalary" placeholder="e.g. 100000" type="number" />
          </label>
          <label>Posted within
            <select defaultValue={postedWithin?.toString() ?? ""} name="postedWithin">
              <option value="">Any time</option>
              <option value="1">24 hours</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
            </select>
          </label>
          <label>Apply before
            <select defaultValue={deadlineWithin?.toString() ?? ""} name="deadlineWithin">
              <option value="">Any deadline</option>
              <option value="7">Next 7 days</option>
              <option value="14">Next 14 days</option>
              <option value="30">Next 30 days</option>
            </select>
          </label>
          <label>Sort results
            <select defaultValue={sort} name="sort">
              <option value="newest">Newest first</option>
              <option value="salary-high">Highest salary</option>
              <option value="salary-low">Lowest salary</option>
            </select>
          </label>
          <button className="button button-primary filter-submit" type="submit">Search jobs</button>
        </form>

        <div className="listing-heading">
          <div><h2>{total} {total === 1 ? "opportunity" : "opportunities"}</h2><p>Showing the latest matching roles</p></div>
          {(q || location || category || employmentType || workMode || experienceLevel || educationRequirement || minSalary || maxSalary || postedWithin || deadlineWithin || sort !== "newest") && <Link className="text-link" href="/jobs">Clear filters</Link>}
        </div>
        <p className="demo-notice">Listings marked DEMO are fictional examples for preview only; applications are disabled. Employers can publish real openings from their dashboard.</p>
        {salaryRangeInvalid && <p className="form-error" role="alert">Maximum salary must be greater than or equal to minimum salary.</p>}
        {jobs.length ? (
          <JobSearchResults
            jobs={jobs.map((job): SearchResultJob => ({
              id: job.id,
              title: job.title,
              companyName: job.companyName,
              location: job.location,
              employmentType: job.employmentType,
              workMode: job.workMode,
              category: job.category,
              experienceLevel: job.experienceLevel,
              educationRequirement: job.educationRequirement,
              description: job.description,
              posted: postedLabel(job.createdAt),
              salary: formatSalary(job.salaryMin, job.salaryMax),
              deadlineAt: job.deadlineAt.toISOString(),
              featured: Boolean(job.featuredUntil && job.featuredUntil > new Date()),
              demo: isDemoCompany(job.companyName),
              companyVerified: job.companyName === job.employer.companyName &&
                job.employer.companyVerification?.status === "VERIFIED",
            }))}
            savedIds={[...savedIds]}
          />
        ) : (
          <div className="empty-state"><h2>No matching jobs yet</h2><p>Try changing your search terms or filters.</p><Link className="button button-dark" href="/jobs">Clear filters</Link></div>
        )}
        {totalPages > 1 && (
          <nav aria-label="Search result pages" className="pagination">
            {page > 1 && <Link className="button button-outline" href={pageHref(params, page - 1)}>Previous</Link>}
            <span>Page {page} of {totalPages}</span>
            {page < totalPages && <Link className="button button-outline" href={pageHref(params, page + 1)}>Next</Link>}
          </nav>
        )}
      </main>
    </>
  );
}

function pageHref(params: Record<string, string | string[] | undefined>, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "page" || value === undefined) continue;
    query.set(key, Array.isArray(value) ? value[0] : value);
  }
  query.set("page", String(page));
  return `/jobs?${query.toString()}`;
}
