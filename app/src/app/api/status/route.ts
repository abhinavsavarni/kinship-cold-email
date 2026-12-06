import { NextResponse } from "next/server";
import { OLLAMA_MODEL, llmAvailable } from "@/lib/llm";
import { smtpConfigured, testRecipient } from "@/lib/mailer";

export async function GET() {
  return NextResponse.json({
    llm: (await llmAvailable()) ? OLLAMA_MODEL : null,
    smtp: smtpConfigured(),
    testRecipient: testRecipient() ? testRecipient()!.replace(/(.{2}).*(@.*)/, "$1***$2") : null,
  });
}
