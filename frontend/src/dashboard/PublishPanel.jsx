import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Globe, Copy, Info, Check, X, Loader2 } from "lucide-react";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { useApi, publicApi, errMsg } from "../lib/api";
import { F } from "./fields";

export function PublishPanel({ doc, update, setDoc, save }) {
  const api = useApi();
  const [username, setUsername] = useState(doc.username || "");
  const [check, setCheck] = useState(null);
  const [cfg, setCfg] = useState({ domain: "", domain_live: false });
  const [busy, setBusy] = useState(false);
  useEffect(() => { publicApi.get("/config/public").then((r) => setCfg(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    const u = username.trim().toLowerCase();
    if (!u) return setCheck(null);
    setCheck("checking");
    const t = setTimeout(() => api.get("/usernames/check", { params: { username: u, portfolio_id: doc.id } }).then((r) => setCheck(r.data)).catch(() => setCheck(null)), 450);
    return () => clearTimeout(t);
  }, [username, api, doc.id]);

  const publish = async () => {
    setBusy(true);
    try {
      if (!(await save())) return;
      const { data } = await api.post(`/portfolios/${doc.id}/publish`, { username: username.trim().toLowerCase() });
      setDoc((d) => ({ ...d, status: data.status, username: data.username }));
      toast.success("Portfolio published");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const unpublish = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/portfolios/${doc.id}/unpublish`); setDoc((d) => ({ ...d, status: data.status })); toast.success("Portfolio unpublished"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const previewUrl = doc.username ? `${window.location.origin}/p/${doc.username}` : "";
  const subUrl = doc.username && cfg.domain ? `https://${doc.username}.${cfg.domain}` : "";
  const copy = (u) => { navigator.clipboard.writeText(u); toast.success("Link copied"); };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Status</p>
        <p className={`font-semibold ${doc.status === "published" ? "text-emerald-600" : "text-slate-700"}`} data-testid="publish-status">{doc.status === "published" ? "Published" : "Draft (not public)"}</p>
      </div>
      <F label="Username (your portfolio address)">
        <div className="flex items-center rounded-md border border-input bg-white overflow-hidden">
          <Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} className="border-0 shadow-none focus-visible:ring-0" placeholder="rahul" data-testid="username-input" />
          <span className="px-3 text-sm text-slate-500 whitespace-nowrap">{cfg.domain ? `.${cfg.domain}` : "(link: /p/username)"}</span>
        </div>
        <p className="mt-1.5 text-xs min-h-4" data-testid="username-check">
          {check === "checking" && <span className="text-slate-500 inline-flex items-center gap-1"><Loader2 className="size-3 animate-spin" />Checking…</span>}
          {check && check !== "checking" && (check.available ? <span className="text-emerald-600 inline-flex items-center gap-1"><Check className="size-3" />Available</span> : <span className="text-red-600 inline-flex items-center gap-1"><X className="size-3" />{check.reason}</span>)}
        </p>
      </F>
      <F label="SEO title"><Input value={doc.seo_title} onChange={(e) => update({ seo_title: e.target.value })} placeholder="Rahul Sharma — Web Developer" data-testid="seo-title" /></F>
      <F label="SEO description"><Textarea rows={2} value={doc.seo_description} onChange={(e) => update({ seo_description: e.target.value })} data-testid="seo-description" /></F>
      <div className="flex flex-wrap gap-3">
        <button onClick={publish} disabled={busy || !check?.available} className="btn-primary" data-testid="publish-btn"><Globe className="size-4" />{doc.status === "published" ? "Publish changes" : "Publish"}</button>
        {doc.status === "published" && <button onClick={unpublish} disabled={busy} className="btn-secondary" data-testid="unpublish-btn">Unpublish</button>}
      </div>
      {doc.status === "published" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-800">Live link (works now)</p>
            <div className="flex items-center gap-2 mt-1"><a href={previewUrl} target="_blank" rel="noreferrer" className="text-sm text-emerald-700 underline break-all" data-testid="published-link">{previewUrl}</a><button onClick={() => copy(previewUrl)} aria-label="Copy" data-testid="copy-link"><Copy className="size-4 text-emerald-700" /></button></div>
          </div>
          <div className={`rounded-xl border p-4 ${cfg.domain_live ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`} data-testid="subdomain-info">
            <p className="text-sm font-semibold flex items-center gap-1.5"><Info className="size-4" />Subdomain address</p>
            {subUrl && <p className="text-sm break-all mt-1">{subUrl}</p>}
            <p className="text-xs mt-1 text-slate-600">{cfg.domain_live ? "Subdomain publishing is live." : "Subdomain publishing isn't live yet — the site owner must configure the platform domain with wildcard DNS and hosting. Use the live link above meanwhile."}</p>
          </div>
        </div>
      )}
    </div>
  );
}
