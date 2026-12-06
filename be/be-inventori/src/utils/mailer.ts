import "dotenv/config";
import nodemailer from "nodemailer";

const smtpHost = process.env.SMTP_HOST || "smtp-relay.brevo.com";
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpUser = process.env.SMTP_USER;
const smtpPassword = process.env.SMTP_PASSWORD;
const smtpFrom = process.env.SMTP_FROM || smtpUser;

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpPort === 465,
  auth:
    smtpUser && smtpPassword
      ? {
          user: smtpUser,
          pass: smtpPassword,
        }
      : undefined,
});

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const assertSmtpConfigured = () => {
  if (!smtpUser || !smtpPassword) {
    throw new Error("Konfigurasi SMTP_USER atau SMTP_PASSWORD belum diset");
  }
  if (!smtpFrom) {
    throw new Error("Konfigurasi pengirim SMTP belum diset");
  }
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("Konfigurasi SMTP_PORT tidak valid");
  }
};

export const sendActivationEmail = async (
  toEmail: string,
  activationLink: string,
) => {
  assertSmtpConfigured();

  const safeActivationLink = escapeHtml(activationLink);

  const mailOptions = {
    from: smtpFrom,
    to: toEmail,
    subject: "Aktivasi Akun Teknisi RAKIT",
    text: `Aktifkan akun RAKIT Anda melalui tautan berikut: ${activationLink}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Selamat datang di RAKIT!</h2>
        <p>Akun teknisi Anda telah didaftarkan oleh Admin. Silakan aktifkan akun Anda:</p>
        <a href="${safeActivationLink}" style="display: inline-block; padding: 10px 20px; background-color: #22c55e; color: white; text-decoration: none; border-radius: 5px; margin: 15px 0;">Aktifkan Akun Saya</a>
        <p>Atau salin tautan berikut: <a href="${safeActivationLink}">${safeActivationLink}</a></p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

export const sendAccountActivatedEmail = async (
  toEmail: string,
  userName: string,
  userEmail: string,
) => {
  assertSmtpConfigured();

  const safeUserName = escapeHtml(userName);
  const safeUserEmail = escapeHtml(userEmail);
  await transporter.sendMail({
    from: smtpFrom,
    to: toEmail,
    subject: "Akun teknisi RAKIT telah aktif",
    text: `Akun teknisi ${userName} (${userEmail}) telah berhasil diaktifkan.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Akun teknisi telah aktif</h2>
        <p>Akun <strong>${safeUserName}</strong> (${safeUserEmail}) berhasil diaktifkan di RAKIT.</p>
      </div>
    `,
  });
};
