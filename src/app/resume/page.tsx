import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import ResumeBuilder from "@/components/resume-builder";
import SiteHeader from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Resume Builder",
  robots: { index: false, follow: false },
};

export default function ResumePage() {
  return <Suspense fallback={<main className="route-loading" aria-label="Loading resume builder" />}><ResumeContent /></Suspense>;
}

async function ResumeContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "JOB_SEEKER") redirect("/dashboard");
  const [profile, storedResumes] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { name: true, email: true, phone: true, location: true, headline: true, skills: true },
    }),
    prisma.candidateResume.findMany({
      where: { userId: user.id },
      include: { sections: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "asc" }],
    }),
  ]);
  let resumes = storedResumes;
  if (resumes.length === 0) {
    resumes = [await prisma.candidateResume.create({
        data: { userId: user.id, title: "My Resume", isDefault: true },
        include: { sections: true },
      })];
  } else if (!resumes.some((resume) => resume.isDefault)) {
    await prisma.candidateResume.update({
      where: { id: resumes[0].id },
      data: { isDefault: true },
    });
    resumes = resumes.map((resume, index) => index === 0 ? { ...resume, isDefault: true } : resume);
  }
  let skills: string[];
  try {
    const parsed: unknown = JSON.parse(profile.skills);
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
      throw new Error("Resume skills have an invalid format.");
    }
    skills = parsed;
  } catch (error) {
    throw new Error("Could not load profile skills for the resume.", { cause: error });
  }
  return (
    <>
      <SiteHeader user={user} />
    <ResumeBuilder
      profile={{ ...profile, skills }}
      initialResumes={resumes.map((resume) => ({
        id: resume.id,
        title: resume.title ?? "My Resume",
        template: parseResumeTemplate(resume.template ?? "classic"),
        isDefault: resume.isDefault ?? false,
        summary: resume.summary,
        targetRole: resume.targetRole,
        sections: resume.sections.map(({ kind, title, organization, startDate, endDate, description }) => ({
          kind: parseResumeSectionKind(kind),
          title,
          organization,
          startDate,
          endDate,
          description,
        })),
      }))}
    />
    </>
  );
}

function parseResumeSectionKind(value: string): "WORK" | "EDUCATION" | "CERTIFICATION" | "OTHER" {
  if (value === "WORK" || value === "EDUCATION" || value === "CERTIFICATION" || value === "OTHER") {
    return value;
  }
  throw new Error("Saved resume section has an unsupported type.");
}

function parseResumeTemplate(value: string): "classic" | "modern" | "compact" {
  if (value === "classic" || value === "modern" || value === "compact") return value;
  throw new Error("Saved resume template is unsupported.");
}
