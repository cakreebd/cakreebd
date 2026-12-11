import { NextResponse } from "next/server";
import { currentUserFromRequest, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  const statusValue = new URL(request.url).searchParams.get("status") ?? "PENDING";
  const status = ["PENDING", "UPHELD", "DISMISSED", "ALL"].includes(statusValue)
    ? statusValue
    : "PENDING";
  const reports = await prisma.jobReport.findMany({
    where: status === "ALL" ? undefined : { status },
    include: {
      job: {
        select: {
          id: true,
          title: true,
          companyName: true,
          status: true,
          employer: { select: { id: true, name: true, email: true } },
        },
      },
      reporter: { select: { name: true, email: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 200,
  });
  return NextResponse.json({ reports });
}
