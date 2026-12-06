import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/models/user.model", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../src/utils/jwt", () => ({
  verifyActivationToken: vi.fn(),
}));
vi.mock("../src/utils/password", () => ({
  hashPassword: vi.fn(() => "hashed-password"),
}));
vi.mock("../src/utils/env", () => ({
  env: { ACTIVATE_USER_EMAIL: "admin@example.com" },
}));
vi.mock("../src/utils/mailer", () => ({
  sendAccountActivatedEmail: vi.fn(),
}));

import activationController from "../src/controllers/activation.controller";
import UserModel from "../src/models/user.model";
import { verifyActivationToken } from "../src/utils/jwt";
import { sendAccountActivatedEmail } from "../src/utils/mailer";

const mockedFindById = vi.mocked(UserModel.findById);
const mockedVerifyActivationToken = vi.mocked(verifyActivationToken);
const mockedSendAccountActivatedEmail = vi.mocked(sendAccountActivatedEmail);

const findUserResult = (user: unknown) => ({
  select: vi.fn().mockResolvedValue(user),
});

function createResponse() {
  const result: { status?: number; body?: unknown } = {};
  const res = {
    status(status: number) {
      result.status = status;
      return res;
    },
    json(body: unknown) {
      result.body = body;
      return res;
    },
  };
  return { res, result };
}

describe("activateUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses an activation token, activates the account, and notifies the admin", async () => {
    const user = {
      name: "Teknisi",
      email: "technician@example.com",
      password: undefined,
      isActive: false,
      save: vi.fn().mockResolvedValue(undefined),
    };
    mockedVerifyActivationToken.mockReturnValue({
      id: "user-1",
      type: "activation",
    });
    mockedFindById.mockReturnValue(findUserResult(user) as never);
    const { res, result } = createResponse();

    await activationController.activateUser(
      { body: { token: "activation-token", password: "new-password" } } as never,
      res as never,
    );

    expect(user.password).toBe("hashed-password");
    expect(user.isActive).toBe(true);
    expect(user.save).toHaveBeenCalledOnce();
    expect(mockedSendAccountActivatedEmail).toHaveBeenCalledWith(
      "admin@example.com",
      "Teknisi",
      "technician@example.com",
    );
    expect(result.status).toBe(200);
  });

  it("returns 400 for an expired activation token", async () => {
    const expiredTokenError = new Error("jwt expired");
    expiredTokenError.name = "TokenExpiredError";
    mockedVerifyActivationToken.mockImplementation(() => {
      throw expiredTokenError;
    });
    const { res, result } = createResponse();

    await activationController.activateUser(
      { body: { token: "expired-token", password: "new-password" } } as never,
      res as never,
    );

    expect(result.status).toBe(400);
    expect(mockedFindById).not.toHaveBeenCalled();
  });

  it("keeps the account active if admin notification delivery fails", async () => {
    const user = {
      name: "Teknisi",
      email: "technician@example.com",
      password: undefined,
      isActive: false,
      save: vi.fn().mockResolvedValue(undefined),
    };
    mockedVerifyActivationToken.mockReturnValue({
      id: "user-1",
      type: "activation",
    });
    mockedFindById.mockReturnValue(findUserResult(user) as never);
    mockedSendAccountActivatedEmail.mockRejectedValue(new Error("SMTP unavailable"));
    const { res, result } = createResponse();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await activationController.activateUser(
      { body: { token: "activation-token", password: "new-password" } } as never,
      res as never,
    );

    expect(user.isActive).toBe(true);
    expect(result.status).toBe(200);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("does not reactivate an account that already has a password", async () => {
    mockedVerifyActivationToken.mockReturnValue({
      id: "user-1",
      type: "activation",
    });
    mockedFindById.mockReturnValue(
      findUserResult({
        isActive: false,
        password: "existing-password-hash",
      }) as never,
    );
    const { res, result } = createResponse();

    await activationController.activateUser(
      { body: { token: "activation-token", password: "new-password" } } as never,
      res as never,
    );

    expect(result.status).toBe(409);
    expect(mockedSendAccountActivatedEmail).not.toHaveBeenCalled();
  });
});
