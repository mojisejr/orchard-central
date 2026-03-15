"use client";

import { useActionState } from "react";

import {
  type LoginActionState,
  loginWithPasscodeAction,
} from "@/app/auth-actions";

const initialLoginActionState: LoginActionState = {
  error: null,
};

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(
    loginWithPasscodeAction,
    initialLoginActionState,
  );

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
      <section className="w-full max-w-md rounded-card border border-border-subtle bg-surface-raised p-6 shadow-xl">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">เข้าสู่ระบบ</h1>
        <p className="mt-2 text-sm text-text-muted">
          ใส่ passcode เพื่อเข้าใช้งาน dashboard และเมนูปฏิบัติการทั้งหมด
        </p>

        <form action={formAction} className="mt-5 space-y-4">
          <div>
            <label htmlFor="passcode" className="text-sm text-text-subtle">
              Passcode
            </label>
            <input
              id="passcode"
              name="passcode"
              type="password"
              autoComplete="current-password"
              className="mt-2 w-full rounded-card border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
              placeholder="กรอกรหัสผ่าน"
              required
            />
          </div>

          {state.error && (
            <p className="rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-card bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>
      </section>
    </main>
  );
}
