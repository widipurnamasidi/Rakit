import "dotenv/config";

export const env = {
  get PORT() { return Number(process.env.PORT || 3000); },
  get DATABASE_URL() { return process.env.DATABASE_URL || ""; },
  get SECRET() { return process.env.SECRET || ""; },
  get CLIENT_HOST() { return process.env.CLIENT_HOST || "http://localhost:3001"; },
  get ACTIVATE_USER_EMAIL() { return process.env.ACTIVATE_USER_EMAIL || ""; },
  get TELEGRAM_BOT_TOKEN() { return process.env.TELEGRAM_BOT_TOKEN || ""; },
  get TELEGRAM_CHAT_ID() { return process.env.TELEGRAM_CHAT_ID || ""; },
  get TELEGRAM_WEBHOOK_SECRET() { return process.env.TELEGRAM_WEBHOOK_SECRET || ""; },
  get OVERDUE_DAYS() { return Number(process.env.OVERDUE_DAYS || 7); },
  get LOCATION_STALE_HOURS() { return Number(process.env.LOCATION_STALE_HOURS || 6); },
};
