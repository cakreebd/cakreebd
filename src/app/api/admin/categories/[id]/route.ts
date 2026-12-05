import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUserFromRequest, unauthorizedResponse } from "@/lib/auth";
import { badRequest, notFound, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = z.object({ active: z.boolean() }).safeParse(body.data);
  if (!parsed.success) return badRequest("Choose whether this category is active.");

  const { id } = await params;
  const result = await prisma.jobCategory.updateMany({
    where: { id },
    data: { active: parsed.data.active },
  });
  if (!result.count) return notFound("Job category not found.");

  return NextResponse.json({ active: parsed.data.active });
}
