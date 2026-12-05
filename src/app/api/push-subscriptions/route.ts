import { NextResponse } from "next/server";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => value.startsWith("https://")),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(10).max(100),
  }),
});

export async function POST(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = subscriptionSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("The browser push subscription is invalid.");

  await prisma.webPushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    create: {
      userId: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
    update: {
      userId: user.id,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
  });
  return NextResponse.json({ subscribed: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = z.object({ endpoint: z.string().url().max(2048) }).safeParse(body.data);
  if (!parsed.success) return badRequest("The browser push endpoint is invalid.");
  await prisma.webPushSubscription.deleteMany({
    where: { userId: user.id, endpoint: parsed.data.endpoint },
  });
  return NextResponse.json({ subscribed: false });
}

export async function GET(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();
  const count = await prisma.webPushSubscription.count({ where: { userId: user.id } });
  return NextResponse.json({ subscribed: count > 0 });
}
