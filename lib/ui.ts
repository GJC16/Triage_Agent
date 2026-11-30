export function urgencyClasses(u: string): string {
  switch (u.toLowerCase()) {
    case "emergency":
      return "bg-red-100 text-red-800";
    case "urgent":
      return "bg-amber-100 text-amber-800";
    case "routine":
      return "bg-green-100 text-green-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

// crypto.randomUUID only exists on https or localhost. This fallback keeps
// the app working when you open it from your phone over http://<PC-IP>:3000
export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}