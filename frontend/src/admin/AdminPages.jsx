import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { LayoutDashboard, Users, FolderOpen, LayoutTemplate, Receipt, CreditCard, Sparkles, BarChart3, Settings, LifeBuoy, ArrowLeft, IndianRupee, Clock, CheckCircle2, Globe } from "lucide-react";
import { NavLink } from "react-router-dom";
import { Switch } from "../components/ui/switch";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { useApi, errMsg, inr, fmtDate } from "../lib/api";
import { MeProvider, useMe } from "../lib/me";
import { Shell, SignedInOnly } from "../dashboard/DashboardLayout";
import { StatusPill } from "../dashboard/Billing";

export const ADMIN_NAV = [
  ["/admin", "Overview", LayoutDashboard, true], ["/admin/users", "Users", Users], ["/admin/portfolios", "Portfolios", FolderOpen],
  ["/admin/templates", "Templates", LayoutTemplate], ["/admin/payments", "Payments", Receipt], ["/admin/subscriptions", "Subscriptions", CreditCard],
  ["/admin/ai-usage", "AI Usage", Sparkles], ["/admin/reports", "Reports", BarChart3], ["/admin/support", "Support", LifeBuoy], ["/admin/settings", "Settings", Settings],
];

export function useAdmin(path) {
  const api = useApi();
  const [data, setData] = useState(null);
  const load = useCallback(() => api.get(path).then((r) => setData(r.data)).catch((e) => toast.error(errMsg(e))), [api, path]);
  useEffect(() => { load(); }, [load]);
  return [data, load, api];
}

function AdminGate({ children }) {
  const { me, error } = useMe();
  if (error && !me) return <div className="p-10 text-center">{error}</div>;
  if (!me) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading…</div>;
  if (me.user.role !== "admin") return <div className="min-h-screen flex items-center justify-center p-6 text-center" data-testid="admin-forbidden"><div><h1 className="text-2xl font-bold">Admins only</h1><p className="text-slate-600 mt-2">You don't have access to this area.</p><a href="/dashboard" className="btn-primary mt-6">Go to dashboard</a></div></div>;
  return children;
}

export default function AdminLayout() {
  const back = <NavLink to="/dashboard" className="mt-4 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100" data-testid="admin-back"><ArrowLeft className="size-4" />Back to my dashboard</NavLink>;
  return <SignedInOnly><MeProvider><AdminGate><Shell items={ADMIN_NAV} extra={back} title="Admin"><span className="badge-soft !bg-slate-900 !text-white !border-slate-900">Admin</span></Shell></AdminGate></MeProvider></SignedInOnly>;
}

