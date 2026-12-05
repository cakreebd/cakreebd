import { NextResponse } from "next/server";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, notFound, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const sectionSchema = z.object({
  kind: z.enum(["WORK", "EDUCATION", "CERTIFICATION", "OTHER"]),
  title: z.string().trim().min(2).max(140),
  organization: z.string().trim().max(140).nullable(),
  startDate: z.string().trim().max(30).nullable(),
  endDate: z.string().trim().max(30).nullable(),
  description: z.string().trim().max(3000).nullable(),
});

const resumeSchema = z.object({
  id: z.string().min(1).max(30),
  title: z.string().trim().min(2).max(80),
  template: z.enum(["classic", "modern", "compact"]),
  summary: z.string().trim().max(3000),
  targetRole: z.string().trim().max(140),
  sections: z.array(sectionSchema).max(25),
});

const createResumeSchema = z.object({
  title: z.string().trim().min(2).max(80),
  template: z.enum(["classic", "modern", "compact"]),
});

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  let resumes = await prisma.candidateResume.findMany({
    where: { userId: user.id },
    include: { sections: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "asc" }],
  });
  if (resumes.length === 0) {
    const resume = await prisma.candidateResume.create({
      data: { userId: user.id, title: "My Resume", isDefault: true },
      include: { sections: true },
    });
    resumes = [resume];
  } else if (!resumes.some((resume) => resume.isDefault)) {
    await prisma.candidateResume.update({
      where: { id: resumes[0].id },
      data: { isDefault: true },
    });
    resumes = resumes.map((resume, index) => index === 0 ? { ...resume, isDefault: true } : resume);
  }
  return NextResponse.json({ resumes: resumes.map(normalizeResume) });
}

export async function POST(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = createResumeSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Add a resume name and choose a supported template.");

  const existingCount = await prisma.candidateResume.count({ where: { userId: user.id } });
  const resume = await prisma.candidateResume.create({
    data: {
      userId: user.id,
      title: parsed.data.title,
      template: parsed.data.template,
      isDefault: existingCount === 0,
    },
    include: { sections: true },
  });
  return NextResponse.json({ resume }, { status: 201 });
}

export async function PUT(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = resumeSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Check resume details and keep to 25 sections or fewer.");
  const existing = await prisma.candidateResume.findFirst({
    where: { id: parsed.data.id, userId: user.id },
    select: { id: true },
  });
  if (!existing) return notFound("Resume not found.");

  const resume = await prisma.$transaction(async (transaction) => {
    const saved = await transaction.candidateResume.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        template: parsed.data.template,
        summary: parsed.data.summary,
        targetRole: parsed.data.targetRole,
      },
    });
    await transaction.resumeSection.deleteMany({ where: { resumeId: saved.id } });
    for (const [sortOrder, section] of parsed.data.sections.entries()) {
      await transaction.resumeSection.create({
        data: { ...section, resumeId: saved.id, sortOrder },
      });
    }
    return transaction.candidateResume.findUniqueOrThrow({
      where: { id: saved.id },
      include: { sections: { orderBy: { sortOrder: "asc" } } },
    });
  });
  return NextResponse.json({ resume });
}

export async function PATCH(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = z.object({ id: z.string().min(1).max(30) }).safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a resume to make the default.");
  const resume = await prisma.candidateResume.findFirst({
    where: { id: parsed.data.id, userId: user.id },
    select: { id: true },
  });
  if (!resume) return notFound("Resume not found.");

  await prisma.$transaction([
    prisma.candidateResume.updateMany({
      where: { userId: user.id, isDefault: true },
      data: { isDefault: false },
    }),
    prisma.candidateResume.update({
      where: { id: resume.id },
      data: { isDefault: true },
    }),
  ]);
  const resumes = await prisma.candidateResume.findMany({
    where: { userId: user.id },
    include: { sections: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "asc" }],
  });
  return NextResponse.json({ resumes: resumes.map(normalizeResume) });
}

export async function DELETE(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = z.object({ id: z.string().min(1).max(30) }).safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a resume to delete.");
  const target = await prisma.candidateResume.findFirst({
    where: { id: parsed.data.id, userId: user.id },
  });
  if (!target) return notFound("Resume not found.");
  const remaining = await prisma.candidateResume.findMany({
    where: { userId: user.id, id: { not: target.id } },
    orderBy: { updatedAt: "asc" },
    select: { id: true, isDefault: true },
  });
  if (remaining.length === 0) {
    return NextResponse.json({ error: "Keep at least one resume in your profile." }, { status: 409 });
  }
  await prisma.$transaction(async (transaction) => {
    if (target.isDefault || !remaining.some((resume) => resume.isDefault)) {
      await transaction.candidateResume.update({
        where: { id: remaining[0].id },
        data: { isDefault: true },
      });
    }
    await transaction.candidateResume.delete({ where: { id: target.id } });
  });
  return NextResponse.json({ deleted: true });
}

function normalizeResume<T extends { title: string | null; template: string | null; isDefault: boolean | null }>(resume: T) {
  return {
    ...resume,
    title: resume.title ?? "My Resume",
    template: resume.template ?? "classic",
    isDefault: resume.isDefault ?? false,
  };
}
