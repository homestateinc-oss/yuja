import { NextResponse } from "next/server";

// Admin auth: a shared ADMIN_TOKEN (Authorization: Bearer <token>).
// When ADMIN_TOKEN is unset, admin endpoints are open ONLY outside production
// so local development works out of the box.
export function requireAdmin(req: Request): NextResponse | null {
  const token = process.env.ADMIN_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "ADMIN_TOKEN not configured" }, { status: 503 });
    return null;
  }
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (got !== token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return null;
}
