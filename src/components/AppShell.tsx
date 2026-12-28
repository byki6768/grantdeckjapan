"use client";

import { MyInfoGateScreen, MyInfoScreen } from "@/components/account/MyInfoScreens";
import { MyPageScreen } from "@/components/account/MyPageScreen";
import { AuthScreens, GuestGateScreen } from "@/components/auth/AuthScreens";
import {
  BadgesScreen,
  GrantPassportScreen,
} from "@/components/gamification/PassportBadges";
import { RewardBoxModal } from "@/components/gamification/RewardBoxModal";
import { TopHud } from "@/components/hud/TopHud";
import { FloatingMenu } from "@/components/hud/FloatingMenu";
import { LogoutModal } from "@/components/hud/LogoutModal";
import { MemberLockModal } from "@/components/hud/MemberLockModal";
import { IntroScreen } from "@/components/intro/IntroScreen";
import { JobsScreen } from "@/components/jobs/JobsScreen";
import { AnimationLab } from "@/components/lab/AnimationLab";
import { GachaModal } from "@/components/lobby/GachaModal";
import { LobbyScreen } from "@/components/lobby/LobbyScreen";
import { AiLoadingScreen } from "@/components/quest/AiLoadingScreen";
import { EligibilityFlipScreen } from "@/components/quest/EligibilityFlipScreen";
import { GrantReportScreen } from "@/components/quest/GrantReportScreen";
import { ReadinessDialScreen } from "@/components/quest/ReadinessDialScreen";
import { SwipeDeckScreen } from "@/components/quest/SwipeDeckScreen";
import { PlaceholderScreen } from "@/components/screens/PlaceholderScreen";
import { SessionBootstrap } from "@/components/SessionBootstrap";
import { SystemStatusScreen } from "@/components/system/SystemStatusScreen";
import { Toast } from "@/components/ui/Toast";
import { useI18n } from "@/hooks/useI18n";
import {
  useResolvedLayoutMode,
  type ResolvedLayout,
} from "@/hooks/useResolvedLayoutMode";
import { DesktopShell } from "@/layouts/desktop/Shell";
import { MobileLandscapeShell } from "@/layouts/mobile_landscape/Shell";
import { MobilePortraitShell } from "@/layouts/mobile_portrait/Shell";
import { getWalletCard } from "@/lib/lobby/walletCards";
import { useAppStore, type ScreenId } from "@/store/useAppStore";

export function AppShell() {
  const screen = useAppStore((s) => s.screen);
  const layout = useResolvedLayoutMode();

  return (
    <>
      <SessionBootstrap />
      {screen === "intro" ? (
        <>
          <IntroScreen />
          <Toast />
          <RewardBoxModal />
        </>
      ) : (
        <AppShellMain layout={layout} screen={screen} />
      )}
    </>
  );
}

function AppShellMain({
  layout,
  screen,
}: {
  layout: ResolvedLayout;
  screen: Exclude<ScreenId, "intro">;
}) {
  const { t } = useI18n();
  const selectedCategory = useAppStore((s) => s.selectedCategory);
  const aiQuestIntent = useAppStore((s) => s.aiQuestIntent);

  let main;
  switch (screen) {
    case "lobby":
      main = <LobbyScreen layout={layout} />;
      break;
    case "login":
      main = <AuthScreens mode="login" />;
      break;
    case "signup":
      main = <AuthScreens mode="signup" />;
      break;
    case "guestGate":
      main = <GuestGateScreen />;
      break;
    case "eligibilityFlip":
      // Remount per card/intent so flip UI never keeps a previous card's tree.
      main = (
        <EligibilityFlipScreen
          key={`elig-${selectedCategory ?? "none"}-${aiQuestIntent ?? "pick"}`}
        />
      );
      break;
    case "readinessDial":
      main = <ReadinessDialScreen />;
      break;
    case "aiLoading":
      main = <AiLoadingScreen />;
      break;
    case "swipeDeck":
      main = <SwipeDeckScreen />;
      break;
    case "grantReport":
      main = <GrantReportScreen />;
      break;
    case "jobs":
      main = <JobsScreen layout={layout} />;
      break;
    case "myInfoGate":
      main = <MyInfoGateScreen />;
      break;
    case "myInfo":
      main = <MyInfoScreen />;
      break;
    case "myPage":
      main = <MyPageScreen />;
      break;
    case "grantPassport":
      main = <GrantPassportScreen />;
      break;
    case "badges":
      main = <BadgesScreen />;
      break;
    case "systemStatus":
      main = <SystemStatusScreen />;
      break;
    case "animationLab":
      main = <AnimationLab />;
      break;
    default:
      main = <PlaceholderScreen screen={screen} />;
  }

  const preview = (
    <div className="text-sm text-[var(--muted-ink)]">
      <p className="font-semibold text-[var(--primary-ink)]">{t("lobby.title")}</p>
      <p className="mt-2">
        {selectedCategory
          ? t(getWalletCard(selectedCategory)?.titleKey ?? "lobby.card01")
          : t("lobby.card01")}
      </p>
    </div>
  );

  const sidebar = (
    <div className="space-y-3 text-sm text-[var(--muted-ink)]">
      <p className="font-semibold text-[var(--primary-ink)]">{t("app.name")}</p>
      <p>{t("lobby.subtitle")}</p>
    </div>
  );

  let framed = main;
  if (layout === "desktop") {
    framed = <DesktopShell sidebar={sidebar}>{main}</DesktopShell>;
  } else if (layout === "landscape") {
    framed = (
      <MobileLandscapeShell preview={preview}>{main}</MobileLandscapeShell>
    );
  } else {
    framed = <MobilePortraitShell>{main}</MobilePortraitShell>;
  }

  return (
    <>
      <div
        className="relative min-h-[100dvh] min-w-0 overflow-x-hidden"
        data-testid="app-shell"
        data-layout={layout}
      >
        <TopHud />
        {framed}
        <LogoutModal />
        <MemberLockModal />
        <GachaModal />
        <RewardBoxModal />
        <Toast />
      </div>
      {/* Portal-ready HUD chrome — outside overflow clip so FAB never gets trapped. */}
      <FloatingMenu />
    </>
  );
}
