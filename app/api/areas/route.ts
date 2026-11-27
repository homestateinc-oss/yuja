import { NextResponse } from "next/server";
import { getAreas } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const region = new URL(req.url).searchParams.get("region");
  const areas = (await getAreas()).filter((a) => !region || a.region === region);
  return NextResponse.json({ areas });
}
