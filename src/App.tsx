import React, { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  BarChart3,
  Bell,
  CalendarClock,
  Cloud,
  CloudOff,
  Cpu,
  Globe,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
  X,
  Zap,
} from "lucide-react";
import { AdminCmsView } from "./components/AdminCmsView";
import { AiStudioView } from "./components/AiStudioView";
import { AnalyticsView } from "./components/AnalyticsView";
import { AutomationView } from "./components/AutomationView";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { NetworkCrmView } from "./components/NetworkCrmView";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { OverviewView } from "./components/OverviewView";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { SchedulerView } from "./components/SchedulerView";
import { SecurityCloudView } from "./components/SecurityCloudView";
import { SelfOrderPortalView } from "./components/SelfOrderPortalView";
import { SupportChatWidget } from "./components/SupportChatWidget";
import {
  INITIAL_ALERTS,
  INITIAL_ANTI_BAN,
  INITIAL_AUDIT_LOGS,
  INITIAL_BACKUPS,
  INITIAL_CONTACTS,
  INITIAL_FANPAGES,
  INITIAL_PERSONA,
  INITIAL_POSTS,
  INITIAL_SCENARIOS,
  INITIAL_TEAM,
  INITIAL_TREND_RADAR,
  STUDIO_ASSETS,
} from "./data/seedData";
import { createRoarCoffeePreset } from "./data/roarCoffeePreset";
import {
  auth,
  clearGoogleAccessToken,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleWorkspace,
} from "./firebase";
import { TRANSLATIONS } from "./i18n/translations";
import {
  getAiEngineMode,
  setAiEngineMode,
  subscribeAiEngineMode,
  type AiEngineMode,
} from "./utils/aiClient";
import type {
  AntiBanConfig,
  AutomationScenario,
  CloudBackupSnapshot,
  CmsAuditLog,
  ContactLead,
  ExecutionLogEntry,
  FanpageAccount,
  Language,
  NavSection,
  PersonaProfile,
  PushAlert,
  ScheduledPost,
  TeamMember,
  UserRole,
} from "./types/app";

const STORAGE_KEY = "socialflow_workspace_v1";

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

