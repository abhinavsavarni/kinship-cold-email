import { NextResponse } from "next/server";
import { rankPeople } from "@/lib/rank";
import type { Profile } from "@/lib/types";

export async function POST(req: Request) {
  const profile = (await req.json()) as Profile;
  return NextResponse.json({ ranked: rankPeople(profile) });
}
