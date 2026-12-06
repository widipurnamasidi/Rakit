import { Request, Response } from "express";
import mongoose from "mongoose";
import UserModel, {
  userCreateDTO,
  userStatusDTO,
  userUpdateDTO,
} from "../models/user.model";
import { IReqUser } from "../middlewares/auth";
import { buildUserPayload } from "../services/payloads";
import { hashPassword } from "../utils/password";
import response from "../utils/response";
import { generateActivationToken } from "../utils/jwt";
import { env } from "../utils/env";
import { sendActivationEmail } from "../utils/mailer";

const isDuplicate = (e: any) => e?.code === 11000;

const sendUserActivationEmail = async (userId: string, email: string) => {
  const activationToken = generateActivationToken({
    id: userId,
    type: "activation",
  });
  const activationUrl = new URL("/auth/activate", env.CLIENT_HOST);
  activationUrl.searchParams.set("token", activationToken);
  await sendActivationEmail(email, activationUrl.toString());
};

export default {
  async findAll(req: Request, res: Response) {
    try {
      const { limit = 10, page = 1, search, role } = req.query as any;
      const q: any = {};

      if (role === "admin" || role === "technician") q.role = role;
      if (search) {
        q.$or = [
          {
            name: new RegExp(
              String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
              "i",
            ),
          },
          {
            email: new RegExp(
              String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
              "i",
            ),
          },
        ];
      }

      const lim = Math.min(Math.max(+limit || 10, 1), 100);
      const pg = Math.max(+page || 1, 1);

      const [users, total] = await Promise.all([
        UserModel.find(q)
          .select("+password")
          .sort({ createdAt: -1 })
          .skip((pg - 1) * lim)
          .limit(lim)
          .lean(),
        UserModel.countDocuments(q),
      ]);

      const data = users.map(({ password, ...user }) => ({
        ...user,
        hasPassword: Boolean(password),
      }));

      response.pagination(
        res,
        data,
        { total, current: pg, totalPages: Math.ceil(total / lim) },
        "success find users",
      );
    } catch (error) {
      response.error(res, error, "failed to find users");
    }
  },

  async create(req: Request, res: Response) {
    try {
      const valid = await userCreateDTO.validate(buildUserPayload(req.body), {
        abortEarly: false,
      });

      const user = await UserModel.create({
        name: valid.name,
        email: valid.email,
        role: valid.role,
        isActive: false,
      });

      let activationEmailSent = false;
      try {
        await sendUserActivationEmail(user._id.toString(), user.email);
        activationEmailSent = true;
      } catch (mailError) {
        console.error(
          "Gagal mengirim email SMTP, namun user berhasil disimpan:",
          mailError,
        );
      }

      response.created(
        res,
        { ...user.toObject(), password: undefined },
        activationEmailSent
          ? "success create user. Activation email sent."
          : "user created, but activation email could not be sent.",
      );
    } catch (error) {
      if (isDuplicate(error)) {
        return response.conflict(res, "email already used", {
          email: "Email sudah dipakai",
        });
      }
      response.error(res, error, "failed to create user");
    }
  },

  async resendActivation(req: Request, res: Response) {
    try {
      const user = await UserModel.findById(req.params.id).select("+password");
      if (!user) return response.notFound(res, "user not found");
      if (user.isActive || user.password)
        return response.conflict(res, "account is not pending activation");

      await sendUserActivationEmail(user._id.toString(), user.email);
      return response.success(res, null, "Activation email sent.");
    } catch (error) {
      return response.error(res, error, "failed to send activation email");
    }
  },

  async updateStatus(req: Request, res: Response) {
    if (!mongoose.isValidObjectId(req.params.id))
      return response.notFound(res, "user not found");

    try {
      const { isActive } = await userStatusDTO.validate(req.body ?? {}, {
        abortEarly: false,
      });
      const user = await UserModel.findById(req.params.id).select("+password");
      if (!user) return response.notFound(res, "user not found");
      if (user.role !== "technician")
        return response.conflict(res, "admin account status cannot be changed");
      if (isActive && !user.password)
        return response.conflict(
          res,
          "pending activation accounts cannot be activated manually",
        );

      user.isActive = isActive;
      await user.save();

      return response.success(
        res,
        { isActive: user.isActive },
        user.isActive ? "user activated" : "user deactivated",
      );
    } catch (error) {
      return response.error(res, error, "failed to update user status");
    }
  },

  async update(req: Request, res: Response) {
    try {
      const reqUser = req as IReqUser; // Casting untuk mengekstrak ID pengguna yang sedang login
      const { id } = req.params;
      const valid: any = await userUpdateDTO.validate(
        buildUserPayload(req.body),
        { abortEarly: false },
      );

      if (
        id === reqUser.user?.id &&
        (valid.role === "technician" || valid.isActive === false)
      ) {
        return response.conflict(
          res,
          "you cannot demote or deactivate yourself",
        );
      }

      if (valid.password) valid.password = hashPassword(valid.password);
      const user = await UserModel.findByIdAndUpdate(id, valid, { new: true });

      if (!user) return response.notFound(res, "user not found");
      response.success(res, user, "success update user");
    } catch (error) {
      if (isDuplicate(error)) {
        return response.conflict(res, "email already used", {
          email: "Email sudah dipakai",
        });
      }
      if ((error as any)?.name === "CastError")
        return response.notFound(res, "user not found");
      response.error(res, error, "failed to update user");
    }
  },
};
