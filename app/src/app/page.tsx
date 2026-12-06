"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

export default function Home() {
  const { ready, profile } = useStore();
  const router = useRouter();
  useEffect(() => { if (ready) router.replace(profile ? "/dashboard" : "/onboarding"); }, [ready, profile, router]);
  return null;
}
