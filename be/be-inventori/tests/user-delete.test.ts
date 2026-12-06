import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("mongoose", () => ({
  default: {
    isValidObjectId: vi.fn(),
    startSession: vi.fn(),
  },
}));
vi.mock("../src/models/user.model", () => ({
  default: { findById: vi.fn(), deleteOne: vi.fn() },
  userCreateDTO: { validate: vi.fn() },
  userUpdateDTO: { validate: vi.fn() },
}));
vi.mock("../src/models/loan.model", () => ({
  default: { countDocuments: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("../src/models/location-log.model", () => ({
  default: { deleteMany: vi.fn() },
}));
vi.mock("../src/models/login-attempt.model", () => ({
  default: { deleteOne: vi.fn() },
}));
vi.mock("../src/utils/jwt", () => ({
  generateActivationToken: vi.fn(),
}));
vi.mock("../src/utils/env", () => ({
  env: { CLIENT_HOST: "https://rakit.example" },
}));
vi.mock("../src/utils/mailer", () => ({
  sendActivationEmail: vi.fn(),
}));

import mongoose from "mongoose";
import userController from "../src/controllers/user.controller";
import UserModel from "../src/models/user.model";
import LoanModel from "../src/models/loan.model";
import LocationLogModel from "../src/models/location-log.model";
import LoginAttemptModel from "../src/models/login-attempt.model";

const mockedIsValidObjectId = vi.mocked(mongoose.isValidObjectId);
const mockedStartSession = vi.mocked(mongoose.startSession);
const mockedFindById = vi.mocked(UserModel.findById);
const mockedUserDelete = vi.mocked(UserModel.deleteOne);
const mockedOpenLoanCount = vi.mocked(LoanModel.countDocuments);
const mockedLoanDelete = vi.mocked(LoanModel.deleteMany);
const mockedLocationDelete = vi.mocked(LocationLogModel.deleteMany);
const mockedLoginAttemptDelete = vi.mocked(LoginAttemptModel.deleteOne);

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

function queryResult<T>(value: T) {
  return { session: vi.fn().mockResolvedValue(value) };
}

describe("remove user", () => {
  let session: {
    withTransaction: ReturnType<typeof vi.fn>;
    endSession: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    session = {
      withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    mockedIsValidObjectId.mockReturnValue(true);
    mockedStartSession.mockResolvedValue(session as never);
  });

  it("deletes a technician and all associated data atomically", async () => {
    const userId = "507f1f77bcf86cd799439011";
    mockedFindById.mockReturnValue(
      queryResult({
        _id: userId,
        email: "tech@example.com",
        role: "technician",
      }) as never,
    );
    mockedOpenLoanCount.mockReturnValue(queryResult(0) as never);
    mockedLoanDelete.mockReturnValue(queryResult({ deletedCount: 2 }) as never);
    mockedLocationDelete.mockReturnValue(
      queryResult({ deletedCount: 3 }) as never,
    );
    mockedLoginAttemptDelete.mockReturnValue(
      queryResult({ deletedCount: 1 }) as never,
    );
    mockedUserDelete.mockReturnValue(
      queryResult({ deletedCount: 1 }) as never,
    );
    const { res, result } = createResponse();

    await userController.remove(
      { params: { id: userId } } as never,
      res as never,
    );

    expect(mockedLoanDelete).toHaveBeenCalledWith({
      $or: [{ technician: userId }, { recordedBy: userId }],
    });
    expect(mockedLocationDelete).toHaveBeenCalledWith({
      technician: userId,
    });
    expect(mockedLoginAttemptDelete).toHaveBeenCalledWith({
      key: "tech@example.com",
    });
    expect(mockedUserDelete).toHaveBeenCalledWith({ _id: userId });
    expect(result.status).toBe(200);
    expect(session.endSession).toHaveBeenCalledOnce();
  });

  it("preserves administrator accounts", async () => {
    mockedFindById.mockReturnValue(
      queryResult({
        _id: "507f1f77bcf86cd799439011",
        role: "admin",
      }) as never,
    );
    const { res, result } = createResponse();

    await userController.remove(
      { params: { id: "507f1f77bcf86cd799439011" } } as never,
      res as never,
    );

    expect(mockedLoanDelete).not.toHaveBeenCalled();
    expect(mockedUserDelete).not.toHaveBeenCalled();
    expect(result.status).toBe(409);
  });

  it("blocks deletion while the user is associated with an open loan", async () => {
    mockedFindById.mockReturnValue(
      queryResult({
        _id: "507f1f77bcf86cd799439011",
        role: "technician",
      }) as never,
    );
    mockedOpenLoanCount.mockReturnValue(queryResult(1) as never);
    const { res, result } = createResponse();

    await userController.remove(
      { params: { id: "507f1f77bcf86cd799439011" } } as never,
      res as never,
    );

    expect(mockedLoanDelete).not.toHaveBeenCalled();
    expect(mockedUserDelete).not.toHaveBeenCalled();
    expect(result.status).toBe(409);
  });
});
