import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, readJson } from "@/lib/http";
import { dateDaysAgo, findJobsBySalaryAscending, toPublicJob } from "@/lib/jobs";
import { expireJobs } from "@/lib/featured-jobs";
import { addCalendarMonth } from "@/lib/job-deadline";
import { EMPLOYER_PLANS, isEmployerPlan, type EmployerPlanKey } from "@/lib/employer-plans";
import { parseJobPostDetails } from "@/lib/job-post-details";
import { prisma } from "@/lib/prisma";
import { attemptUserNotificationDelivery } from "@/lib/notification-delivery";

const createJobSchema = z.object({
  title: z.string().trim().min(3).max(140),
  category: z.string().trim().min(2).max(80),
  details: z.string().trim().min(30).max(10000),
});

export async function GET(request: Request) {
  await expireJobs();
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 120);
  const location = (params.get("location") ?? "").trim().slice(0, 100);
  const category = (params.get("category") ?? "").trim().slice(0, 80);
  const employmentType = params.get("employmentType");
  const workMode = params.get("workMode");
  const experienceLevel = params.get("experienceLevel");
  const educationRequirement = params.get("educationRequirement");
  const deadlineWithinValue = Number(params.get("deadlineWithin"));
  const deadlineWithin = [7, 14, 30].includes(deadlineWithinValue) ? deadlineWithinValue : undefined;
  const deadlineAfter = deadlineWithin ? new Date() : undefined;
  const deadlineBefore = deadlineWithin ? new Date(Date.now() + deadlineWithin * 24 * 60 * 60 * 1000) : undefined;
  const minSalaryValue = Number(params.get("minSalary"));
  const minSalary = Number.isFinite(minSalaryValue) && minSalaryValue > 0
    ? Math.floor(minSalaryValue)
    : undefined;
  const maxSalaryValue = Number(params.get("maxSalary"));
  const maxSalary = Number.isFinite(maxSalaryValue) && maxSalaryValue > 0
    ? Math.floor(maxSalaryValue)
    : undefined;
  const requestedPostedWithin = params.get("postedWithin");
  const postedWithin = ["1", "7", "30"].includes(requestedPostedWithin ?? "")
    ? Number(requestedPostedWithin)
    : undefined;
  const postedAfter = postedWithin
    ? dateDaysAgo(postedWithin)
    : undefined;
  const requestedSort = params.get("sort");
  const sort = requestedSort === "salary-high" || requestedSort === "salary-low"
    ? requestedSort
    : "newest";
  const pageValue = Number(params.get("page") ?? 1);
  const page = Number.isFinite(pageValue) ? Math.max(1, Math.floor(pageValue)) : 1;
  const pageSize = 12;

  const searchConditions: Prisma.JobWhereInput[] = [];
  if (query) {
    searchConditions.push({
      OR: [
        { title: { contains: query } },
        { companyName: { contains: query } },
        { description: { contains: query } },
        { requirements: { contains: query } },
        { tags: { contains: query } },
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
    ...(category ? { category } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(workMode ? { workMode } : {}),
    ...(experienceLevel ? { experienceLevel } : {}),
    ...(educationRequirement ? { educationRequirement } : {}),
    ...(deadlineAfter && deadlineBefore ? { deadlineAt: { gte: deadlineAfter, lte: deadlineBefore } } : {}),
    ...(minSalary ? { salaryMax: { gte: minSalary } } : {}),
    ...(maxSalary ? { salaryMin: { lte: maxSalary } } : {}),
    ...(postedAfter ? { createdAt: { gte: postedAfter } } : {}),
  };

  const [jobs, total] = await Promise.all([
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
  ]);

  return NextResponse.json({
    jobs: jobs.map((job) => ({
      ...toPublicJob(job),
      companyVerified: job.companyName === job.employer.companyName &&
        job.employer.companyVerification?.status === "VERIFIED",
    })),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
}

export async function POST(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "EMPLOYER") return roleRequiredResponse();
  await expireJobs();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = createJobSchema.safeParse(body.data);
  if (!parsed.success) {
    return badRequest("Check the job title, category, and job details.");
  }
  const activeCategory = await prisma.jobCategory.findFirst({
    where: { name: parsed.data.category, active: true },
    select: { name: true },
  });
  if (!activeCategory) return badRequest("Choose an active job category from the list.");
  const parsedDetails = parseJobPostDetails(parsed.data.details);
  if (parsedDetails.errors.length > 0) {
    return badRequest(parsedDetails.errors.join(" "));
  }
  if (!parsedDetails.employmentType || !parsedDetails.workMode) {
    return badRequest("Choose a supported Workplace and Employment Status.");
  }
  const { deadlineDate, salaryNegotiable } = parsedDetails;
  const jobData = {
    title: parsed.data.title,
    category: parsed.data.category,
    description: parsedDetails.description,
    requirements: parsedDetails.requirements,
    benefits: parsedDetails.benefits,
    tags: parsedDetails.tags,
    location: parsedDetails.location,
    employmentType: parsedDetails.employmentType,
    workMode: parsedDetails.workMode,
    experienceLevel: parsedDetails.experienceLevel,
    educationRequirement: parsedDetails.educationRequirement,
    salaryMin: parsedDetails.salaryMin,
    salaryMax: parsedDetails.salaryMax,
  };
  const createdAt = new Date();
  let deadlineAt = addCalendarMonth(createdAt);
  if (deadlineDate) {
    const deadlineCap = addCalendarMonth(createdAt);
    const maximumDate = deadlineCap.toISOString().slice(0, 10);
    if (deadlineDate <= createdAt.toISOString().slice(0, 10) || deadlineDate > maximumDate) {
      return badRequest("Choose a deadline after today and no later than one month from posting.");
    }
    deadlineAt = new Date(`${deadlineDate}T23:59:59.999Z`);
    if (deadlineAt > deadlineCap) deadlineAt = deadlineCap;
  }

  const employer = await prisma.user.findUnique({
    where: { id: user.id },
    select: { companyName: true },
  });
  if (!employer?.companyName) {
    return badRequest("Add a company name to your employer profile before posting a job.");
  }
  const companyName = employer.companyName;
  const plan = await prisma.employerPlan.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  });
  if (!isEmployerPlan(plan.plan)) throw new Error("Saved employer package is invalid.");
  let effectivePlan: EmployerPlanKey = plan.plan;
  if (effectivePlan !== "FREE" && (!plan.expiresAt || plan.expiresAt <= new Date())) {
    await prisma.employerPlan.update({
      where: { userId: user.id },
      data: { plan: "FREE", expiresAt: null },
    });
    effectivePlan = "FREE";
    await prisma.job.updateMany({
      where: { employerId: user.id },
      data: { featuredUntil: null },
    });
  }
  const packageDetails = EMPLOYER_PLANS[effectivePlan];
  const result = await prisma.$transaction(async (transaction) => {
    const [activeJobs, totalJobs] = await Promise.all([
      transaction.job.count({ where: { employerId: user.id, status: "ACTIVE" } }),
      transaction.job.count({ where: { employerId: user.id } }),
    ]);
    const jobPostsCreated = Math.max(plan.jobPostsCreated ?? 0, totalJobs);
    if (activeJobs >= packageDetails.activeJobLimit) {
      return { limitReached: "ACTIVE_JOB_LIMIT" as const };
    }
    if (
      packageDetails.totalJobPostLimit !== null &&
      jobPostsCreated >= packageDetails.totalJobPostLimit
    ) {
      return { limitReached: "TOTAL_JOB_POST_LIMIT" as const };
    }
    const job = await transaction.job.create({
      data: {
        ...jobData,
        salaryMin: salaryNegotiable ? null : jobData.salaryMin,
        salaryMax: salaryNegotiable ? null : jobData.salaryMax,
        tags: JSON.stringify(jobData.tags),
        employerId: user.id,
        companyName,
        benefits: jobData.benefits || null,
        experienceLevel: jobData.experienceLevel || null,
        educationRequirement: jobData.educationRequirement || null,
        featuredUntil: effectivePlan === "GROWTH" ? plan.expiresAt : null,
        createdAt,
        deadlineAt,
      },
    });
    await transaction.employerPlan.update({
      where: { userId: user.id },
      data: { jobPostsCreated: jobPostsCreated + 1 },
    });
    return { job };
  });
  if ("limitReached" in result) {
    const isPostLimit = result.limitReached === "TOTAL_JOB_POST_LIMIT";
    return NextResponse.json({
      error: isPostLimit
        ? `Your Free package includes ${packageDetails.totalJobPostLimit} total job posts. Choose a paid package to post more.`
        : `Your ${packageDetails.name} package allows ${packageDetails.activeJobLimit} active job${packageDetails.activeJobLimit === 1 ? "" : "s"}. Close an active job before posting another.`,
      code: result.limitReached,
    }, { status: 409 });
  }
  const followerLookup = await Promise.allSettled([prisma.companyFollow.findMany({
    where: { employerId: user.id },
    select: { userId: true },
  })]);
  if (followerLookup[0].status === "rejected") {
    console.error("Could not load company followers after a job was posted.", followerLookup[0].reason);
  } else {
    const deliveries = await Promise.allSettled(followerLookup[0].value.map(async ({ userId }) => {
      const notification = {
        title: "A company you follow posted a job",
        message: `${companyName} is hiring for ${result.job.title}.`,
        href: `/jobs/${result.job.id}`,
      };
      await prisma.notification.create({ data: { userId, ...notification } });
      await attemptUserNotificationDelivery(userId, notification);
    }));
    for (const delivery of deliveries) {
      if (delivery.status === "rejected") {
        console.error("Could not notify a company follower about a new job.", delivery.reason);
      }
    }
  }
  return NextResponse.json({ job: toPublicJob(result.job) }, { status: 201 });
}
