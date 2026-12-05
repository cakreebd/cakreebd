import { NextResponse } from "next/server";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { parsePortfolioRecord, portfolioSchema } from "@/lib/portfolio";

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const portfolio = await prisma.candidatePortfolio.findUnique({ where: { userId: user.id } });
  return NextResponse.json({ portfolio: portfolio ? parsePortfolioRecord(portfolio) : null });
}

export async function PUT(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = portfolioSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Check the portfolio fields, links, and project details.");
  if (
    parsed.data.website && !/^https?:\/\//i.test(parsed.data.website) ||
    parsed.data.links.some((link) => !/^https?:\/\//i.test(link.url)) ||
    parsed.data.projects.some((project) => project.url && !/^https?:\/\//i.test(project.url))
  ) {
    return badRequest("Portfolio links must use http:// or https://.");
  }

  try {
    const portfolio = await prisma.candidatePortfolio.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        slug: parsed.data.slug,
        headline: parsed.data.headline,
        summary: parsed.data.summary,
        website: parsed.data.website,
        links: JSON.stringify(parsed.data.links),
        projects: JSON.stringify(parsed.data.projects),
        isPublic: parsed.data.isPublic,
      },
      update: {
        slug: parsed.data.slug,
        headline: parsed.data.headline,
        summary: parsed.data.summary,
        website: parsed.data.website,
        links: JSON.stringify(parsed.data.links),
        projects: JSON.stringify(parsed.data.projects),
        isPublic: parsed.data.isPublic,
      },
    });
    return NextResponse.json({ portfolio: parsePortfolioRecord(portfolio) });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ error: "That portfolio URL is already in use." }, { status: 409 });
    }
    throw error;
  }
}
