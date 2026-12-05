import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { sendSms } from "@/lib/twilio";

export type UserNotification = {
  title: string;
  message: string;
  href?: string | null;
};

export async function attemptUserNotificationDelivery(userId: string, notification: UserNotification) {
  const result = await Promise.allSettled([deliverUserNotification(userId, notification)]);
  if (result[0].status === "rejected") {
    console.error("Could not deliver a user notification.", result[0].reason);
    return false;
  }
  return result[0].value;
}

export async function deliverUserNotification(userId: string, notification: UserNotification): Promise<boolean> {
  const [user, subscriptions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        phone: true,
        phoneVerifiedAt: true,
        smsNotifications: true,
      },
    }),
    prisma.webPushSubscription.findMany({
      where: { userId },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    }),
  ]);
  if (!user) throw new Error("Cannot deliver a notification to a missing user.");

  let delivered = true;
  if (user.smsNotifications && user.phone && user.phoneVerifiedAt) {
    delivered = await sendSms(user.phone, `${notification.title}: ${notification.message}`) && delivered;
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (subscriptions.length > 0 && (!publicKey || !privateKey)) {
    console.error("Web Push delivery is unavailable: VAPID keys are not configured.");
    return false;
  }
  if (subscriptions.length === 0 || !publicKey || !privateKey) return delivered;

  setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:admin@cakree.com",
    publicKey,
    privateKey,
  );
  const payload = JSON.stringify({
    title: notification.title,
    body: notification.message,
    href: notification.href ?? "/dashboard/notifications",
  });
  const results = await Promise.allSettled(subscriptions.map(async (subscription) => {
    try {
      await sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, payload);
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? error.statusCode
        : null;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.webPushSubscription.delete({ where: { id: subscription.id } });
        return;
      }
      throw error;
    }
  }));
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Web Push notification delivery failed.", result.reason);
      delivered = false;
    }
  }
  return delivered;
}
