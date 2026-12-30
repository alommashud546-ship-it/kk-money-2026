export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const apiKey = (process.env.BREVO_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("BREVO_API_KEY missing on Vercel.");
  }

  const endpoint = "https://api.brevo.com/v3/smtp/email";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "KK MONEY", email: "kkmoney246@gmail.com" },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Email failed (${res.status}): ${errText}`);
  }
}
