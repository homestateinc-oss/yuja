import { NextResponse } from "next/server";
import { getData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { db } = await getData();
  let orgs = db.organizations;
  if (sp.get("region")) orgs = orgs.filter((o) => o.region === sp.get("region"));
  if (sp.get("category")) orgs = orgs.filter((o) => o.category === sp.get("category"));
  const t = sp.get("q")?.toLowerCase();
  if (t) orgs = orgs.filter((o) => [o.name, o.mission, o.address].some((x) => x?.toLowerCase().includes(t)));
  return NextResponse.json({ total: orgs.length, organizations: orgs });
}
