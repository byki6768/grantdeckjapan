"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { isAuthenticated } from "@/lib/session/persist";
import { useAppStore } from "@/store/useAppStore";

export function MyPageScreen() {
  const { t } = useI18n();
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const showToast = useAppStore((s) => s.showToast);

  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [unmasked, setUnmasked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const setScreen = useAppStore((s) => s.setScreen);
  const signedIn = isAuthenticated(user.authKind);

  useEffect(() => {
    if (!signedIn) setScreen("guestGate");
  }, [signedIn, setScreen]);

  if (!signedIn) return null;

  return (
    <section
      className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
      data-testid="screen-myPage"
    >
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.myPage")}
      </h2>

      <label className="block text-sm font-medium">
        {t("auth.nickname")}
        <input
          className="mt-1 min-h-11 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] px-3"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          data-testid="mypage-nickname"
        />
      </label>
      <button
        type="button"
        className="min-h-11 rounded-full bg-[var(--trust-emerald)] px-4 text-sm font-semibold text-white"
        onClick={() => {
          setUser({ nickname: nickname.trim() || user.nickname });
          showToast(t("myPage.nicknameSaved"));
        }}
      >
        {t("myPage.saveNickname")}
      </button>

      <div className="rounded-2xl bg-[var(--canvas)] p-3">
        <p className="text-xs text-[var(--muted-ink)]">{t("myPage.loginId")}</p>
        <p className="mt-1 font-semibold text-[var(--primary-ink)]" data-testid="mypage-login-id">
          {unmasked
            ? user.loginIdFull ?? user.loginIdMasked ?? "—"
            : user.loginIdMasked ?? "—"}
        </p>
        <button
          type="button"
          className="mt-2 text-sm font-semibold text-[var(--trust-emerald)]"
          onClick={() => setUnmasked((v) => !v)}
        >
          {unmasked ? t("myPage.maskId") : t("myPage.unmaskId")}
        </button>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">{t("myPage.changePassword")}</p>
        <input
          type="password"
          className="min-h-11 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] px-3"
          placeholder={t("myPage.newPassword")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          data-testid="mypage-password"
        />
        <input
          type="password"
          className="min-h-11 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] px-3"
          placeholder={t("myPage.confirmPassword")}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <button
          type="button"
          className="min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
          onClick={() => {
            if (password.length < 6 || password !== confirm) {
              showToast(t("myPage.passwordInvalid"));
              return;
            }
            setPassword("");
            setConfirm("");
            showToast(t("myPage.passwordUpdated"));
          }}
        >
          {t("myPage.updatePassword")}
        </button>
      </div>
    </section>
  );
}
