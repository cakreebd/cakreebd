import { NextResponse } from "next/server";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, notFound, readJson } from "@/lib/http";
import { isValidJobId, toPublicJob } from "@/lib/jobs";
import { expireJobs } from "@/lib/featured-jobs";
import { EMPLOYER_PLANS, isEmployerPlan, type EmployerPlanKey } from "@/lib/employer-plans";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

async function getJobId(params: RouteContext["params"]) {
  const { id } = await params;
  return isValidJobId(id) ? id : null;
}

export async function GET(_request: Request, { params }: RouteContext) {
  await expireJobs();
  const id = await getJobId(params);
  if (id === null) return notFound("Job not found.");
  const job = await prisma.job.findFirst({
    where: { id, status: "ACTIVE" },
    include: { employer: { select: { companyBio: true, website: true } } },
  });
  if (!job) return notFound("Job not found.");
  return NextResponse.json({
    job: { ...toPublicJob(job), companyBio: job.employer.companyBio, website: job.employer.website },
  });
}

const updateSchema = z.object({ status: z.enum(["ACTIVE", "CLOSED"]) });

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "EMPLOYER") return roleRequiredResponse();
  await expireJobs();
  const id = await getJobId(params);
  if (id === null) return notFound("Job not found.");

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = updateSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a valid job status.");

  const now = new Date();
  const existingJob = await prisma.job.findFirst({
    where: { id, employerId: user.id },
    select: { status: true, deadlineAt: true },
  });
  if (!existingJob) return notFound("Job not found in your employer account.");

  let featuredUntil: Date | null = null;
  if (parsed.data.status === "ACTIVE" && existingJob.deadlineAt <= now) {
    return NextResponse.json({
      error: "This job post has expired and cannot be reopened.",
      code: "JOB_EXPIRED",
    }, { status: 409 });
  }
  if (parsed.data.status === "ACTIVE" && existingJob.status !== "ACTIVE") {
    const plan = await prisma.employerPlan.findUnique({
      where: { userId: user.id },
      select: { plan: true, expiresAt: true },
    });
    if (plan && !isEmployerPlan(plan.plan)) {
      throw new Error("Saved employer package is invalid.");
    }
    const effectivePlan: EmployerPlanKey = plan &&
      isEmployerPlan(plan.plan) &&
      plan.expiresAt &&
      plan.expiresAt > now
      ? plan.plan
      : "FREE";
    const activeJobs = await prisma.job.count({
      where: { employerId: user.id, status: "ACTIVE" },
    });
    if (activeJobs >= EMPLOYER_PLANS[effectivePlan].activeJobLimit) {
      return NextResponse.json({
        error: `Your ${EMPLOYER_PLANS[effectivePlan].name} package allows ${EMPLOYER_PLANS[effectivePlan].activeJobLimit} active job${EMPLOYER_PLANS[effectivePlan].activeJobLimit === 1 ? "" : "s"}. Close an active job before reopening this one.`,
        code: "ACTIVE_JOB_LIMIT",
      }, { status: 409 });
    }
    if (effectivePlan === "GROWTH" && plan?.expiresAt && plan.expiresAt > now) {
      featuredUntil = plan.expiresAt;
    }
  }
  const result = await prisma.job.updateMany({
    where: {
      id,
      employerId: user.id,
      ...(parsed.data.status === "ACTIVE" ? { deadlineAt: { gt: now } } : {}),
    },
    data: {
      status: parsed.data.status,
      featuredUntil: parsed.data.status === "ACTIVE" ? featuredUntil : null,
    },
  });
  if (result.count === 0) return notFound("Job not found in your employer account.");
  const job = await prisma.job.findUniqueOrThrow({ where: { id } });
  return NextResponse.json({ job: toPublicJob(job) });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "EMPLOYER") return roleRequiredResponse();
  const id = await getJobId(params);
  if (id === null) return notFound("Job not found.");

  const result = await prisma.job.deleteMany({
    where: { id, employerId: user.id },
  });
  if (result.count === 0) return notFound("Job not found in your employer account.");
  return NextResponse.json({ success: true });
}
