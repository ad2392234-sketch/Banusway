import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

// Students sign in with their batch access code + name + roll number (no OTP in
// the MVP). We keep them signed in with a signed, httpOnly cookie.

export const STUDENT_COOKIE = "dd_student";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 60; // 60 days

export type StudentSession = {
  studentId: string;
  instituteId: string;
  batchId: string;
  name: string;
};

function key() {
  return new TextEncoder().encode(env.studentSessionSecret());
}

export async function createStudentToken(s: StudentSession): Promise<string> {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.studentId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(key());
}

export async function verifyStudentToken(token: string | undefined): Promise<StudentSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const { studentId, instituteId, batchId, name } = payload as Record<string, unknown>;
    if (typeof studentId !== "string" || typeof instituteId !== "string" || typeof batchId !== "string") return null;
    return { studentId, instituteId, batchId, name: typeof name === "string" ? name : "" };
  } catch {
    return null;
  }
}

export async function getStudent(): Promise<StudentSession | null> {
  const store = await cookies();
  return verifyStudentToken(store.get(STUDENT_COOKIE)?.value);
}

export const studentCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};
