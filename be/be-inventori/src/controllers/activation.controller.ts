import { Request, Response } from "express";
import UserModel from "../models/user.model";
import { verifyActivationToken } from "../utils/jwt";
import { hashPassword } from "../utils/password";
import response from "../utils/response";
import { env } from "../utils/env";
import { sendAccountActivatedEmail } from "../utils/mailer";

export default {
  async activateUser(req: Request, res: Response) {
    const { token, password } = req.body;
    if (typeof token !== "string" || !token || typeof password !== "string" || !password) {
      return response.badRequest(res, "Token dan password wajib diisi");
    }

    let decoded: ReturnType<typeof verifyActivationToken>;
    try {
      decoded = verifyActivationToken(token);
    } catch (error) {
      if (
        error instanceof Error &&
        (["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(
          error.name,
        ) ||
          error.message === "invalid activation token")
      ) {
        return response.badRequest(res, "Token kedaluwarsa atau tidak valid");
      }
      return response.error(res, error, "Gagal memverifikasi token aktivasi");
    }

    try {
      const user = await UserModel.findById(decoded.id).select("+password");
      if (!user) return response.notFound(res, "User tidak ditemukan");
      if (user.isActive || user.password)
        return response.conflict(res, "Akun sudah aktif sebelumnya");

      user.password = hashPassword(password);
      user.isActive = true;
      await user.save();

      const adminEmail = env.ACTIVATE_USER_EMAIL;
      if (adminEmail) {
        try {
          await sendAccountActivatedEmail(adminEmail, user.name, user.email);
        } catch (mailError) {
          console.error(
            "Akun berhasil diaktifkan, tetapi notifikasi email admin gagal:",
            mailError,
          );
        }
      } else {
        console.error(
          "Akun berhasil diaktifkan, tetapi ACTIVATE_USER_EMAIL belum dikonfigurasi.",
        );
      }

      return response.success(res, null, "Akun berhasil diaktifkan. Silakan login.");
    } catch (error) {
      return response.error(res, error, "Gagal mengaktifkan akun");
    }
  },
};