function loadLocal<T>(field: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[field] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLocal<Language>("lang", "vi"));
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [launchTopic, setLaunchTopic] = useState("");
  const [studioInitialTab, setStudioInitialTab] = useState<string | undefined>(undefined);
  const [schedulerInitialTab, setSchedulerInitialTab] = useState<string | undefined>(undefined);
  const [crmInitialTab, setCrmInitialTab] = useState<string | undefined>(undefined);
  const [automationInitialTab, setAutomationInitialTab] = useState<string | undefined>(undefined);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [portalState, setPortalState] = useState<{
    open: boolean;
    sku?: string;
    refCode?: string;
    lot?: string;
  }>(() => {
    if (typeof window === "undefined") return { open: false };
    const params = new URLSearchParams(window.location.search);
    if (params.get("order") === "1") {
      return {
        open: true,
        sku: params.get("sku") || undefined,
        refCode: params.get("ref") || undefined,
        lot: params.get("lot") || undefined,
      };
    }
    return { open: false };
  });

  // Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => !navigator.onLine);
  const [aiEngine, setAiEngine] = useState<AiEngineMode>(() => getAiEngineMode());
  const [pendingOfflineSyncCount, setPendingOfflineSyncCount] = useState(0);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(() =>
    loadLocal("twoFactorEnabled", false),
  );
  const [twoFactorVerified, setTwoFactorVerified] = useState<boolean>(() =>
    loadLocal("twoFactorVerified", false),
  );

  // Core Domain State (persisted to localStorage + synced to Firestore when signed in)
  const [fanpages, setFanpages] = useState<FanpageAccount[]>(() =>
    loadLocal("fanpages", INITIAL_FANPAGES),
  );
  const [posts, setPosts] = useState<ScheduledPost[]>(() =>
    loadLocal("posts", INITIAL_POSTS),
  );
  const [contacts, setContacts] = useState<ContactLead[]>(() =>
    loadLocal("contacts", INITIAL_CONTACTS),
  );
  const [backups, setBackups] = useState<CloudBackupSnapshot[]>(() =>
    loadLocal("backups", INITIAL_BACKUPS),
  );
  const [persona, setPersona] = useState<PersonaProfile>(() =>
    loadLocal("persona", INITIAL_PERSONA),
  );
  const [antiBan, setAntiBan] = useState<AntiBanConfig>(() =>
    loadLocal("antiBan", INITIAL_ANTI_BAN),
  );
  const [team, setTeam] = useState<TeamMember[]>(() => loadLocal("team", INITIAL_TEAM));
  const [auditLogs, setAuditLogs] = useState<CmsAuditLog[]>(() =>
    loadLocal("auditLogs", INITIAL_AUDIT_LOGS),
  );
  const [alerts, setAlerts] = useState<PushAlert[]>(INITIAL_ALERTS);
  const [scenarios, setScenarios] = useState<AutomationScenario[]>(() =>
    loadLocal("scenarios", INITIAL_SCENARIOS),
  );
  const [executionLogs, setExecutionLogs] = useState<ExecutionLogEntry[]>(() =>
    loadLocal("executionLogs", [
      {
        id: "ex-init-1",
        scenarioName: "Bão View Chéo Đa Fanpage 24h",
        stepTitle: "Kéo view chéo giãn cách 45 phút sang Fanpage vệ tinh",
        channel: "Kinh Doanh Thực Chiến 24h",
        timestamp: "09:05:12",
        outcome: "Hoàn tất · +1.420 lượt xem chuyển tiếp",
      },
      {
        id: "ex-init-2",
        scenarioName: "Kết Bạn Chuẩn Tệp SĐT & Chăm Sóc Tự Nhiên",
        stepTitle: "Gửi lời mời kết bạn giãn cách an toàn",
        channel: "Facebook Cá nhân",
        timestamp: "08:40:05",
        outcome: "Đã gửi 12 lời mời · An toàn Anti-Ban",
      },
    ]),
  );
  const [autoPilotEnabled, setAutoPilotEnabled] = useState<boolean>(true);
  const [nextAutoTickSeconds, setNextAutoTickSeconds] = useState<number>(30);
  const [runningScenarioId, setRunningScenarioId] = useState<string | null>(null);

  const t = TRANSLATIONS[lang];
  const ownerId = user?.uid || "local-demo";
  const currentRole: UserRole =
    user?.email === "taminhnghia.vn@gmail.com" || !user ? "admin" : "manager";

  // Persist workspace to localStorage for instant offline resilience
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          lang,
          fanpages,
          posts,
          contacts,
          backups,
          persona,
          antiBan,
          team,
          auditLogs,
          scenarios,
          executionLogs: executionLogs.slice(0, 40),
          twoFactorEnabled,
          twoFactorVerified,
        }),
      );
    } catch {
      // Storage quota ignored cleanly
    }
  }, [
    lang,
    fanpages,
    posts,
    contacts,
    backups,
    persona,
    antiBan,
    team,
    auditLogs,
    scenarios,
    executionLogs,
    twoFactorEnabled,
    twoFactorVerified,
  ]);

  // Live Auto-Pilot Countdown & Automatic Step Execution Engine
  useEffect(() => {
    if (!autoPilotEnabled) return;
    const timer = window.setInterval(() => {
      setNextAutoTickSeconds((prev) => {
        if (prev > 1) return prev - 1;
        // Execute the next pending step across enabled scenarios automatically
        setScenarios((current) => {
          let executedInfo: { scenarioName: string; stepTitle: string; channel: string } | null =
            null;
          const updated = current.map((sc) => {
            if (!sc.enabled || executedInfo) return sc;
            const pendingIdx = sc.steps.findIndex((st) => st.status === "pending");
            if (pendingIdx === -1) return sc;
            const targetStep = sc.steps[pendingIdx];
            executedInfo = {
              scenarioName: sc.name,
              stepTitle: targetStep.actionTitle,
              channel: targetStep.channel,
            };
            const nextSteps = sc.steps.map((st, idx) =>
              idx === pendingIdx ? { ...st, status: "done" as const } : st,
            );
            return {
              ...sc,
              runsCompleted: sc.runsCompleted + 1,
              lastRunAt: new Date().toLocaleTimeString("vi-VN"),
              steps: nextSteps,
            };
          });

          if (executedInfo) {
            const info = executedInfo as {
              scenarioName: string;
              stepTitle: string;
              channel: string;
            };
            setExecutionLogs((logs) => [
              {
                id: `ex-${Date.now()}`,
                scenarioName: info.scenarioName,
                stepTitle: info.stepTitle,
                channel: info.channel,
                timestamp: new Date().toLocaleTimeString("vi-VN"),
                outcome:
                  lang === "vi"
                    ? "Tự động chạy theo lịch · Thành công"
                    : "Auto-scheduled run · Completed",
              },
              ...logs.slice(0, 39),
            ]);
          }
          return updated;
        });
        return 30;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoPilotEnabled, lang]);

  // Listen to browser online/offline events
  useEffect(() => {
    const onOnline = () => setOfflineMode(false);
    const onOffline = () => setOfflineMode(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    return subscribeAiEngineMode(setAiEngine);
  }, []);

  // Global Ctrl+K / Cmd+K Command Palette Shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleToggleAiEngine = () => {
    const next: AiEngineMode = aiEngine === "local" ? "gemini" : "local";
    setAiEngineMode(next);
    setAiEngine(next);
  };

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && !offlineMode) {
        try {
          const profileRef = doc(db, "users", firebaseUser.uid);
          await setDoc(
            profileRef,
            {
              uid: firebaseUser.uid,
              displayName: (firebaseUser.displayName || "SocialFlow User").slice(0, 120),
              role: "viewer",
              twoFactorEnabled,
              language: lang,
              personaName: persona.name.slice(0, 120),
              personaTone: persona.tone.slice(0, 500),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: false },
          ).catch(() => {
            // Document may already exist; update non-privileged fields cleanly
            return updateDoc(profileRef, {
              displayName: (firebaseUser.displayName || "SocialFlow User").slice(0, 120),
              language: lang,
              updatedAt: serverTimestamp(),
            });
          });
        } catch (err) {
          console.warn("User profile sync note:", err);
        }
      }
    });
    return () => unsub();
  }, [offlineMode]);

  // Real-time Firestore listeners (strictly gated on authReady && user && !offlineMode)
  useEffect(() => {
    if (!authReady || !user || offlineMode) return;

    const uid = user.uid;
    const unsubs: (() => void)[] = [];

    const fanpagesQuery = query(collection(db, "fanpages"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        fanpagesQuery,
        (snap) => {
          if (!snap.empty) {
            const loaded = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<FanpageAccount, "id">),
            }));
            setFanpages(loaded);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, "fanpages"),
      ),
    );

    const postsQuery = query(collection(db, "scheduledPosts"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        postsQuery,
        (snap) => {
          if (!snap.empty) {
            const loaded = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ScheduledPost, "id">),
            }));
            setPosts(loaded);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, "scheduledPosts"),
      ),
    );

    const contactsQuery = query(collection(db, "contacts"), where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        contactsQuery,
        (snap) => {
          if (!snap.empty) {
            const loaded = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ContactLead, "id">),
            }));
            setContacts(loaded);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, "contacts"),
      ),
    );

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, offlineMode]);

  const pushSystemAlert = (
    title: string,
    message: string,
    severity: PushAlert["severity"] = "info",
  ) => {
    setAlerts((prev) => [
      {
        id: `al-${Date.now()}`,
        title,
        message,
        severity,
        time: lang === "vi" ? "Vừa xong" : "Just now",
        read: false,
      },
      ...prev,
    ]);
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(title, { body: message });
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogleWorkspace();
      pushSystemAlert(
        lang === "vi" ? "Kết nối đám mây thành công" : "Cloud Sync Connected",
        lang === "vi"
          ? "Tài khoản Google đã xác thực với Firebase Firestore và sẵn sàng đồng bộ Google Sheets."
          : "Google account authenticated with Firebase Firestore and Google Sheets.",
        "success",
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Đăng nhập Google thất bại.");
    }
  };

  const handleSignOut = async () => {
    clearGoogleAccessToken();
    await signOut(auth);
    setTwoFactorVerified(false);
  };

  const handleAddFanpage = async (page: Omit<FanpageAccount, "id" | "ownerId">) => {
    const newId = sanitizeId(`fp_${Date.now()}`);
    const fullRecord: FanpageAccount = {
      id: newId,
      ownerId,
      ...page,
    };
    setFanpages((prev) => [fullRecord, ...prev]);

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "fanpages", newId), {
          ownerId: user.uid,
          name: page.name.slice(0, 140),
          platform: page.platform,
          handle: page.handle.slice(0, 100),
          followers: page.followers,
          dailyViews: page.dailyViews,
          engagementRate: page.engagementRate,
          safetyScore: page.safetyScore,
          crossShareEnabled: page.crossShareEnabled,
          autoInteractEnabled: page.autoInteractEnabled,
          status: page.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `fanpages/${newId}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleToggleFanpageFlag = async (
    id: string,
    field: "crossShareEnabled" | "autoInteractEnabled",
  ) => {
    const target = fanpages.find((p) => p.id === id);
    if (!target) return;
    const nextValue = !target[field];
    setFanpages((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: nextValue } : p)));

    if (user && !offlineMode && !id.startsWith("fp-")) {
      try {
        await updateDoc(doc(db, "fanpages", id), {
          [field]: nextValue,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `fanpages/${id}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleAddPost = async (post: Omit<ScheduledPost, "id" | "ownerId">) => {
    const newId = sanitizeId(`post_${Date.now()}`);
    const fullPost: ScheduledPost = {
      id: newId,
      ownerId,
      ...post,
    };
    setPosts((prev) => [fullPost, ...prev]);
    pushSystemAlert(
      lang === "vi" ? "Đã thêm lịch đăng tự động" : "Scheduled Post Added",
      `${post.title} (${post.scheduledAt})`,
      "success",
    );

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "scheduledPosts", newId), {
          ownerId: user.uid,
          title: post.title.slice(0, 200),
          content: post.content.slice(0, 5000),
          contentType: post.contentType,
          platform: post.platform,
          targetPage: post.targetPage.slice(0, 140),
          scheduledAt: post.scheduledAt.slice(0, 64),
          crossSharePages: post.crossSharePages.slice(0, 10),
          status: post.status,
          estimatedReach: post.estimatedReach,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `scheduledPosts/${newId}`);
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + 1);
    }
  };

  const handleUpdatePostStatus = async (id: string, status: ScheduledPost["status"]) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    if (user && !offlineMode && !id.startsWith("post-")) {
      try {
        await updateDoc(doc(db, "scheduledPosts", id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `scheduledPosts/${id}`);
      }
    }
  };

  const handleDeletePost = async (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    if (user && !offlineMode && !id.startsWith("post-")) {
      try {
        await deleteDoc(doc(db, "scheduledPosts", id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `scheduledPosts/${id}`);
      }
    }
  };

  const handleImportContacts = async (newContacts: ContactLead[]) => {
    const normalized = newContacts.map((c, idx) => ({
      ...c,
      id: sanitizeId(`lead_${Date.now()}_${idx}`),
      ownerId,
    }));
    setContacts((prev) => [...normalized, ...prev]);

    if (user && !offlineMode) {
      for (const lead of normalized.slice(0, 20)) {
        try {
          await setDoc(doc(db, "contacts", lead.id), {
            ownerId: user.uid,
            fullName: lead.fullName.slice(0, 120),
            phone: lead.phone.slice(0, 32),
            city: lead.city.slice(0, 80),
            interest: lead.interest.slice(0, 140),
            sourceGroup: lead.sourceGroup.slice(0, 140),
            friendStatus: lead.friendStatus,
            lastInteractionSummary: lead.lastInteractionSummary.slice(0, 600),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `contacts/${lead.id}`);
        }
      }
    } else if (offlineMode) {
      setPendingOfflineSyncCount((c) => c + normalized.length);
    }
  };

  const handleUpdateContact = async (id: string, patch: Partial<ContactLead>) => {
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    if (user && !offlineMode && !id.startsWith("lead-")) {
      const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.friendStatus) safePatch.friendStatus = patch.friendStatus;
      if (patch.lastInteractionSummary) {
        safePatch.lastInteractionSummary = patch.lastInteractionSummary.slice(0, 600);
      }
      try {
        await updateDoc(doc(db, "contacts", id), safePatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `contacts/${id}`);
      }
    }
  };

  const handleCreateBackup = async (label: string) => {
    const bkId = sanitizeId(`bk_${Date.now()}`);
    const snap: CloudBackupSnapshot = {
      id: bkId,
      ownerId,
      label,
      pagesCount: fanpages.length,
      postsCount: posts.length,
      contactsCount: contacts.length,
      mode: "manual",
      createdAtLabel: new Date().toLocaleString("vi-VN"),
    };
    setBackups((prev) => [snap, ...prev]);
    setPendingOfflineSyncCount(0);
    pushSystemAlert(
      lang === "vi" ? "Sao lưu đám mây hoàn tất" : "Cloud Backup Completed",
      `${label} · ${fanpages.length} pages · ${posts.length} posts`,
      "success",
    );

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "backups", bkId), {
          ownerId: user.uid,
          label: label.slice(0, 140),
          pagesCount: fanpages.length,
          postsCount: posts.length,
          contactsCount: contacts.length,
          mode: "manual",
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `backups/${bkId}`);
      }
    }
  };

  const handleSubmitFeedback = async (details: string) => {
    const logId = sanitizeId(`log_${Date.now()}`);
    const entry: CmsAuditLog = {
      id: logId,
      actorId: ownerId,
      actorName: user?.displayName || "Minh Nghĩa",
      action: lang === "vi" ? "Gửi phản hồi cải tiến hệ thống" : "Submitted product feedback",
      category: "feedback",
      details,
      timestamp: new Date().toLocaleString("vi-VN"),
    };
    setAuditLogs((prev) => [entry, ...prev]);

    if (user && !offlineMode) {
      try {
        await setDoc(doc(db, "auditLogs", logId), {
          actorId: user.uid,
          actorName: (user.displayName || "User").slice(0, 120),
          action: entry.action.slice(0, 200),
          category: "feedback",
          details: details.slice(0, 600),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
      }
    }
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        pushSystemAlert(
          lang === "vi" ? "Đã bật thông báo đẩy" : "Push Notifications Enabled",
          lang === "vi"
            ? "Bạn sẽ nhận cảnh báo thời gian thực khi có đột biến lượt xem hoặc ngưỡng Anti-Ban."
            : "You will receive live browser alerts for view spikes and anti-ban limits.",
          "info",
        );
      }
    }
  };

  const handleToggleScenario = (id: string) => {
    setScenarios((prev) =>
      prev.map((sc) => (sc.id === id ? { ...sc, enabled: !sc.enabled } : sc)),
    );
  };

  const handleRunScenarioNow = async (id: string) => {
    const target = scenarios.find((s) => s.id === id);
    if (!target || runningScenarioId) return;
    setRunningScenarioId(id);

    // Reset steps to pending first, then execute step-by-step visibly
    setScenarios((prev) =>
      prev.map((sc) =>
        sc.id === id
          ? {
              ...sc,
              enabled: true,
              steps: sc.steps.map((st) => ({ ...st, status: "pending" as const })),
            }
          : sc,
      ),
    );

    for (let i = 0; i < target.steps.length; i += 1) {
      const step = target.steps[i];
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === id
            ? {
                ...sc,
                steps: sc.steps.map((st, idx) =>
                  idx === i ? { ...st, status: "running" as const } : st,
                ),
              }
            : sc,
        ),
      );
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === id
            ? {
                ...sc,
                steps: sc.steps.map((st, idx) =>
                  idx === i ? { ...st, status: "done" as const } : st,
                ),
              }
            : sc,
        ),
      );
      setExecutionLogs((logs) => [
        {
          id: `ex-${Date.now()}-${i}`,
          scenarioName: target.name,
          stepTitle: step.actionTitle,
          channel: step.channel,
          timestamp: new Date().toLocaleTimeString("vi-VN"),
          outcome:
            lang === "vi"
              ? `Hoàn tất · Giãn cách Anti-Ban ${step.delaySeconds}s`
              : `Done · Anti-Ban jitter ${step.delaySeconds}s`,
        },
        ...logs.slice(0, 39),
      ]);
    }

    setScenarios((prev) =>
      prev.map((sc) =>
        sc.id === id
          ? {
              ...sc,
              runsCompleted: sc.runsCompleted + 1,
              lastRunAt: new Date().toLocaleTimeString("vi-VN"),
            }
          : sc,
      ),
    );
    setAuditLogs((logs) => [
      {
        id: `log-${Date.now()}`,
        actorId: ownerId,
        actorName: user?.displayName || persona.name,
        action:
          lang === "vi"
            ? `Thực thi trọn chuỗi kịch bản "${target.name}"`
            : `Executed full scenario "${target.name}"`,
        category: "automation",
        details: `${target.steps.length} bước hoàn tất an toàn.`,
        timestamp: new Date().toLocaleString("vi-VN"),
      },
      ...logs,
    ]);
    pushSystemAlert(
      lang === "vi" ? "Hoàn tất kịch bản tự động" : "Scenario Completed",
      `${target.name} (${target.steps.length}/${target.steps.length})`,
      "success",
    );
    setRunningScenarioId(null);
  };

  const handleAddScenarioWithPosts = (
    scenario: AutomationScenario,
    newPosts: Omit<ScheduledPost, "id" | "ownerId">[],
  ) => {
    setScenarios((prev) => [scenario, ...prev]);
    newPosts.forEach((p) => {
      void handleAddPost(p);
    });
  };

  const handleApplyRoarPreset = () => {
    const preset = createRoarCoffeePreset(ownerId);
    setPersona(preset.persona);
    setFanpages(preset.fanpages);
    setPosts(preset.posts);
    setContacts(preset.contacts);
    setScenarios(preset.scenarios);
    pushSystemAlert(
      lang === "vi" ? "Đã nạp bộ mẫu ROAR COFFEE®" : "ROAR COFFEE® Workspace Loaded",
      lang === "vi"
        ? "Đã cài đặt sẵn 5 kênh (B2C + B2B HORECA), 4 bài mẫu, 5 khách hàng tiềm năng và 2 kịch bản tự chạy cho roarcoffee.vn."
        : "Configured 5 channels, 4 posts, 5 CRM leads, and 2 auto-scenarios for roarcoffee.vn.",
      "success",
    );
  };

  const handleExportWorkspaceJson = () => {
    const readSafeJson = (key: string) => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    };

    const payload = {
      app: "SocialFlow",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      persona,
      fanpages,
      posts,
      contacts,
      scenarios,
      antiBan,
      // Full sales & integration workspace modules (never exports RAM-only secret tokens)
      productCatalog: readSafeJson("socialflow_product_catalog_v1"),
      b2bKanban: readSafeJson("socialflow_b2b_kanban_v1"),
      quickReplyMacros: readSafeJson("socialflow_quick_reply_macros_v1"),
      orders: readSafeJson("socialflow_orders_v1"),
      autonomousRules: readSafeJson("socialflow_auto_rules_v1"),
      bankVietQr: readSafeJson("socialflow_bank_vietqr_v1"),
      affiliates: readSafeJson("socialflow_affiliates_v1"),
      hotAlertSettings: readSafeJson("socialflow_hot_alert_cfg_v1"),
      autoPublishConfig: readSafeJson("socialflow_autopublish_cfg_v1"),
      socialGrowthCfg: readSafeJson("socialflow_social_growth_cfg_v1"),
      postDeliveryCare: readSafeJson("socialflow_post_care_v1"),
      recurringSubscriptions: readSafeJson("socialflow_recurring_subs_v1"),
      rawMaterialsBom: readSafeJson("socialflow_raw_materials_v1"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `socialflow-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorkspaceJson = (rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (parsed.app !== "SocialFlow") return false;
      if (parsed.persona && typeof parsed.persona === "object") {
        setPersona(parsed.persona as PersonaProfile);
      }
      if (Array.isArray(parsed.fanpages)) setFanpages(parsed.fanpages as FanpageAccount[]);
      if (Array.isArray(parsed.posts)) setPosts(parsed.posts as ScheduledPost[]);
      if (Array.isArray(parsed.contacts)) setContacts(parsed.contacts as ContactLead[]);
      if (Array.isArray(parsed.scenarios)) setScenarios(parsed.scenarios as AutomationScenario[]);
      if (parsed.antiBan && typeof parsed.antiBan === "object") {
        setAntiBan(parsed.antiBan as AntiBanConfig);
      }
      // Restore extended sales, catalog, Kanban, macros & non-secret integration settings
      const writeSafeJson = (key: string, val: unknown) => {
        if (val !== undefined) {
          try {
            localStorage.setItem(key, JSON.stringify(val));
          } catch {
            // ignore storage errors
          }
        }
      };
      if (Array.isArray(parsed.productCatalog)) {
        writeSafeJson("socialflow_product_catalog_v1", parsed.productCatalog);
      }
      if (Array.isArray(parsed.b2bKanban)) {
        writeSafeJson("socialflow_b2b_kanban_v1", parsed.b2bKanban);
      }
      if (Array.isArray(parsed.quickReplyMacros)) {
        writeSafeJson("socialflow_quick_reply_macros_v1", parsed.quickReplyMacros);
      }
      if (Array.isArray(parsed.orders)) {
        writeSafeJson("socialflow_orders_v1", parsed.orders);
      }
      if (parsed.autonomousRules && typeof parsed.autonomousRules === "object") {
        writeSafeJson("socialflow_auto_rules_v1", parsed.autonomousRules);
      }
      if (parsed.bankVietQr && typeof parsed.bankVietQr === "object") {
        writeSafeJson("socialflow_bank_vietqr_v1", parsed.bankVietQr);
      }
      if (Array.isArray(parsed.affiliates)) {
        writeSafeJson("socialflow_affiliates_v1", parsed.affiliates);
      }
      if (parsed.hotAlertSettings && typeof parsed.hotAlertSettings === "object") {
        writeSafeJson("socialflow_hot_alert_cfg_v1", parsed.hotAlertSettings);
      }
      if (parsed.autoPublishConfig && typeof parsed.autoPublishConfig === "object") {
        writeSafeJson("socialflow_autopublish_cfg_v1", parsed.autoPublishConfig);
      }
      if (parsed.socialGrowthCfg && typeof parsed.socialGrowthCfg === "object") {
        writeSafeJson("socialflow_social_growth_cfg_v1", parsed.socialGrowthCfg);
      }
      if (Array.isArray(parsed.postDeliveryCare)) {
        writeSafeJson("socialflow_post_care_v1", parsed.postDeliveryCare);
      }
      if (Array.isArray(parsed.recurringSubscriptions)) {
        writeSafeJson("socialflow_recurring_subs_v1", parsed.recurringSubscriptions);
      }
      if (Array.isArray(parsed.rawMaterialsBom)) {
        writeSafeJson("socialflow_raw_materials_v1", parsed.rawMaterialsBom);
      }
      setWorkspaceVersion((v) => v + 1);
      pushSystemAlert(
        lang === "vi" ? "Khôi phục toàn bộ Workspace thành công" : "Full Workspace Restored",
        lang === "vi"
          ? "Đã khôi phục Fanpage, Lịch đăng, CRM, Kho Giá SKU, Sổ Đơn VietQR, CTV & Hoa Hồng, Pipeline Sỉ Kanban và cấu hình tích hợp."
          : "Restored pages, schedules, CRM, Product Catalog, VietQR Orders, Affiliates, B2B Kanban, and integration settings.",
        "success",
      );
      return true;
    } catch {
      return false;
    }
  };

  const openSelfOrderPortal = (params?: { sku?: string; refCode?: string; lot?: string }) => {
    setPortalState({
      open: true,
      sku: params?.sku,
      refCode: params?.refCode,
      lot: params?.lot,
    });
  };

  const exitSelfOrderPortal = () => {
    setPortalState({ open: false });
    setWorkspaceVersion((v) => v + 1);
    if (typeof window !== "undefined" && window.location.search.includes("order=1")) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  };

  const handleDeepJump = (section: NavSection, subTab?: string) => {
    if (section === "ai-studio") setStudioInitialTab(subTab);
    if (section === "scheduler") setSchedulerInitialTab(subTab);
    if (section === "network-crm") setCrmInitialTab(subTab);
    if (section === "automation") setAutomationInitialTab(subTab);
    setActiveNav(section);
  };

  const navGroups: {
    groupLabel: string;
    items: { id: NavSection; label: string; icon: React.ElementType }[];
  }[] = [
    {
      groupLabel: lang === "vi" ? "Điều hành" : "Command",
      items: [
        { id: "overview", label: t.nav.overview, icon: LayoutDashboard },
        { id: "automation", label: t.nav.automation, icon: Zap },
      ],
    },
    {
      groupLabel: lang === "vi" ? "Sáng tạo & Đăng bài" : "Create & Publish",
      items: [
        { id: "ai-studio", label: t.nav["ai-studio"], icon: Sparkles },
        { id: "scheduler", label: t.nav.scheduler, icon: CalendarClock },
      ],
    },
    {
      groupLabel: lang === "vi" ? "Bán hàng & Hệ thống" : "Sales & System",
      items: [
        { id: "network-crm", label: t.nav["network-crm"], icon: Users },
        { id: "analytics", label: t.nav.analytics, icon: BarChart3 },
        { id: "security-cloud", label: t.nav["security-cloud"], icon: ShieldCheck },
        { id: "admin-cms", label: t.nav["admin-cms"], icon: UserCog },
      ],
    },
  ];

  const mobilePrimaryTabs: { id: NavSection; shortLabel: string; icon: React.ElementType }[] = [
    { id: "overview", shortLabel: lang === "vi" ? "Tổng quan" : "Home", icon: LayoutDashboard },
    { id: "scheduler", shortLabel: lang === "vi" ? "Lịch đăng" : "Schedule", icon: CalendarClock },
    { id: "network-crm", shortLabel: lang === "vi" ? "CRM & Sỉ" : "CRM", icon: Users },
    { id: "ai-studio", shortLabel: lang === "vi" ? "Studio" : "Studio", icon: Sparkles },
  ];

  const unreadAlertsCount = alerts.filter((a) => !a.read).length;

  if (portalState.open) {
    return (
      <SelfOrderPortalView
        lang={lang}
        initialSku={portalState.sku}
        initialRefCode={portalState.refCode}
        initialLotCode={portalState.lot}
        onExitPortal={exitSelfOrderPortal}
        onOrderCreated={(order) => {
          pushSystemAlert(
            lang === "vi" ? "Đơn mới từ Cổng Tự Đặt QR!" : "New Self-Order Portal Order!",
            `${order.orderCode} · ${order.customerName} (${order.qty}× ${order.sku})`,
            "success",
          );
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveNav("overview")}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            {t.brand}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.groupLabel}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? "text-blue-600" : "text-slate-400"}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: PWA Install, Engine Mode, Account, Language & Offline Switch */}
        <div className="p-3 border-t border-slate-200 space-y-2.5">
          <PWAInstallButton lang={lang} />
          <button
            type="button"
            onClick={handleToggleAiEngine}
            title={
              lang === "vi"
                ? "Bấm để chuyển giữa Động cơ Nội bộ (0đ, không cần Gemini) và Gemini Cloud"
                : "Toggle between Standalone Local Engine (free, no Gemini) and Gemini Cloud"
            }
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
              aiEngine === "local"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                : "bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {aiEngine === "local"
                  ? lang === "vi"
                    ? "Nội bộ (0đ · No Gemini)"
                    : "Local Engine (Free)"
                  : "Gemini Cloud"}
              </span>
            </span>
            <span className="text-[10px] font-semibold opacity-75 shrink-0">
              {lang === "vi" ? "Đổi" : "Switch"}
            </span>
          </button>
          <div className="flex items-center justify-between gap-2 px-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Tiếng Việt" : "English"}</span>
            </button>
            <button
              type="button"
              onClick={() => setOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                offlineMode ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {offlineMode ? <CloudOff className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{offlineMode ? "Offline" : "Cloud"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200">
            <img
              src={user?.photoURL || STUDIO_ASSETS.avatar}
              alt="User profile"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 bg-slate-200"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user?.displayName || persona.name}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {user ? user.email : lang === "vi" ? "Chế độ dùng thử cục bộ" : "Local workspace"}
              </div>
            </div>
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={t.actions.signOut}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                title={t.actions.signInGoogle}
                className="p-1.5 text-blue-600 hover:text-blue-700 rounded-md"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Up Bottom Sheet ("Thêm" Menu — Thumb-Zone Ergonomic) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl z-10 border-t border-slate-200 max-h-[82vh] flex flex-col shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto my-3 shrink-0" />
            <div className="px-5 pb-3 flex items-center justify-between border-b border-slate-100">
              <span className="text-base font-bold text-slate-900">
                {lang === "vi" ? "Điều hướng & Cài đặt" : "Navigation & Settings"}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-3 overflow-y-auto">
              {navGroups.map((group) => (
                <div key={group.groupLabel} className="space-y-1">
                  <div className="px-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.groupLabel}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveNav(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full min-h-[46px] flex items-center gap-3.5 px-4 text-sm font-medium rounded-2xl active:scale-[0.99] transition-colors ${
                          active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200 grid grid-cols-2 gap-2.5 bg-slate-50 rounded-b-none">
              <div className="col-span-2">
                <PWAInstallButton lang={lang} />
              </div>
              <button
                type="button"
                onClick={handleToggleAiEngine}
                className={`col-span-2 min-h-[44px] px-3.5 text-xs font-semibold rounded-xl border inline-flex items-center justify-between gap-2 ${
                  aiEngine === "local"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-blue-50 border-blue-200 text-blue-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>
                    {aiEngine === "local"
                      ? lang === "vi"
                        ? "Động cơ Nội bộ (0đ · Không cần Gemini)"
                        : "Local Engine (Free · No Gemini)"
                      : lang === "vi"
                        ? "Đang dùng: Gemini Cloud"
                        : "Active: Gemini Cloud"}
                  </span>
                </span>
                <span className="text-[11px] opacity-80">{lang === "vi" ? "Đổi" : "Switch"}</span>
              </button>
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === "vi" ? "en" : "vi"))}
                className="min-h-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Globe className="w-4 h-4" />
                <span>{lang === "vi" ? "Tiếng Việt / EN" : "English / VI"}</span>
              </button>
              <button
                type="button"
                onClick={() => setOfflineMode((v) => !v)}
                className={`min-h-[44px] px-3 text-xs font-medium rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                  offlineMode
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
                }`}
              >
                {offlineMode ? <CloudOff className="w-4 h-4" /> : <Cloud className="w-4 h-4" />}
                <span>{offlineMode ? "Offline" : "Cloud Sync"}</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleSignOut();
                    setMobileMenuOpen(false);
                  }}
                  className="col-span-2 min-h-[44px] px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl inline-flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>
                    {t.actions.signOut} ({user.email})
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void handleGoogleSignIn();
                    setMobileMenuOpen(false);
                  }}
                  className="col-span-2 min-h-[48px] px-4 text-sm font-semibold text-white bg-blue-600 rounded-xl inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t.actions.signInGoogle}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (48px on mobile + 56px bottom nav = 104px <= 15% cap) */}
        <header className="sticky top-0 z-20 h-12 lg:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              <span className="hidden sm:inline text-slate-400">{t.brand} / </span>
              <span className="text-slate-900 font-semibold">{t.nav[activeNav]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label={lang === "vi" ? "Tìm nhanh (Ctrl+K)" : "Quick Search (Ctrl+K)"}
              className="min-h-[36px] inline-flex items-center gap-2 px-2.5 sm:px-3 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden md:inline">
                {lang === "vi" ? "Tìm nhanh..." : "Quick search..."}
              </span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-white border border-slate-200 rounded">
                Ctrl+K
              </kbd>
            </button>
            <PWAInstallButton lang={lang} compact />
            {/* Push Alerts Drawer Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
                }}
                aria-label={t.actions.notifications}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadAlertsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-bold text-white bg-blue-600 rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-28px)] sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      {lang === "vi" ? "Thông báo thời gian thực" : "Real-Time Push Alerts"}
                    </span>
                    <button
                      type="button"
                      onClick={handleEnableBrowserNotifications}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                    >
                      {lang === "vi" ? "Bật thông báo đẩy" : "Enable Push"}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {alerts.map((al) => (
                      <div key={al.id} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{al.title}</span>
                          <span className="text-[11px] text-slate-400 shrink-0">{al.time}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{al.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveNav("automation")}
              className="inline-flex items-center gap-1.5 min-h-[36px] lg:min-h-[38px] px-3 sm:px-3.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.actions.newCampaign}</span>
              <span className="sm:hidden">{lang === "vi" ? "Tự chạy" : "Auto"}</span>
            </button>
          </div>
        </header>

        {authError && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="font-medium">
              {lang === "vi" ? "Đóng" : "Dismiss"}
            </button>
          </div>
        )}

        <main className="flex-1 p-3.5 sm:p-6 max-w-[1360px] w-full mx-auto pb-28 lg:pb-16">
          {activeNav === "overview" && (
            <OverviewView
              lang={lang}
              fanpages={fanpages}
              posts={posts}
              contacts={contacts}
              activePersonaName={persona.name}
              activeScenariosCount={scenarios.filter((s) => s.enabled).length}
              autoPilotEnabled={autoPilotEnabled}
              nextAutoTickSeconds={nextAutoTickSeconds}
              onQuickLaunchTopic={(topic) => {
                setLaunchTopic(topic);
                handleDeepJump("ai-studio", "trend");
              }}
              onNavigateScheduler={() => handleDeepJump("scheduler", "schedule")}
              onNavigateAutomation={() => handleDeepJump("automation")}
              onDeepJump={handleDeepJump}
              onApplyRoarPreset={handleApplyRoarPreset}
            />
          )}

          {activeNav === "automation" && (
            <AutomationView
              key={`auto-${workspaceVersion}`}
              lang={lang}
              initialTab={automationInitialTab}
              scenarios={scenarios}
              executionLogs={executionLogs}
              trendRadar={INITIAL_TREND_RADAR}
              fanpages={fanpages}
              posts={posts}
              contacts={contacts}
              persona={persona}
              ownerId={ownerId}
              autoPilotEnabled={autoPilotEnabled}
              nextAutoTickSeconds={nextAutoTickSeconds}
              runningScenarioId={runningScenarioId}
              onToggleAutoPilot={() => setAutoPilotEnabled((v) => !v)}
              onToggleScenario={handleToggleScenario}
              onRunScenarioNow={handleRunScenarioNow}
              onAddScenarioWithPosts={handleAddScenarioWithPosts}
              onScheduleSinglePost={handleAddPost}
              onUpdatePostStatus={handleUpdatePostStatus}
              onImportContacts={handleImportContacts}
              onUpdateContact={handleUpdateContact}
            />
          )}

          {activeNav === "ai-studio" && (
            <AiStudioView
              key={`studio-${workspaceVersion}`}
              lang={lang}
              initialTopic={launchTopic}
              initialTab={studioInitialTab}
              persona={persona}
              fanpages={fanpages}
              onUpdatePersona={setPersona}
              onSchedulePost={handleAddPost}
            />
          )}

          {activeNav === "scheduler" && (
            <SchedulerView
              key={`sched-${workspaceVersion}`}
              lang={lang}
              initialTab={schedulerInitialTab}
              fanpages={fanpages}
              posts={posts}
              persona={persona}
              onAddFanpage={handleAddFanpage}
              onToggleFanpageFlag={handleToggleFanpageFlag}
              onAddPost={handleAddPost}
              onUpdatePostStatus={handleUpdatePostStatus}
              onDeletePost={handleDeletePost}
            />
          )}

          {activeNav === "network-crm" && (
            <NetworkCrmView
              key={`crm-${workspaceVersion}`}
              lang={lang}
              initialTab={crmInitialTab}
              contacts={contacts}
              fanpages={fanpages}
              posts={posts}
              persona={persona}
              antiBan={antiBan}
              ownerId={ownerId}
              onImportContacts={handleImportContacts}
              onUpdateContact={handleUpdateContact}
              onOpenSelfOrderPortal={openSelfOrderPortal}
            />
          )}

          {activeNav === "analytics" && (
            <AnalyticsView
              lang={lang}
              fanpages={fanpages}
              posts={posts}
              contacts={contacts}
            />
          )}

          {activeNav === "security-cloud" && (
            <SecurityCloudView
              lang={lang}
              antiBan={antiBan}
              twoFactorEnabled={twoFactorEnabled}
              twoFactorVerified={twoFactorVerified}
              offlineMode={offlineMode}
              pendingOfflineSyncCount={pendingOfflineSyncCount}
              backups={backups}
              isAuthenticated={Boolean(user)}
              onUpdateAntiBan={setAntiBan}
              onToggleTwoFactor={(enabled, verified) => {
                setTwoFactorEnabled(enabled);
                setTwoFactorVerified(verified);
              }}
              onToggleOfflineMode={setOfflineMode}
              onCreateBackup={handleCreateBackup}
              onExportWorkspaceJson={handleExportWorkspaceJson}
              onImportWorkspaceJson={handleImportWorkspaceJson}
            />
          )}

          {activeNav === "admin-cms" && (
            <AdminCmsView
              lang={lang}
              currentRole={currentRole}
              team={team}
              posts={posts}
              auditLogs={auditLogs}
              onChangeMemberRole={(memberId, role) =>
                setTeam((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)))
              }
              onApprovePost={(postId) => handleUpdatePostStatus(postId, "scheduled")}
              onSubmitFeedback={handleSubmitFeedback}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (56px height, Natural Thumb Reach Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
      >
        {mobilePrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveNav(tab.id)}
              className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? "text-blue-600" : "text-slate-500"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            ["automation", "analytics", "security-cloud", "admin-cms"].includes(activeNav)
              ? "text-blue-600"
              : "text-slate-500"
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
            {lang === "vi" ? "Thêm" : "More"}
          </span>
        </button>
      </nav>

      <CommandPaletteModal
        open={cmdOpen}
        lang={lang}
        contacts={contacts}
        fanpages={fanpages}
        posts={posts}
        onClose={() => setCmdOpen(false)}
        onJump={handleDeepJump}
        onOpenSelfOrderPortal={openSelfOrderPortal}
      />
      <OfflineIndicator lang={lang} />
      <SupportChatWidget lang={lang} personaName={persona.name} />
    </div>
  );
}
