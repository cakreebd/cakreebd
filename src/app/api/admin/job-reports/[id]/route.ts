import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUserFromRequest, unauthorizedResponse } from "@/lib/auth";
import { badRequest, notFound, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const reviewSchema = z.object({
  decision: z.enum(["UPHELD", "DISMISSED"]),
  adminNote: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!id || id.length > 30) return notFound("Job report not found.");
  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = reviewSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a report decision and check the admin note.");

  const report = await prisma.jobReport.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      jobId: true,
      job: { select: { title: true, employerId: true, status: true } },
    },
  });
  if (!report) return notFound("Job report not found.");
  if (report.status !== "PENDING") {
    return NextResponse.json({ error: "This report has already been reviewed." }, { status: 409 });
  }

  const updated = await prisma.$transaction(async (transaction) => {
    const changed = await transaction.jobReport.updateMany({
      where: { id: report.id, status: "PENDING" },
      data: {
        status: parsed.data.decision,
        adminNote: parsed.data.adminNote || null,
        reviewedAt: new Date(),
      },
    });
    if (changed.count === 0) return false;
    if (parsed.data.decision === "UPHELD" && report.job.status === "ACTIVE") {
      await transaction.job.update({
        where: { id: report.jobId },
        data: { status: "CLOSED" },
      });
      await transaction.notification.create({
        data: {
          userId: report.job.employerId,
          title: "Job listing paused for review",
          message: `Your listing "${report.job.title}" was paused after an admin review. Contact Cakree support if you have questions.`,
          href: "/dashboard/jobs",
        },
      });
    }
    return true;
  });
  if (!updated) {
    return NextResponse.json({ error: "This report has already been reviewed." }, { status: 409 });
  }

  return NextResponse.json({
    status: parsed.data.decision,
    jobStatus: parsed.data.decision === "UPHELD" && report.job.status === "ACTIVE"
      ? "CLOSED"
      : report.job.status,
  });
}
