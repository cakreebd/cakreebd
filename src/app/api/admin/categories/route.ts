import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUserFromRequest, unauthorizedResponse } from "@/lib/auth";
import { badRequest, readJson } from "@/lib/http";
import { jobCategorySlug } from "@/lib/job-categories";
import { getAllJobCategories } from "@/lib/job-category-store";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  return NextResponse.json({ categories: await getAllJobCategories() });
}

export async function POST(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = z.object({ name: z.string().trim().min(2).max(80) }).safeParse(body.data);
  if (!parsed.success) return badRequest("Enter a category name between 2 and 80 characters.");

  const categories = await prisma.jobCategory.findMany({ select: { name: true } });
  if (categories.some((category) => category.name.toLocaleLowerCase() === parsed.data.name.toLocaleLowerCase())) {
    return NextResponse.json({ error: "A category with this name already exists." }, { status: 409 });
  }
  if (categories.some((category) => jobCategorySlug(category.name) === jobCategorySlug(parsed.data.name))) {
    return NextResponse.json({ error: "Another category already uses the same category URL." }, { status: 409 });
  }

  const category = await prisma.jobCategory.create({ data: { name: parsed.data.name } });
  return NextResponse.json({ category }, { status: 201 });
}
