import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FolderOpen, Globe, FileEdit, Sparkles, PlusCircle, ArrowRight, Trash2, ExternalLink, Bell, Eye, FileDown } from "lucide-react";
import { useApi, errMsg, fmtDate } from "../lib/api";
import { useMe } from "../lib/me";
import { useSeo } from "../lib/seo";
import { TemplateThumb } from "../portfolio/Renderer";
import { TemplateGallery } from "../components/site/Shared";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "../components/ui/alert-dialog";

export function usePortfolios() {
  const api = useApi();
  const [list, setList] = useState(null);
  const load = () => api.get("/portfolios").then((r) => setList(r.data)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  return [list, load];
}

function Stat({ icon: I, label, value, testid, sub }) {
  return (
    <div className="card-dash" data-testid={testid}>
      <div className="flex items-center justify-between"><span className="text-sm text-slate-500">{label}</span><I className="size-4 text-indigo-600" /></div>
      <p className="mt-3 font-display text-3xl font-extrabold">{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

export function PortfolioCard({ p, onDelete }) {
  return (
    <div className="card-dash !p-3" data-testid={`portfolio-card-${p.id}`}>
      <Link to={`/dashboard/editor/${p.id}`}><TemplateThumbOf p={p} /></Link>
      <div className="px-2 pt-3 pb-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold truncate">{p.title}</h3>
          <p className="text-xs text-slate-500">Updated {fmtDate(p.updated_at)}{p.status === "published" && <> · <span data-testid={`portfolio-views-${p.id}`}>{p.views_7d || 0} {p.views_7d === 1 ? "view" : "views"} this week</span></>}</p>
        </div>
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${p.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`} data-testid={`portfolio-status-${p.id}`}>{p.status === "published" ? "Published" : "Draft"}</span>
      </div>
      <div className="px-2 pt-2 flex gap-2">
        <Link to={`/dashboard/editor/${p.id}`} className="btn-secondary !py-1.5 !px-3 flex-1" data-testid={`portfolio-edit-${p.id}`}><FileEdit className="size-4" />Edit</Link>
        <Link to={`/resume/${p.id}`} target="_blank" className="btn-secondary !py-1.5 !px-3" data-testid={`portfolio-resume-${p.id}`} aria-label="Resume PDF" title="Download resume PDF"><FileDown className="size-4" /></Link>
        {p.status === "published" && <a href={`/p/${p.username}`} target="_blank" rel="noreferrer" className="btn-secondary !py-1.5 !px-3" data-testid={`portfolio-view-${p.id}`} aria-label="View"><ExternalLink className="size-4" /></a>}
        {onDelete && (
          <AlertDialog>
            <AlertDialogTrigger asChild><button className="btn-secondary !py-1.5 !px-3 hover:!text-red-600" data-testid={`portfolio-delete-${p.id}`} aria-label="Delete"><Trash2 className="size-4" /></button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Delete this portfolio?</AlertDialogTitle><AlertDialogDescription>This permanently removes “{p.title}” and frees its username.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => onDelete(p)} className="bg-red-600 hover:bg-red-700" data-testid="confirm-delete">Delete</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}

function TemplateThumbOf({ p }) {
  return <div className="rounded-xl overflow-hidden"><TemplateThumb portfolio={p} height={170} /></div>;
}

function Notifications() {
  const api = useApi();
  const { refresh } = useMe();
  const [items, setItems] = useState([]);
  useEffect(() => { api.get("/notifications").then((r) => setItems(r.data)).catch(() => {}); }, [api]);
  if (!items.length) return null;
  const markRead = async () => { try { await api.post("/notifications/read"); setItems(items.map((n) => ({ ...n, read: true }))); refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="card-dash" data-testid="notifications-panel">
      <div className="flex items-center justify-between"><h2 className="font-semibold flex items-center gap-2"><Bell className="size-4 text-indigo-600" />Notifications</h2>{items.some((n) => !n.read) && <button onClick={markRead} className="text-xs font-semibold text-indigo-600" data-testid="notif-mark-read">Mark all read</button>}</div>
      <ul className="mt-4 space-y-3">{items.slice(0, 5).map((n) => <li key={n.id} className={`text-sm border-l-2 pl-3 ${n.read ? "border-slate-200 text-slate-500" : "border-indigo-600"}`}><p className="font-semibold">{n.title}</p><p>{n.message}</p><p className="text-xs text-slate-400 mt-0.5">{fmtDate(n.created_at)}</p></li>)}</ul>
    </div>
  );
}

export function Overview() {
  useSeo("Dashboard — Portify AI");
  const { me } = useMe();
  const [list] = usePortfolios();
  const name = me.user.full_name || me.user.email?.split("@")[0] || "there";
  const published = (list || []).filter((p) => p.status === "published").length;
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div><p className="eyebrow">Overview</p><h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-2" data-testid="welcome-heading">Welcome, {name}</h1><p className="text-slate-600 mt-1">{me.user.email}</p></div>
        <Link to="/dashboard/create" className="btn-primary" data-testid="quick-create-btn"><PlusCircle className="size-4" />Create portfolio</Link>
      </div>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Stat icon={FolderOpen} label="Total portfolios" value={list ? list.length : "–"} testid="stat-total" sub={`Limit ${me.plan.max_portfolios}`} />
        <Stat icon={Globe} label="Published" value={list ? published : "–"} testid="stat-published" />
        <Stat icon={FileEdit} label="Drafts" value={list ? list.length - published : "–"} testid="stat-drafts" />
        <Stat icon={Eye} label="Views (7 days)" value={list ? list.reduce((a, p) => a + (p.views_7d || 0), 0) : "–"} testid="stat-views" sub="Unique visitors per day" />
        <Stat icon={Sparkles} label="AI generations" value={`${me.ai_used}/${me.plan.ai_limit}`} testid="stat-ai" sub="This month" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-lg">Recent portfolios</h2><Link to="/dashboard/portfolios" className="text-sm font-semibold text-indigo-600 inline-flex items-center gap-1">View all <ArrowRight className="size-4" /></Link></div>
          {list && list.length === 0 && <div className="card-dash text-center py-12" data-testid="empty-portfolios"><p className="text-slate-600">You haven't created a portfolio yet.</p><Link to="/dashboard/create" className="btn-primary mt-4">Create your first portfolio</Link></div>}
          <div className="grid gap-4 sm:grid-cols-2">{(list || []).slice(0, 4).map((p) => <PortfolioCard key={p.id} p={p} />)}</div>
        </div>
        <div className="space-y-6">
          <div className="card-dash" data-testid="plan-summary">
            <p className="text-sm text-slate-500">Current plan</p>
            <p className="font-display text-2xl font-extrabold mt-1">{me.plan.name}</p>
            {me.subscription?.expires_at && <p className="text-xs text-slate-500 mt-1">Valid until {fmtDate(me.subscription.expires_at)}</p>}
            <Link to="/dashboard/subscription" className="btn-secondary w-full mt-4" data-testid="manage-plan-btn">Manage plan</Link>
          </div>
          <Notifications />
        </div>
      </div>
    </div>
  );
}

export function MyPortfolios() {
  useSeo("My Portfolios — Portify AI");
  const api = useApi();
  const { refresh } = useMe();
  const [list, load] = usePortfolios();
  const del = async (p) => { try { await api.delete(`/portfolios/${p.id}`); toast.success("Portfolio deleted"); load(); refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-extrabold tracking-tight">My Portfolios</h1><Link to="/dashboard/create" className="btn-primary" data-testid="portfolios-create-btn"><PlusCircle className="size-4" />New</Link></div>
      {list && list.length === 0 && <div className="card-dash text-center py-12"><p className="text-slate-600">No portfolios yet.</p></div>}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{(list || []).map((p) => <PortfolioCard key={p.id} p={p} onDelete={del} />)}</div>
    </div>
  );
}

export function DashTemplates() {
  const navigate = useNavigate();
  const { me } = useMe();
  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-extrabold tracking-tight">Templates</h1><p className="text-slate-600 mt-1">{me.plan.premium_templates ? "All templates are unlocked on your plan." : "Premium templates need the Pro or Premium plan."}</p></div>
      <TemplateGallery locked={!me.plan.premium_templates} onUse={(t) => (t.is_premium && !me.plan.premium_templates ? navigate("/dashboard/subscription") : navigate(`/dashboard/create?template=${t.id}`))} />
    </div>
  );
}
