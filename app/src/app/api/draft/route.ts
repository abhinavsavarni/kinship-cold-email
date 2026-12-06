import { NextResponse } from "next/server";
import { composeDraft } from "@/lib/compose";
import { personById } from "@/lib/data";
import { scorePerson } from "@/lib/rank";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const { profile, personId } = (await req.json()) as { profile: Profile; personId: string };
  const person = personById(personId);
  if (!person) return NextResponse.json({ error: "Unknown person" }, { status: 404 });
  const draft = await composeDraft(profile, scorePerson(profile, person));
  return NextResponse.json({ draft });
}
