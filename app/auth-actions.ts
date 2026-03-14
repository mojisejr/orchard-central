"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  AUTH_COOKIE_NAME,
  createAuthSessionToken,
  getSessionMaxAgeSeconds,
} from "@/src/server/auth/session";

export type LoginActionState = {
  error: string | null;
};

export const initialLoginActionState: LoginActionState = {
  error: null,
};

export async function loginWithPasscodeAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const expectedPasscode = process.env.APP_PASSCODE?.trim();

  if (!expectedPasscode) {
    return {
      error: "ยังไม่ได้ตั้งค่า APP_PASSCODE ใน environment",
    };
  }

  const candidate = String(formData.get("passcode") ?? "").trim();

  if (!candidate || candidate !== expectedPasscode) {
    return {
      error: "รหัสไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
    };
  }

  const token = await createAuthSessionToken();

  if (!token) {
    return {
      error: "ไม่สามารถสร้าง session ได้ เพราะยังไม่มี secret สำหรับลงนาม",
    };
  }

  const cookieStore = await cookies();

  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getSessionMaxAgeSeconds(),
  });

  redirect("/");
}

export async function logoutAction() {
  const cookieStore = await cookies();

  cookieStore.delete(AUTH_COOKIE_NAME);
  redirect("/login");
}
