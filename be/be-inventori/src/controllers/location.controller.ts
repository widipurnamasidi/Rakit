import { Response } from "express";
import { IReqUser } from "../middlewares/auth";
import LocationLogModel from "../models/location-log.model";
import LoanModel from "../models/loan.model";
import { latestPerTechnician, parseLocation, type LocationEntry } from "../services/location";
import response from "../utils/response";
import { env } from "../utils/env";

export async function recordLocation(
  technician: string,
  event: "borrow" | "return",
  location: unknown,
  equipment?: string,
) {
  const parsed = parseLocation(location);
  if (!parsed.ok) return;
  try {
    await LocationLogModel.create({
      technician,
      equipment: equipment ?? null,
      event,
      ...parsed.location,
      at: new Date(),
    });
  } catch (error) {
    console.error("failed to record location", error);
  }
}

export default {
  async checkin(req: IReqUser, res: Response) {
    try {
      const holding = await LoanModel.countDocuments({ technician: req.user!.id, returnedAt: null });
      if (holding === 0) return response.conflict(res, "tidak ada alat yang sedang dipinjam, lokasi tidak dicatat");
      const parsed = parseLocation(req.body);
      if (!parsed.ok) return response.badRequest(res, parsed.message, { location: parsed.message });
      const doc = await LocationLogModel.create({
        technician: req.user!.id,
        event: "checkin",
        ...parsed.location,
        at: new Date(),
      });
      response.created(res, { id: String(doc._id), at: doc.at }, "success checkin");
    } catch (error) {
      response.error(res, error, "failed to checkin");
    }
  },
  async list(req: IReqUser, res: Response) {
    try {
      const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
      const since = new Date(Date.now() - days * 86_400_000);
      const docs = await LocationLogModel.find({ at: { $gte: since } })
        .populate("technician", "name")
        .populate("equipment", "name serial")
        .sort({ at: -1 })
        .limit(5000)
        .lean();
      const history: LocationEntry[] = (docs as any[])
        .filter((doc) => doc.technician)
        .map((doc) => ({
          technicianId: String(doc.technician._id),
          technicianName: doc.technician.name ?? "-",
          event: doc.event,
          serial: doc.equipment?.serial,
          equipmentName: doc.equipment?.name,
          lat: doc.lat,
          lng: doc.lng,
          accuracy: doc.accuracy,
          at: doc.at,
        }));
      const open = await LoanModel.aggregate<{ _id: unknown; n: number }>([
        { $match: { returnedAt: null } },
        { $group: { _id: "$technician", n: { $sum: 1 } } },
      ]);
      const holding = new Map(open.map((row) => [String(row._id), row.n]));
      const latest = latestPerTechnician(history, new Date(), env.LOCATION_STALE_HOURS)
        .filter((entry) => (holding.get(entry.technicianId) ?? 0) > 0)
        .map((entry) => ({ ...entry, holding: holding.get(entry.technicianId)! }));
      response.success(res, { latest, history, staleHours: env.LOCATION_STALE_HOURS }, "success list locations");
    } catch (error) {
      response.error(res, error, "failed to list locations");
    }
  },
};
