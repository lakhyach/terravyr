import sgMail from "@sendgrid/mail";
import { InfrastructureError, getEnv } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

export async function sendEmail(message: EmailMessage) {
  const apiKey = getEnv("SENDGRID_API_KEY");
  const from = getEnv("SMTP_FROM") || getEnv("EMAIL_FROM");
  const replyTo = message.replyTo || getEnv("SMTP_REPLY_TO");

  if (!apiKey || !from) {
    throw new InfrastructureError("Transactional email", [
      ...(!apiKey ? ["SENDGRID_API_KEY"] : []),
      ...(!from ? ["SMTP_FROM"] : []),
    ]);
  }

  sgMail.setApiKey(apiKey);

  await sgMail.send({
    to: message.to,
    from,
    subject: message.subject,
    text: message.text,
    html: message.html,
    replyTo,
  });
}