export const H = ({ children, sub }) => <div className="mb-6"><h1 className="text-3xl font-extrabold tracking-tight">{children}</h1>{sub && <p className="text-slate-600 mt-1 text-sm">{sub}</p>}</div>;
export const Table = ({ head, children, testid }) => (
  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white" data-testid={testid}>
    <table className="w-full text-sm"><thead className="bg-slate-50 text-left text-slate-500"><tr>{head.map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{children}</tbody></table>
  </div>
);
export const Td = ({ children, className = "" }) => <td className={`px-4 py-3 align-top ${className}`}>{children}</td>;

export function AdminOverview() {
  const [d] = useAdmin("/admin/overview");
  if (!d) return <p className="text-slate-500">Loading…</p>;
  const cards = [["Total users", d.total_users, Users], ["Total portfolios", d.total_portfolios, FolderOpen], ["Published portfolios", d.published_portfolios, Globe], ["Pending payments", d.pending_payments, Clock], ["Approved payments", d.approved_payments, CheckCircle2], ["Verified revenue", inr(d.verified_revenue), IndianRupee], ["Active subscriptions", d.active_subscriptions, CreditCard], ["AI generations (month / total)", `${d.ai_generations_month} / ${d.ai_generations_total}`, Sparkles]];
  return (
    <div><H sub="Live figures from the database. Revenue counts only admin-verified payments.">Admin overview</H>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">{cards.map(([l, v, I], i) => <div key={l} className="card-dash" data-testid={`admin-stat-${i}`}><div className="flex justify-between text-sm text-slate-500">{l}<I className="size-4 text-indigo-600" /></div><p className="font-display text-3xl font-extrabold mt-3">{v}</p></div>)}</div>
    </div>
  );
}

export function AdminUsers() {
  const [q, setQ] = useState("");
  const [d, load, api] = useAdmin(`/admin/users?q=${encodeURIComponent(q)}`);
  const [detail, setDetail] = useState(null);
  const act = async (fn, msg) => { try { await fn(); toast.success(msg); load(); } catch (e) { toast.error(errMsg(e)); } };
  const open = async (u) => { try { setDetail((await api.get(`/admin/users/${u.user_id}`)).data); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div><H>Users</H>
      <Input placeholder="Search email or name" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm mb-4 bg-white" data-testid="admin-user-search" />
      <Table head={["User", "Plan", "Portfolios", "Role", "Joined", "Status", ""]} testid="admin-users-table">
        {(d?.users || []).map((u) => (
          <tr key={u.user_id} data-testid={`admin-user-${u.user_id}`}>
            <Td><p className="font-medium">{u.full_name || "—"}</p><p className="text-xs text-slate-500">{u.email}</p></Td>
            <Td>{u.plan_name}</Td><Td>{u.portfolio_count}</Td>
            <Td><select value={u.role} onChange={(e) => act(() => api.patch(`/admin/users/${u.user_id}/role`, { role: e.target.value }), "Role updated")} className="border border-slate-200 rounded-md px-2 py-1 text-sm" data-testid={`role-select-${u.user_id}`}>{d.roles.map((r) => <option key={r}>{r}</option>)}</select></Td>
            <Td>{fmtDate(u.created_at)}</Td>
            <Td><div className="flex items-center gap-2"><Switch checked={!!u.suspended} onCheckedChange={(v) => act(() => api.patch(`/admin/users/${u.user_id}/suspend`, { suspended: v }), v ? "User suspended" : "User reactivated")} data-testid={`suspend-${u.user_id}`} /><span className="text-xs">{u.suspended ? "Suspended" : "Active"}</span></div></Td>
            <Td><button onClick={() => open(u)} className="text-indigo-600 font-semibold text-sm" data-testid={`user-detail-${u.user_id}`}>Details</button></Td>
          </tr>
        ))}
      </Table>
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {detail && <><DialogHeader><DialogTitle>{detail.user.full_name || detail.user.email}</DialogTitle></DialogHeader>
            <div className="text-sm space-y-1"><p>Email: {detail.user.email}</p><p>Plan: <b>{detail.plan.name}</b>{detail.subscription?.expires_at && ` (until ${fmtDate(detail.subscription.expires_at)})`}</p><p>AI used this month: {detail.ai_used}/{detail.plan.ai_limit}</p></div>
            <h3 className="font-semibold mt-4">Portfolios</h3>
            <ul className="text-sm space-y-1">{detail.portfolios.map((p) => <li key={p.id}>{p.title} — {p.status}{p.username && <> · <a className="text-indigo-600" href={`/p/${p.username}`} target="_blank" rel="noreferrer">/{p.username}</a></>}</li>)}{!detail.portfolios.length && <li className="text-slate-500">None</li>}</ul>
            <h3 className="font-semibold mt-4">Payments</h3>
            <ul className="text-sm space-y-1">{detail.payments.map((p) => <li key={p.id} className="flex justify-between"><span>{p.plan_name} {inr(p.amount)} · {p.transaction_reference}</span><StatusPill s={p.status} /></li>)}{!detail.payments.length && <li className="text-slate-500">None</li>}</ul></>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminPortfolios() {
  const [d, load, api] = useAdmin("/admin/portfolios");
  const unpub = async (id) => { try { await api.post(`/admin/portfolios/${id}/unpublish`); toast.success("Unpublished"); load(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div><H>Portfolios</H>
      <Table head={["Title", "Owner", "Template", "Username", "Status", "Updated", ""]} testid="admin-portfolios-table">
        {(d || []).map((p) => <tr key={p.id}><Td className="font-medium">{p.title}</Td><Td>{p.owner_email}</Td><Td>{p.template_id}</Td><Td>{p.username ? <a className="text-indigo-600" href={`/p/${p.username}`} target="_blank" rel="noreferrer">{p.username}</a> : "—"}</Td><Td className="capitalize">{p.status}</Td><Td>{fmtDate(p.updated_at)}</Td><Td>{p.status === "published" && <button onClick={() => unpub(p.id)} className="text-red-600 text-sm font-semibold" data-testid={`admin-unpublish-${p.id}`}>Unpublish</button>}</Td></tr>)}
      </Table>
    </div>
  );
}

export function AdminTemplates() {
  const [d, load, api] = useAdmin("/admin/templates");
  const patch = async (id, body) => { try { await api.patch(`/admin/templates/${id}`, body); toast.success("Template updated"); load(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div><H sub="Control which templates are available and which require a paid plan.">Templates</H>
      <Table head={["Template", "Premium", "Active"]} testid="admin-templates-table">
        {(d || []).map((t) => <tr key={t.id}><Td><p className="font-medium">{t.name}</p><p className="text-xs text-slate-500">{t.description}</p></Td><Td><Switch checked={t.is_premium} onCheckedChange={(v) => patch(t.id, { is_premium: v })} data-testid={`tpl-premium-${t.id}`} /></Td><Td><Switch checked={t.is_active} onCheckedChange={(v) => patch(t.id, { is_active: v })} data-testid={`tpl-active-${t.id}`} /></Td></tr>)}
      </Table>
    </div>
  );
}

export function AdminSubscriptions() {
  const [d] = useAdmin("/admin/subscriptions");
  return (
    <div><H sub="Created only when an admin approves a verified payment.">Subscriptions</H>
      <Table head={["User", "Plan", "Status", "Starts", "Expires"]} testid="admin-subs-table">
        {(d || []).map((s) => <tr key={s.id}><Td>{s.email}</Td><Td>{s.plan_name}</Td><Td className="capitalize">{s.status}</Td><Td>{fmtDate(s.starts_at)}</Td><Td>{s.expires_at ? fmtDate(s.expires_at) : "Lifetime"}</Td></tr>)}
      </Table>
    </div>
  );
}

export function AdminAI() {
  const [d] = useAdmin("/admin/ai-usage");
  if (!d) return <p className="text-slate-500">Loading…</p>;
  return (
    <div><H>AI Usage</H>
      <div className="grid gap-4 grid-cols-2 max-w-md mb-6"><div className="card-dash"><p className="text-sm text-slate-500">This month</p><p className="text-3xl font-extrabold font-display">{d.month}</p></div><div className="card-dash"><p className="text-sm text-slate-500">All time</p><p className="text-3xl font-extrabold font-display">{d.total}</p></div></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Table head={["Top users this month", "Generations"]}>{d.top_users.map((t) => <tr key={t.email}><Td>{t.email}</Td><Td>{t.count}</Td></tr>)}</Table>
        <Table head={["Recent", "User", "When"]}>{d.recent.map((r) => <tr key={r.id}><Td>{r.usage_type}</Td><Td>{r.email}</Td><Td>{fmtDate(r.created_at)}</Td></tr>)}</Table>
      </div>
    </div>
  );
}

export function AdminReports() {
  const [d] = useAdmin("/admin/reports");
  if (!d) return <p className="text-slate-500">Loading…</p>;
  return (
    <div className="space-y-8"><H sub="Based on verified (approved) payments only.">Reports</H>
      <div className="grid gap-6 lg:grid-cols-3">
        <Table head={["Month", "Verified revenue", "Payments"]} testid="report-revenue">{d.revenue_by_month.map((r) => <tr key={r.month}><Td>{r.month}</Td><Td>{inr(r.revenue)}</Td><Td>{r.count}</Td></tr>)}</Table>
        <Table head={["Month", "Sign-ups"]}>{d.signups_by_month.map((r) => <tr key={r.month}><Td>{r.month}</Td><Td>{r.count}</Td></tr>)}</Table>
        <Table head={["Payment status", "Count"]}>{Object.entries(d.payments_by_status).map(([k, v]) => <tr key={k}><Td className="capitalize">{k}</Td><Td>{v}</Td></tr>)}</Table>
      </div>
      <div><h2 className="font-semibold text-lg mb-3">Audit log</h2>
        <Table head={["When", "Action", "Target", "Details"]} testid="audit-log">{d.audit_logs.map((a) => <tr key={a.id}><Td className="whitespace-nowrap">{new Date(a.created_at).toLocaleString("en-IN")}</Td><Td className="font-mono text-xs">{a.action}</Td><Td className="font-mono text-xs">{a.target_id?.slice(0, 8)}</Td><Td className="text-xs text-slate-500 max-w-md truncate">{JSON.stringify(a.details)}</Td></tr>)}</Table>
      </div>
    </div>
  );
}

export function AdminSupport() {
  const [d, load, api] = useAdmin("/admin/support");
  const set = async (id, status) => { try { await api.patch(`/admin/support/${id}`, { status }); load(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div><H>Support requests</H>
      <Table head={["From", "Topic", "Message", "Date", "Status"]} testid="admin-support-table">
        {(d || []).map((s) => <tr key={s.id}><Td><p className="font-medium">{s.name}</p><p className="text-xs text-slate-500">{s.email}</p></Td><Td className="capitalize">{s.category}</Td><Td className="max-w-md"><p className="font-medium">{s.subject}</p><p className="text-slate-600 text-xs whitespace-pre-line">{s.message}</p></Td><Td>{fmtDate(s.created_at)}</Td><Td><select value={s.status} onChange={(e) => set(s.id, e.target.value)} className="border border-slate-200 rounded-md px-2 py-1 text-sm"><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></Td></tr>)}
      </Table>
    </div>
  );
}
