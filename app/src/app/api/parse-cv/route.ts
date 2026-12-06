import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { extractProfile } from "@/lib/extract";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Upload a CV (PDF) or paste text -> extracted, editable facts. The file itself is not stored server-side. */
export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  let text = String(form.get("text") ?? "");
  if (file instanceof File) {
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "PDF must be under 5 MB" }, { status: 400 });
    try {
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      const { text: pages } = await extractText(pdf, { mergePages: false });
      text = (pages as string[]).join("\n");
    } catch {
      return NextResponse.json({ error: "Couldn't read that PDF. Try another file or paste your CV text." }, { status: 400 });
    }
  }
  if (text.trim().length < 50) return NextResponse.json({ error: "Not enough text found in the CV." }, { status: 400 });
  const { facts, usedLlm } = await extractProfile(text);
  return NextResponse.json({ facts, usedLlm, chars: text.length });
}
