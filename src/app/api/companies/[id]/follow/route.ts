import { NextResponse } from "next/server";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { notFound } from "@/lib/http";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const { id } = await params;
  if (id === user.id) return roleRequiredResponse();
  const company = await prisma.user.findFirst({
    where: { id, role: "EMPLOYER", companyName: { not: null }, isActive: true },
    select: { id: true },
  });
  if (!company) return notFound("Company not found.");

  await prisma.companyFollow.upsert({
    where: { userId_employerId: { userId: user.id, employerId: company.id } },
    create: { userId: user.id, employerId: company.id },
    update: {},
  });
  return NextResponse.json({ following: true });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const { id } = await params;
  await prisma.companyFollow.deleteMany({
    where: { userId: user.id, employerId: id },
  });
  return NextResponse.json({ following: false });
}
