import pino from "pino";

export const logger = pino({
  name: "terravyr",
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "request.headers.authorization",
      "*.password",
      "*.passwordHash",
      "*.secret",
      "*.token",
      "*.apiKey",
      "*.OPENAI_API_KEY",
      "*.STRIPE_SECRET_KEY",
      "*.S3_SECRET_ACCESS_KEY",
    ],
    censor: "[redacted]",
  },
});
