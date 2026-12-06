import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("mongoose", () => ({
  default: {
    isValidObjectId: vi.fn(),
  },
}));
vi.mock("../src/models/user.model", () => ({
  default: {
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
  },
  userCreateDTO: { validate: vi.fn() },
  userStatusDTO: { validate: vi.fn() },
  userUpdateDTO: { validate: vi.fn() },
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
import UserModel, { userStatusDTO } from "../src/models/user.model";

const mockedIsValidObjectId = vi.mocked(mongoose.isValidObjectId);
const mockedFind = vi.mocked(UserModel.find);
const mockedCountDocuments = vi.mocked(UserModel.countDocuments);
const mockedFindById = vi.mocked(UserModel.findById);
const mockedStatusValidate = vi.mocked(userStatusDTO.validate);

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

describe("update user status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedIsValidObjectId.mockReturnValue(true);
    mockedStatusValidate.mockImplementation(async (body) => body as never);
  });

  it("deactivates a technician without deleting their data", async () => {
    const user = {
      role: "technician",
      isActive: true,
      password: "hashed-password",
      save: vi.fn().mockResolvedValue(undefined),
    };
    mockedFindById.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    } as never);
    const { res, result } = createResponse();

    await userController.updateStatus(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { isActive: false },
      } as never,
      res as never,
    );

    expect(user.isActive).toBe(false);
    expect(user.save).toHaveBeenCalledOnce();
    expect(result.status).toBe(200);
  });

  it("does not allow changing administrator status", async () => {
    const user = { role: "admin", isActive: true, save: vi.fn() };
    mockedFindById.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    } as never);
    const { res, result } = createResponse();

    await userController.updateStatus(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { isActive: false },
      } as never,
      res as never,
    );

    expect(user.save).not.toHaveBeenCalled();
    expect(result.status).toBe(409);
  });

  it("does not manually activate accounts pending email activation", async () => {
    const user = {
      role: "technician",
      isActive: false,
      password: undefined,
      save: vi.fn(),
    };
    mockedFindById.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    } as never);
    const { res, result } = createResponse();

    await userController.updateStatus(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { isActive: true },
      } as never,
      res as never,
    );

    expect(user.save).not.toHaveBeenCalled();
    expect(result.status).toBe(409);
  });

  it("allows reactivating a previously activated technician", async () => {
    const user = {
      role: "technician",
      isActive: false,
      password: "hashed-password",
      save: vi.fn().mockResolvedValue(undefined),
    };
    mockedFindById.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    } as never);
    const { res, result } = createResponse();

    await userController.updateStatus(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { isActive: true },
      } as never,
      res as never,
    );

    expect(user.isActive).toBe(true);
    expect(user.save).toHaveBeenCalledOnce();
    expect(result.status).toBe(200);
  });

  it("reports password presence without exposing password hashes", async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: "507f1f77bcf86cd799439011",
          name: "Technician",
          email: "tech@example.com",
          role: "technician",
          isActive: false,
          password: "hashed-password",
        },
      ]),
    };
    mockedFind.mockReturnValue(query as never);
    mockedCountDocuments.mockResolvedValue(1 as never);
    const { res, result } = createResponse();

    await userController.findAll({ query: {} } as never, res as never);

    expect(query.select).toHaveBeenCalledWith("+password");
    const data = (result.body as { data: Record<string, unknown>[] }).data;
    expect(data[0].hasPassword).toBe(true);
    expect(data[0]).not.toHaveProperty("password");
  });
});
