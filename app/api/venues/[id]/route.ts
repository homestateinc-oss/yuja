import { NextResponse } from "next/server";
import { getData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const { scored } = await getData();
  const v = scored.find((x) => x.id === decodeURIComponent(params.id));
  return v ? NextResponse.json(v) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
