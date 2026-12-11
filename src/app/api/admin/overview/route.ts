import { NextResponse } from "next/server";
import {
  currentUserFromRequest,
  unauthorizedResponse,
} from "@/lib/auth";
import { expireJobs } from "@/lib/featured-jobs";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  await expireJobs();

  const employerId = new URL(request.url).searchParams.get("employerId");
  const [employers, jobSeekers, jobs, reviews, verifications, counts] = await Promise.all([
    prisma.user.findMany({
      where: { role: "EMPLOYER" },
      select: {
        id: true,
        name: true,
        email: true,
        companyName: true,
        createdAt: true,
        _count: { select: { jobs: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.user.findMany({
      where: { role: "JOB_SEEKER" },
      select: { id: true, name: true, email: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.job.findMany({
      where: employerId ? { employerId } : undefined,
      select: {
        id: true,
        title: true,
        companyName: true,
        status: true,
        createdAt: true,
        employer: { select: { id: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: employerId ? 500 : 100,
    }),
    prisma.companyReview.findMany({
      where: { status: "PENDING" },
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        createdAt: true,
        author: { select: { name: true, email: true } },
        company: { select: { companyName: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
    prisma.companyVerification.findMany({
      where: { status: "PENDING" },
      select: {
        id: true,
        legalCompanyName: true,
        registrationAuthority: true,
        registrationNumber: true,
        submittedAt: true,
        employer: {
          select: {
            id: true,
            email: true,
            companyName: true,
            website: true,
          },
        },
      },
      orderBy: { submittedAt: "asc" },
      take: 100,
    }),
    Promise.all([
      prisma.user.count({ where: { role: "EMPLOYER" } }),
      prisma.user.count({ where: { role: "JOB_SEEKER" } }),
      prisma.job.count(),
      prisma.job.count({ where: { status: "ACTIVE" } }),
      prisma.companyReview.count({ where: { status: "PENDING" } }),
      prisma.companyVerification.count({ where: { status: "PENDING" } }),
      prisma.jobReport.count({ where: { status: "PENDING" } }),
    ]),
  ]);

  return NextResponse.json({
    employers,
    jobSeekers,
    jobs,
    pendingReviews: reviews,
    pendingVerifications: verifications,
    counts: {
      employers: counts[0],
      jobSeekers: counts[1],
      jobs: counts[2],
      activeJobs: counts[3],
      pendingReviews: counts[4],
      pendingVerifications: counts[5],
      pendingReports: counts[6],
    },
  });
}
