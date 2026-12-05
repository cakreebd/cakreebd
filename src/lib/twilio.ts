const twilioApiBase = "https://api.twilio.com/2010-04-01";

function twilioAuthorization() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!accountSid || !authToken) return null;
  return {
    accountSid,
    header: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
  };
}

export async function sendSms(to: string, message: string) {
  const credentials = twilioAuthorization();
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!credentials || !messagingServiceSid) {
    console.error("SMS delivery is unavailable: Twilio messaging configuration is incomplete.");
    return false;
  }
  let response: Response;
  try {
    response = await fetch(`${twilioApiBase}/Accounts/${credentials.accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: credentials.header,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: to,
        MessagingServiceSid: messagingServiceSid,
        Body: message.slice(0, 1500),
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Twilio SMS request failed.", error);
    return false;
  }
  if (!response.ok) {
    console.error(`Twilio SMS delivery failed with HTTP ${response.status}.`);
    return false;
  }
  return true;
}

export async function requestPhoneVerification(to: string) {
  const credentials = twilioAuthorization();
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!credentials || !serviceSid) {
    console.error("Phone verification is unavailable: Twilio Verify configuration is incomplete.");
    return false;
  }
  let response: Response;
  try {
    response = await fetch(
      `https://verify.twilio.com/v2/Services/${serviceSid}/Verifications`,
      {
        method: "POST",
        headers: {
          Authorization: credentials.header,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, Channel: "sms" }),
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch (error) {
    console.error("Twilio phone verification request failed.", error);
    return false;
  }
  if (!response.ok) {
    console.error(`Twilio phone verification request failed with HTTP ${response.status}.`);
    return false;
  }
  return true;
}

export async function checkPhoneVerification(to: string, code: string) {
  const credentials = twilioAuthorization();
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!credentials || !serviceSid) {
    console.error("Phone verification is unavailable: Twilio Verify configuration is incomplete.");
    return null;
  }
  let response: Response;
  try {
    response = await fetch(
      `https://verify.twilio.com/v2/Services/${serviceSid}/VerificationCheck`,
      {
        method: "POST",
        headers: {
          Authorization: credentials.header,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, Code: code }),
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch (error) {
    console.error("Twilio phone verification check failed.", error);
    return null;
  }
  if (!response.ok) {
    if (response.status === 404) return false;
    console.error(`Twilio phone verification check failed with HTTP ${response.status}.`);
    return null;
  }
  const result = await response.json() as { status?: string };
  return result.status === "approved";
}
