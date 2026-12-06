import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/models/user.model", () => ({
  default: { findById: vi.fn() },
  userCreateDTO: { validate: vi.fn() },
  userUpdateDTO: { validate: vi.fn() },
}));
vi.mock("../src/utils/jwt", () => ({
  generateActivationToken: vi.fn(() => "activation-token"),
}));
vi.mock("../src/utils/env", () => ({
  env: { CLIENT_HOST: "https://rakit.example" },
}));
vi.mock("../src/utils/mailer", () => ({
  sendActivationEmail: vi.fn(),
}));

import userController from "../src/controllers/user.controller";
import UserModel from "../src/models/user.model";
import { generateActivationToken } from "../src/utils/jwt";
import { sendActivationEmail } from "../src/utils/mailer";

const mockedFindById = vi.mocked(UserModel.findById);
const mockedGenerateActivationToken = vi.mocked(generateActivationToken);
const mockedSendActivationEmail = vi.mocked(sendActivationEmail);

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

describe("resendActivation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends a new activation link to an inactive user using the configured host", async () => {
    mockedFindById.mockReturnValue(findUserResult({
      _id: { toString: () => "user-1" },
      email: "technician@example.com",
      isActive: false,
      password: undefined,
    }) as never);
    mockedSendActivationEmail.mockResolvedValue(undefined);
    const { res, result } = createResponse();

    await userController.resendActivation(
      { params: { id: "user-1" } } as never,
      res as never,
    );

    expect(mockedGenerateActivationToken).toHaveBeenCalledWith({
      id: "user-1",
      type: "activation",
    });
    expect(mockedSendActivationEmail).toHaveBeenCalledWith(
      "technician@example.com",
      "https://rakit.example/auth/activate?token=activation-token",
    );
    expect(result.status).toBe(200);
  });

  it("does not resend an activation link to an active user", async () => {
    mockedFindById.mockReturnValue(findUserResult({
      isActive: true,
      password: "existing-password-hash",
    }) as never);
    const { res, result } = createResponse();

    await userController.resendActivation(
      { params: { id: "user-1" } } as never,
      res as never,
    );

    expect(mockedSendActivationEmail).not.toHaveBeenCalled();
    expect(result.status).toBe(409);
  });
});
