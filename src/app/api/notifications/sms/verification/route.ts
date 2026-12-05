import { NextResponse } from "next/server";
import { z } from "zod";
import {
  currentUserFromRequest,
  roleRequiredResponse,
  unauthorizedResponse,
} from "@/lib/auth";
import { badRequest, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { checkPhoneVerification, requestPhoneVerification } from "@/lib/twilio";

const verificationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send") }),
  z.object({ action: z.literal("verify"), code: z.string().trim().min(4).max(10) }),
]);

export async function POST(request: Request) {
  const user = await currentUserFromRequest(request);
  if (!user) return unauthorizedResponse();
  if (user.role !== "JOB_SEEKER") return roleRequiredResponse();

  const body = await readJson(request);
  if (body.response) return body.response;
  const parsed = verificationSchema.safeParse(body.data);
  if (!parsed.success) return badRequest("Choose a verification action and enter the SMS code.");
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { phone: true, phoneVerifiedAt: true, smsVerificationSentAt: true },
  });
  if (!profile.phone || !/^\+[1-9]\d{7,14}$/.test(profile.phone)) {
    return badRequest("Save your phone number in international format, such as +8801XXXXXXXXX.");
  }
  if (parsed.data.action === "send") {
    if (profile.phoneVerifiedAt) {
      return NextResponse.json({ error: "This phone number is already verified." }, { status: 409 });
    }
    if (
      profile.smsVerificationSentAt &&
      Date.now() - profile.smsVerificationSentAt.getTime() < 60_000
    ) {
      return NextResponse.json({ error: "Wait one minute before requesting another code." }, { status: 429 });
    }
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_VERIFY_SERVICE_SID) {
      return NextResponse.json({ error: "SMS verification is not configured yet." }, { status: 503 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { smsVerificationSentAt: new Date() },
    });
    const sent = await requestPhoneVerification(profile.phone);
    if (!sent) return NextResponse.json({ error: "The verification code could not be sent. Please try again later." }, { status: 502 });
    return NextResponse.json({ sent: true });
  }

  if (!profile.smsVerificationSentAt || profile.phoneVerifiedAt) {
    return badRequest("Request a new verification code before submitting one.");
  }
  if (
    !process.env.TWILIO_ACCOUNT_SID ||
    !process.env.TWILIO_AUTH_TOKEN ||
    !process.env.TWILIO_VERIFY_SERVICE_SID
  ) {
    return NextResponse.json({ error: "SMS verification is not configured yet." }, { status: 503 });
  }
  const approved = await checkPhoneVerification(profile.phone, parsed.data.code);
  if (approved === null) {
    return NextResponse.json({ error: "The verification service is temporarily unavailable." }, { status: 502 });
  }
  if (!approved) return NextResponse.json({ error: "That verification code is not valid." }, { status: 400 });
  const verifiedAt = new Date();
  await prisma.user.update({
    where: { id: user.id },
    data: { phoneVerifiedAt: verifiedAt },
  });
  return NextResponse.json({ verified: true, phoneVerifiedAt: verifiedAt.toISOString() });
}
