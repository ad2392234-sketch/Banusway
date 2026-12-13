import { NextResponse } from "next/server";
import { STUDENT_COOKIE } from "@/lib/auth/student";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(STUDENT_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
