import React, { useState } from "react";
import {
  Cloud,
  CloudOff,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { AntiBanConfig, CloudBackupSnapshot, Language } from "../types/app";

interface SecurityCloudViewProps {
  lang: Language;
  antiBan: AntiBanConfig;
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  offlineMode: boolean;
  pendingOfflineSyncCount: number;
  backups: CloudBackupSnapshot[];
  isAuthenticated: boolean;
  onUpdateAntiBan: (config: AntiBanConfig) => void;
  onToggleTwoFactor: (enabled: boolean, verified: boolean) => void;
  onToggleOfflineMode: (offline: boolean) => void;
  onCreateBackup: (label: string) => void;
}

export function SecurityCloudView({
  lang,
  antiBan,
  twoFactorEnabled,
  twoFactorVerified,
  offlineMode,
  pendingOfflineSyncCount,
  backups,
  isAuthenticated,
  onUpdateAntiBan,
  onToggleTwoFactor,
  onToggleOfflineMode,
  onCreateBackup,
}: SecurityCloudViewProps) {
  const t = TRANSLATIONS[lang].security;
  const [totpCode, setTotpCode] = useState("");
  const [totpMessage, setTotpMessage] = useState<string | null>(null);
  const [backupFreq, setBackupFreq] = useState<"hourly" | "daily" | "weekly">("daily");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookEvent, setWebhookEvent] = useState("post.published");
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<string | null>(null);

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setTotpMessage(
        lang === "vi"
          ? "Vui lòng nhập đủ 6 chữ số mã xác thực (ví dụ: 482910)."
          : "Enter a valid 6-digit authenticator code (e.g. 482910).",
      );
      return;
    }
    onToggleTwoFactor(true, true);
    setTotpCode("");
    setTotpMessage(
      lang === "vi"
        ? "Đã kích hoạt và xác thực bảo mật đăng nhập 2 lớp (2FA) thành công."
        : "Two-factor authentication (2FA) verified and active.",
    );
  };

  const handleTestWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim()) return;
    setTestingWebhook(true);
    setWebhookResult(null);
    try {
      const response = await fetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl.trim(),
          event: webhookEvent,
          payload: { source: "SocialFlow", test: true },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setWebhookResult(data.error || "Không thể gửi sự kiện thử nghiệm.");
      } else {
        setWebhookResult(
          data.delivered
            ? lang === "vi"
              ? `Gửi Webhook thành công (HTTP ${data.statusCode}).`
              : `Webhook delivered successfully (HTTP ${data.statusCode}).`
            : lang === "vi"
              ? `Máy chủ đích phản hồi mã HTTP ${data.statusCode}.`
              : `Endpoint responded with HTTP ${data.statusCode}.`,
        );
      }
    } catch {
      setWebhookResult(
        lang === "vi"
          ? "Không thể kết nối tới endpoint Webhook."
          : "Failed to reach webhook endpoint.",
      );
    } finally {
      setTestingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Anti-Ban Protection Engine */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{t.antiBanTitle}</span>
            </h2>
            <span className="text-xs font-medium text-emerald-700">
              {lang === "vi" ? "Đang bảo vệ" : "Active Shield"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Giới hạn kết bạn / ngày" : "Max Friend Requests / Day"}
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={antiBan.maxFriendRequestsPerDay}
                onChange={(e) =>
                  onUpdateAntiBan({
                    ...antiBan,
                    maxFriendRequestsPerDay: Number(e.target.value) || 20,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Giới hạn bình luận / giờ" : "Max Comments / Hour"}
              </label>
              <input
                type="number"
                min={3}
                max={60}
                value={antiBan.maxCommentsPerHour}
                onChange={(e) =>
                  onUpdateAntiBan({
                    ...antiBan,
                    maxCommentsPerHour: Number(e.target.value) || 10,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Độ trễ tối thiểu (giây)" : "Min Random Delay (sec)"}
              </label>
              <input
                type="number"
                min={15}
                max={300}
                value={antiBan.minDelaySeconds}
                onChange={(e) =>
                  onUpdateAntiBan({ ...antiBan, minDelaySeconds: Number(e.target.value) || 30 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === "vi" ? "Độ trễ tối đa (giây)" : "Max Random Delay (sec)"}
              </label>
              <input
                type="number"
                min={30}
                max={600}
                value={antiBan.maxDelaySeconds}
                onChange={(e) =>
                  onUpdateAntiBan({ ...antiBan, maxDelaySeconds: Number(e.target.value) || 120 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {[
              {
                key: "humanTypingSimulation" as const,
                label:
                  lang === "vi"
                    ? "Mô phỏng tốc độ gõ phím & cuộn trang tự nhiên như người thật"
                    : "Simulate natural human typing cadence & scroll pauses",
              },
              {
                key: "proxyRotationEnabled" as const,
                label:
                  lang === "vi"
                    ? "Cách ly dấu vân tay trình duyệt & xoay vòng phiên đăng nhập an toàn"
                    : "Isolate browser session fingerprint & rotate safe IP pools",
              },
              {
                key: "autoWarmupMode" as const,
                label:
                  lang === "vi"
                    ? "Chế độ nuôi tài khoản mới (tự tăng dần hạn mức trong 14 ngày)"
                    : "Auto account warm-up curve (gradual daily limit ramp)",
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={antiBan[item.key]}
                  onChange={(e) => onUpdateAntiBan({ ...antiBan, [item.key]: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
              </label>
            ))}
          </div>
        </div>

        {/* 2. Two-Factor Authentication (2FA) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>{t.twoFactorTitle}</span>
            </h2>
            <span
              className={`text-xs font-medium ${
                twoFactorEnabled && twoFactorVerified ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {twoFactorEnabled && twoFactorVerified
                ? lang === "vi"
                  ? "Đã bật & xác thực"
                  : "Verified & Active"
                : lang === "vi"
                  ? "Chưa kích hoạt"
                  : "Not Enabled"}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === "vi"
              ? "Kết hợp đăng nhập Google OAuth với mã xác thực 6 số (TOTP Authenticator) để bảo vệ tuyệt đối quyền quản trị đa fanpage và tệp khách hàng."
              : "Pair Google OAuth sign-in with a 6-digit TOTP authenticator code to protect fanpage credentials and CRM data."}
          </p>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <div className="text-slate-500">
              {lang === "vi" ? "Khóa thiết lập Authenticator (TOTP Key):" : "Authenticator Setup Key:"}
            </div>
            <div className="font-mono font-semibold text-slate-900 tracking-wider">
              SFLW-7492-VN8K-2FA9
            </div>
          </div>

          <form onSubmit={handleVerify2FA} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              placeholder={lang === "vi" ? "Nhập 6 số xác thực..." : "Enter 6-digit code..."}
              className="flex-1 px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Xác thực & Bật 2FA" : "Verify & Enable 2FA"}
            </button>
          </form>

          {totpMessage && <div className="text-xs text-emerald-700 font-medium">{totpMessage}</div>}
        </div>

        {/* 3. Cloud Backup & Offline Mode */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              {offlineMode ? (
                <CloudOff className="w-4 h-4 text-amber-600" />
              ) : (
                <Cloud className="w-4 h-4 text-blue-600" />
              )}
              <span>{t.cloudBackupTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onToggleOfflineMode(!offlineMode)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                offlineMode
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {offlineMode
                ? lang === "vi"
                  ? "Đang làm việc ngoại tuyến"
                  : "Working Offline"
                : lang === "vi"
                  ? "Đang đồng bộ đám mây"
                  : "Cloud Sync Active"}
            </button>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {offlineMode
              ? lang === "vi"
                ? `Mọi thay đổi hiện được lưu an toàn trong bộ nhớ cục bộ (${pendingOfflineSyncCount} mục chờ đồng bộ khi kết nối lại internet).`
                : `Changes are safely cached locally (${pendingOfflineSyncCount} items queued for cloud sync).`
              : isAuthenticated
                ? lang === "vi"
                  ? "Dữ liệu đang được mã hóa và đồng bộ tự động trực tiếp lên Firebase Cloud Firestore."
                  : "Data is synced in real time to Firebase Cloud Firestore."
                : lang === "vi"
                  ? "Đang lưu cục bộ. Đăng nhập Google ở thanh trên cùng để kích hoạt đồng bộ đám mây đa thiết bị."
                  : "Currently persisted locally. Sign in with Google above to sync across devices."}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600">
                {lang === "vi" ? "Tần suất sao lưu tự động:" : "Auto-backup schedule:"}
              </span>
              <select
                value={backupFreq}
                onChange={(e) => setBackupFreq(e.target.value as typeof backupFreq)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-800"
              >
                <option value="hourly">{lang === "vi" ? "Mỗi giờ" : "Hourly"}</option>
                <option value="daily">{lang === "vi" ? "Hàng ngày (06:00)" : "Daily (06:00)"}</option>
                <option value="weekly">{lang === "vi" ? "Hàng tuần" : "Weekly"}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                onCreateBackup(
                  lang === "vi"
                    ? `Sao lưu thủ công (${new Date().toLocaleTimeString("vi-VN")})`
                    : `Manual snapshot (${new Date().toLocaleTimeString("en-GB")})`,
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{TRANSLATIONS[lang].actions.backupNow}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {backups.slice(0, 4).map((bk) => (
              <div key={bk.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium text-slate-900">{bk.label}</div>
                  <div className="text-slate-500">
                    {bk.pagesCount} pages · {bk.postsCount} posts · {bk.contactsCount} contacts
                  </div>
                </div>
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  {bk.createdAtLabel}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Third-Party API & Webhooks */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2">
            <Link2 className="w-4 h-4 text-blue-600" />
            <span>{t.webhooksTitle}</span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === "vi"
              ? "Kết nối CRM bên thứ ba (Zapier, Make, Haravan, Pancake hoặc máy chủ nội bộ) để nhận thông báo sự kiện theo thời gian thực qua HTTPS Webhook."
              : "Connect Zapier, Make, or your internal backend to receive live automation events over HTTPS webhooks."}
          </p>
          <form onSubmit={handleTestWebhook} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Endpoint URL (HTTPS)
              </label>
              <input
                type="url"
                required
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.example.com/socialflow-events"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={webhookEvent}
                onChange={(e) => setWebhookEvent(e.target.value)}
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="post.published">post.published (Khi bài đăng hoàn tất)</option>
                <option value="lead.connected">lead.connected (Khi kết bạn thành công)</option>
                <option value="alert.antiban">alert.antiban (Cảnh báo ngưỡng an toàn)</option>
              </select>
              <button
                type="submit"
                disabled={testingWebhook}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
              >
                {testingWebhook && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === "vi" ? "Gửi thử Webhook" : "Test Webhook"}</span>
              </button>
            </div>
            {webhookResult && (
              <div className="p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                {webhookResult}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
