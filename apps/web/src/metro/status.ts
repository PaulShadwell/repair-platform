import type { Repair } from "../types";

// One colour per repair status, used for tiles, list rows and the status chip of the new design.
// All colours carry white text at a contrast of at least 4.5:1.
export type MetroStatusKey =
  | "NEW"
  | "IN_PROGRESS"
  | "WAITING_PARTS"
  | "READY"
  | "NOTIFY"
  | "COMPLETED"
  | "CANCELLED";

export const METRO_STATUS_COLOR: Record<MetroStatusKey, string> = {
  NEW: "#0050EF",
  IN_PROGRESS: "#C2410C",
  WAITING_PARTS: "#7A4A12",
  READY: "#00802B",
  NOTIFY: "#B4005F",
  COMPLETED: "#4B5563",
  CANCELLED: "#A20025",
};

export function metroStatusKey(repair: Pick<Repair, "status" | "notified">): MetroStatusKey {
  switch (repair.status) {
    case "NEW":
      return "NEW";
    case "WAITING_PARTS":
      return "WAITING_PARTS";
    case "NOTIFY_CUSTOMER":
      return "NOTIFY";
    case "READY_FOR_PICKUP":
      // Same rule as formatStatus(): ready but customer not told yet = "notify customer"
      return repair.notified === true ? "READY" : "NOTIFY";
    case "COMPLETED":
      return "COMPLETED";
    case "CANCELLED":
      return "CANCELLED";
    case "IN_PROGRESS":
    default:
      return "IN_PROGRESS";
  }
}

export function metroStatusColor(repair: Pick<Repair, "status" | "notified">): string {
  return METRO_STATUS_COLOR[metroStatusKey(repair)];
}
