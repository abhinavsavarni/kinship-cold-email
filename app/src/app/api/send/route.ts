import { NextResponse } from "next/server";
import { sendTestEmail } from "@/lib/mailer";

export const runtime = "nodejs";

/**
 * Sends a draft. Safety rail for the assignment: the server ignores the founder's address and
 * only ever delivers to TEST_RECIPIENT (your own inbox). The intended recipient is shown in the body.
 */
export async function POST(req: Request) {
  const { intendedTo, subject, body, attachment } = (await req.json()) as {
    intendedTo: string; subject: string; body: string;
    attachment?: { name: string; base64: string };
  };
  try {
    const info = await sendTestEmail({ intendedTo, subject, body, attachment });
    return NextResponse.json(info);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
