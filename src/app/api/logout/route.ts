import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { LOGIN_SESSION_COOKIE } from "@/lib/auth";

/** Clear the server-side login session cookie (httpOnly). */
export async function POST() {
  const store = await cookies();
  store.delete(LOGIN_SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
