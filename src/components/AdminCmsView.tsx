import React, { useState } from "react";
import { CheckCircle2, MessageSquarePlus, Shield, Users } from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type {
  CmsAuditLog,
  Language,
  ScheduledPost,
  TeamMember,
  UserRole,
} from "../types/app";

interface AdminCmsViewProps {
  lang: Language;
  currentRole: UserRole;
  team: TeamMember[];
  posts: ScheduledPost[];
  auditLogs: CmsAuditLog[];
  onChangeMemberRole: (memberId: string, role: UserRole) => void;
  onApprovePost: (postId: string) => void;
  onSubmitFeedback: (details: string) => void;
}

const ROLE_DESCRIPTIONS: Record<UserRole, { vi: string; en: string }> = {
  admin: {
    vi: "Toàn quyền hệ thống, phân quyền, bảo mật 2FA và sao lưu đám mây",
    en: "Full system control, RBAC permissions, 2FA, and cloud backup governance",
  },
  manager: {
    vi: "Phê duyệt nội dung, quản lý đa fanpage và xuất báo cáo",
    en: "Approve content, manage multi-fanpage routing, and export analytics",
  },
  editor: {
    vi: "Sáng tạo nội dung AI Studio và đề xuất lịch đăng (cần duyệt)",
    en: "Create AI Studio assets and draft scheduled posts for approval",
  },
  viewer: {
    vi: "Chỉ xem báo cáo hiệu suất và số liệu thống kê",
    en: "Read-only access to performance reports and dashboards",
  },
};

export function AdminCmsView({
  lang,
  currentRole,
  team,
  posts,
  auditLogs,
  onChangeMemberRole,
  onApprovePost,
  onSubmitFeedback,
}: AdminCmsViewProps) {
  const t = TRANSLATIONS[lang].cms;
  const [activeTab, setActiveTab] = useState<"team" | "approval" | "audit" | "feedback">("team");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const pendingPosts = posts.filter((p) => p.status === "pending_approval" || p.status === "draft");

  const handleFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    onSubmitFeedback(feedbackText.trim());
    setFeedbackText("");
    setFeedbackSent(true);
    setTimeout(() => setFeedbackSent(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start overflow-x-auto">
          {[
            { id: "team", label: t.teamTab },
            { id: "approval", label: `${t.approvalTab} (${pendingPosts.length})` },
            { id: "audit", label: t.auditTab },
            { id: "feedback", label: t.feedbackTab },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* RBAC Matrix Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(["admin", "manager", "editor", "viewer"] as UserRole[]).map((role) => (
          <div key={role} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 capitalize">{role}</span>
              {currentRole === role && (
                <span className="text-[11px] font-medium text-blue-700">
                  {lang === "vi" ? "Quyền hiện tại" : "Your role"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {ROLE_DESCRIPTIONS[role][lang]}
            </p>
          </div>
        ))}
      </div>

      {activeTab === "team" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>{t.teamTab}</span>
            </h2>
            <span className="text-xs text-slate-500">
              {team.length} {lang === "vi" ? "tài khoản quản trị" : "members"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="py-3 px-5 font-medium">{lang === "vi" ? "Thành viên" : "Member"}</th>
                  <th className="py-3 px-4 font-medium">2FA</th>
                  <th className="py-3 px-4 font-medium text-right">
                    {lang === "vi" ? "Fanpage phụ trách" : "Assigned Pages"}
                  </th>
                  <th className="py-3 px-5 font-medium text-right">
                    {lang === "vi" ? "Phân quyền RBAC" : "RBAC Role"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {team.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{member.displayName}</div>
                      <div className="text-xs text-slate-500">{member.lastActive}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {member.twoFactorEnabled ? (
                        <span className="text-emerald-700 font-medium">
                          {lang === "vi" ? "Đã bật" : "Enabled"}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-medium">
                          {lang === "vi" ? "Cần bật 2FA" : "Required"}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {member.assignedPages}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <select
                        value={member.role}
                        disabled={currentRole !== "admin"}
                        onChange={(e) => onChangeMemberRole(member.id, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800 disabled:opacity-50"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "approval" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">{t.approvalTab}</h2>
          </div>
          {pendingPosts.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {pendingPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">{post.title}</div>
                    <div className="text-xs text-slate-500">
                      {post.targetPage} · {post.scheduledAt}
                    </div>
                    <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApprovePost(post.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Phê duyệt & Lên lịch" : "Approve & Schedule"}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              {lang === "vi"
                ? "Tất cả nội dung đã được kiểm duyệt và sẵn sàng đăng tự động."
                : "All content items have been reviewed and approved."}
            </div>
          )}
        </div>
      )}

      {activeTab === "audit" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">{t.auditTab}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {log.action} · <span className="font-normal text-slate-500">{log.actorName}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{log.details}</div>
                </div>
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "feedback" && (
        <form
          onSubmit={handleFeedback}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === "vi"
                ? "Gửi phản hồi cải tiến thuật toán & trải nghiệm người dùng"
                : "Submit Product & Algorithm Improvement Feedback"}
            </h2>
          </div>
          <textarea
            rows={4}
            required
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Mô tả điểm cần tối ưu trong lịch đăng, chất lượng nội dung AI hoặc quy tắc chống khóa tài khoản..."
                : "Share feedback to refine scheduling rules, AI tone, or anti-ban thresholds..."
            }
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex items-center justify-between gap-3">
            {feedbackSent ? (
              <span className="text-xs font-medium text-emerald-700">
                {lang === "vi"
                  ? "Đã ghi nhận phản hồi vào nhật ký cải tiến hệ thống."
                  : "Feedback logged into the system improvement audit trail."}
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                {lang === "vi"
                  ? "Phản hồi được lưu trực tiếp vào Admin CMS & đồng bộ đám mây."
                  : "Stored in Admin CMS & synced to cloud audit logs."}
              </span>
            )}
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === "vi" ? "Gửi phản hồi" : "Submit Feedback"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
