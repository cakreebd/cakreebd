import { NextResponse } from "next/server";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, notFound, readJson } from "@/lib/http";
import { isDemoCompany } from "@/lib/demo-content";
import { isValidJobId } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const reportSchema = z.object({
  reason: z.enum(["SCAM", "MISLEADING", "DISCRIMINATORY", "EXPIRED", "OTHER"]),
  details: z.string().trim().max(1200).optional(),
});

export async function POST(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const { id } = await params;
  if (!isValidJobId(id)) return notFound("Job not found.");
  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = reportSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a reason and check the report details.");

  const job = await prisma.job.findFirst({
    where: { id, status: "ACTIVE" },
    select: { id: true, companyName: true },
  });
  if (!job || isDemoCompany(job.companyName)) return notFound("This job cannot be reported.");

  const recentReportCount = await prisma.jobReport.count({
    where: {
      reporterId: user.id,
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });
  if (recentReportCount >= 5) {
    return NextResponse.json({ error: "You’ve reached the daily report limit. Please try again later." }, { status: 429 });
  }

  const existing = await prisma.jobReport.findUnique({
    where: { jobId_reporterId: { jobId: job.id, reporterId: user.id } },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "You have already reported this listing." }, { status: 409 });
  }

  try {
    const report = await prisma.jobReport.create({
      data: {
        jobId: job.id,
        reporterId: user.id,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
      },
      select: { id: true, status: true, createdAt: true },
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ error: "You have already reported this listing." }, { status: 409 });
    }
    throw error;
  }
}
