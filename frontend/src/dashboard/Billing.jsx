import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Copy, Upload, CheckCircle2, AlertTriangle, ShieldCheck, Clock, Loader2, Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { supabase } from "../lib/supabaseClient";
import { Input } from "../components/ui/input";
import { useApi, errMsg, inr, fmtDate, blobUrl } from "../lib/api";
import { useMe } from "../lib/me";
import { useSeo } from "../lib/seo";
import { PricingCards, FAQList } from "../components/site/Shared";
import { SupportForm } from "../components/site/SupportForm";
import { F, ImageUpload } from "./fields";

const localToday = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export const STATUS_STYLE = { pending: "bg-amber-50 text-amber-700", approved: "bg-emerald-50 text-emerald-700", rejected: "bg-red-50 text-red-700", refunded: "bg-slate-100 text-slate-700" };
export const StatusPill = ({ s, testid }) => <span data-testid={testid} className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${STATUS_STYLE[s] || "bg-slate-100"}`}>{s}</span>;

function Usage({ label, used, max }) {
  const pct = Math.min(100, Math.round((used / Math.max(max, 1)) * 100));
  return <div><div className="flex justify-between text-sm"><span>{label}</span><span className="font-semibold">{used} / {max}</span></div><div className="h-2 rounded-full bg-slate-100 mt-2"><div className="h-2 rounded-full bg-indigo-600" style={{ width: `${pct}%` }} /></div></div>;
}

export function Subscription() {
  useSeo("Subscription — Portify AI");
  const { me } = useMe();
  const navigate = useNavigate();
  const p = me.plan;
  const flags = [["Premium templates", p.premium_templates], ["Remove Portify AI branding", p.remove_branding], ["Portfolio publishing", p.can_publish], ["Advanced customization", p.advanced_customization], ["Priority support", p.priority_support]];
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Subscription</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card-dash lg:col-span-2" data-testid="current-plan-card">
          <p className="text-sm text-slate-500">Current plan</p>
          <p className="font-display text-3xl font-extrabold mt-1" data-testid="current-plan-name">{p.name}</p>
          <p className="text-sm text-slate-600 mt-1">{me.subscription ? (me.subscription.expires_at ? <>Active until <b>{fmtDate(me.subscription.expires_at)}</b> — renew manually by paying again.</> : "Lifetime access (one-time payment).") : "Free forever."}</p>
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 mt-6">
            {flags.map(([l, on]) => <p key={l} className={`text-sm flex items-center gap-2 ${on ? "" : "text-slate-400 line-through"}`}><CheckCircle2 className={`size-4 ${on ? "text-indigo-600" : "text-slate-300"}`} />{l}</p>)}
          </div>
        </div>
        <div className="card-dash space-y-5">
          <Usage label="AI generations (this month)" used={me.ai_used} max={p.ai_limit} />
          <Usage label="Portfolios" used={me.portfolio_count} max={p.max_portfolios} />
        </div>
      </div>
      <div>
        <h2 className="text-xl font-bold mb-2">Change plan</h2>
        <p className="text-sm text-slate-600 mb-6">Upgrades activate after your UPI payment is verified. To downgrade, simply don't renew Premium — you'll return to Free when it expires (contact support for anything else).</p>
        <PricingCards currentPlanId={p.id} onSelect={(plan) => navigate(`/dashboard/checkout/${plan.id}`)} />
      </div>
    </div>
  );
}

export function Checkout() {
  useSeo("Checkout — Portify AI");
  const { planId } = useParams();
  const api = useApi();
  const { me } = useMe();
  const [plan, setPlan] = useState(null);
  const [settings, setSettings] = useState(null);
  const [qr, setQr] = useState("");
  const [form, setForm] = useState({ utr: "", date: localToday(), file: null });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [loadError, setLoadError] = useState("");
  const loadQr = () => { setQr(""); blobUrl(api, "/checkout/qr").then(setQr).catch(() => setQr("err")); };

  useEffect(() => {
    api.get("/plans").then((r) => setPlan(r.data.find((p) => p.id === planId) || false)).catch((e) => setLoadError(errMsg(e)));
    api.get("/checkout/settings").then((r) => { setSettings(r.data); if (r.data.has_qr) loadQr(); }).catch((e) => setLoadError(errMsg(e)));
  }, [api, planId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => qr && qr !== "err" && URL.revokeObjectURL(qr), [qr]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.file && (form.file.size > 5 * 1024 * 1024 || !form.file.type.startsWith("image/"))) return toast.error("Screenshot must be an image under 5 MB.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("plan_id", planId); fd.append("transaction_reference", form.utr); fd.append("payment_date", form.date);
      if (form.file) fd.append("screenshot", form.file);
      const { data } = await api.post("/payments", fd);
      setDone(data);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  if (plan === false || (plan && plan.price <= 0)) return <div className="card-dash max-w-lg"><p>This plan can't be purchased.</p><Link to="/dashboard/subscription" className="btn-secondary mt-4">Back</Link></div>;
  if (loadError) return <div className="card-dash max-w-lg text-red-600" data-testid="checkout-error"><AlertTriangle className="size-5 mb-2" />{loadError}</div>;
  if (!plan || !settings) return <div className="text-slate-500 flex items-center gap-2" data-testid="checkout-loading"><Loader2 className="size-4 animate-spin" />Loading checkout…</div>;
  if (done) return (
    <div className="card-dash max-w-xl text-center py-12" data-testid="payment-submitted">
      <Clock className="size-12 text-amber-500 mx-auto" />
      <h1 className="text-2xl font-bold mt-4">Payment submitted</h1>
      <p className="text-slate-700 mt-2" data-testid="payment-submitted-message">Payment submitted successfully. Your payment is awaiting admin verification.</p>
      <p className="text-sm text-slate-500 mt-2">UTR {done.transaction_reference} · Status: <StatusPill s={done.status} testid="submitted-status" /></p>
      <p className="text-xs text-slate-500 mt-4">Your {plan.name} features unlock only after our team confirms the payment in our account statement. You'll get a notification here.</p>
      <Link to="/dashboard/payments" className="btn-primary mt-6" data-testid="go-payment-history">View payment history</Link>
    </div>
  );

  const unavailable = !settings.manual_payment_enabled || !settings.has_qr;
  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Checkout</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="card-dash hover:!border-slate-200">
          <p className="text-sm text-slate-500">Selected plan</p>
          <p className="font-display text-2xl font-extrabold" data-testid="checkout-plan">{plan.name}</p>
          <p className="mt-1"><span className="font-display text-4xl font-extrabold text-indigo-600" data-testid="checkout-amount">{inr(plan.price)}</span> <span className="text-slate-500">{plan.billing_type === "monthly" ? "for 30 days" : "one-time"}</span></p>
          <ol className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-semibold text-center" data-testid="checkout-steps">{["1. Scan & pay", "2. Submit UTR", "3. Admin verifies"].map((t, i) => <li key={t} className={`rounded-lg py-1.5 ${i === 0 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>{t}</li>)}</ol>
          {unavailable ? (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" data-testid="checkout-unavailable"><AlertTriangle className="size-4 inline mr-1" />UPI payments are temporarily unavailable — the payment QR hasn't been configured yet. Please check back soon or contact support.</div>
          ) : (
            <>
              <div className="mt-6 rounded-2xl border border-slate-200 p-4 bg-white flex justify-center">
                {qr === "err" ? <div className="w-64 h-64 flex flex-col items-center justify-center text-center text-sm text-red-600 gap-2" data-testid="checkout-qr-error"><AlertTriangle className="size-6" />Couldn't load the QR code.<button type="button" onClick={loadQr} className="btn-secondary !py-1.5">Retry</button></div>
                  : qr ? <img src={qr} alt="Portify AI UPI payment QR code" className="w-full max-w-[320px] h-auto object-contain" data-testid="checkout-qr" />
                  : <div className="w-64 h-64 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center"><Loader2 className="size-6 animate-spin text-slate-400" /></div>}
              </div>
              {qr && qr !== "err" && (
                <div className="mt-3 flex justify-center gap-2">
                  <Dialog>
                    <DialogTrigger asChild><button type="button" className="btn-secondary !py-2" data-testid="qr-enlarge-btn"><Maximize2 className="size-4" />Enlarge QR</button></DialogTrigger>
                    <DialogContent className="max-w-[min(92vw,640px)] p-4 sm:p-6" data-testid="qr-enlarged-dialog">
                      <DialogHeader><DialogTitle>Scan to pay {inr(plan.price)}</DialogTitle></DialogHeader>
                      <img src={qr} alt="Portify AI UPI payment QR code (enlarged)" className="w-full h-auto object-contain rounded-xl" data-testid="qr-enlarged-img" />
                      <p className="text-sm text-slate-600 text-center">Pay exactly <b>{inr(plan.price)}</b> for {plan.name}, then submit your UTR.</p>
                    </DialogContent>
                  </Dialog>
                </div>
              )}
              {settings.upi_id && <div className="mt-3 flex items-center justify-center gap-2 text-sm"><span className="text-slate-500">UPI ID:</span><span className="font-mono font-semibold" data-testid="checkout-upi-id">{settings.upi_id}</span><button onClick={() => { navigator.clipboard.writeText(settings.upi_id); toast.success("UPI ID copied"); }} aria-label="Copy UPI ID"><Copy className="size-4 text-indigo-600" /></button></div>}
              {settings.payee_name && <p className="text-center text-sm text-slate-500 mt-1">Payee: {settings.payee_name}</p>}
              <div className="mt-5 text-sm text-slate-700 whitespace-pre-line leading-relaxed" data-testid="checkout-instructions">{settings.payment_instructions}</div>
            </>
          )}
        </div>
        <form onSubmit={submit} className="card-dash hover:!border-slate-200 space-y-4" data-testid="payment-form">
          <h2 className="font-semibold text-lg">Submit your payment details</h2>
          <F label="Customer account"><Input value={me.user.email} disabled data-testid="pay-account" /></F>
          <div className="grid grid-cols-2 gap-4"><F label="Plan"><Input value={plan.name} disabled /></F><F label="Amount"><Input value={inr(plan.price)} disabled /></F></div>
          <F label="UPI transaction reference / UTR *"><Input required value={form.utr} onChange={(e) => setForm({ ...form, utr: e.target.value.replace(/\s/g, "") })} placeholder="12-digit UTR from your UPI app" data-testid="pay-utr" /></F>
          <F label="Payment date *"><Input required type="date" max={localToday()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} data-testid="pay-date" /></F>
          <F label="Payment screenshot (optional)">
            <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 px-4 py-3 cursor-pointer text-sm text-slate-600">
              <Upload className="size-4" />{form.file ? form.file.name : "Choose image (max 5 MB)"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} data-testid="pay-screenshot" />
            </label>
          </F>
          <p className="text-xs text-slate-500 flex gap-2"><ShieldCheck className="size-4 shrink-0 text-indigo-600" />A screenshot alone is not proof of payment. We verify every UTR and amount against our official account statement before activating your plan.</p>
          <button disabled={busy || unavailable} className="btn-primary w-full" data-testid="pay-submit">{busy ? "Submitting…" : "Submit payment"}</button>
        </form>
      </div>
    </div>
  );
}

export function PaymentHistory() {
  useSeo("Payment History — Portify AI");
  const api = useApi();
  const [list, setList] = useState(null);
  useEffect(() => { api.get("/payments").then((r) => setList(r.data)).catch((e) => toast.error(errMsg(e))); }, [api]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Payment History</h1>
      {list && list.length === 0 && <div className="card-dash text-center py-12 text-slate-600" data-testid="no-payments">No payments yet.</div>}
      <div className="space-y-3">
        {(list || []).map((p) => (
          <div key={p.id} className="card-dash !p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" data-testid={`payment-row-${p.id}`}>
            <div><p className="font-semibold">{p.plan_name} · {inr(p.amount)}</p><p className="text-xs text-slate-500 font-mono">UTR {p.transaction_reference} · paid {fmtDate(p.payment_date)} · submitted {fmtDate(p.created_at)}</p>{p.status === "rejected" && p.admin_note && <p className="text-sm text-red-600 mt-1">Reason: {p.admin_note}</p>}</div>
            <StatusPill s={p.status} testid={`payment-status-${p.id}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage() {
  useSeo("Settings — Portify AI");
  const api = useApi();
  const { me, refresh } = useMe();
  const [f, setF] = useState({ full_name: me.user.full_name || "", avatar_file_id: me.user.avatar_file_id || "" });
  const save = async () => { try { await api.put("/me", f); await refresh(); toast.success("Profile saved"); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
      <div className="card-dash max-w-2xl space-y-4 hover:!border-slate-200" data-testid="profile-settings">
        <h2 className="font-semibold text-lg">Profile</h2>
        <F label="Avatar"><ImageUpload round value={f.avatar_file_id} onChange={(v) => setF({ ...f, avatar_file_id: v })} kind="avatar" testid="settings-avatar" /></F>
        <F label="Display name"><Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} data-testid="settings-name" /></F>
        <F label="Email"><Input value={me.user.email} disabled /></F>
        <button onClick={save} className="btn-primary" data-testid="settings-save">Save profile</button>
      </div>
      <div className="card-dash max-w-2xl space-y-3"><h2 className="font-semibold text-lg">Account security</h2><p className="text-sm text-slate-600">To change your password, request a secure reset link sent to your account email.</p><button onClick={async () => { const { error } = await supabase.auth.resetPasswordForEmail(me.user.email, { redirectTo: `${window.location.origin}${process.env.PUBLIC_URL || ""}/update-password` }); if (error) toast.error(error.message); else toast.success("Password reset link sent. Check your email."); }} className="btn-secondary">Send password reset email</button></div>
    </div>
  );
}

export function HelpPage() {
  useSeo("Help & Support — Portify AI");
  const api = useApi();
  const { me } = useMe();
  const [mine, setMine] = useState([]);
  const load = () => api.get("/support/mine").then((r) => setMine(r.data)).catch(() => {});
  useEffect(() => { load(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  const topics = [["Payment support", "Paid but plan not active? Verification usually takes under 24 hours. Make sure the UTR you entered matches your UPI app exactly."], ["Account support", "Change your password or email from Settings → Account & security. Forgot password? Use “Forgot password” on the login page."], ["Publishing support", "Pick a unique username in the editor's Publish tab. Your live link works immediately; subdomains work once the platform domain is configured."]];
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Help & Support</h1>
      <div className="grid gap-4 md:grid-cols-3">{topics.map(([t, d]) => <div key={t} className="card-dash"><h3 className="font-semibold">{t}</h3><p className="text-sm text-slate-600 mt-2 leading-relaxed">{d}</p></div>)}</div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="card-dash hover:!border-slate-200"><h2 className="font-semibold text-lg mb-4">Contact support</h2><SupportForm defaultEmail={me.user.email} defaultName={me.user.full_name} onSent={load} /></div>
        <div><h2 className="font-semibold text-lg mb-2">FAQ</h2><FAQList />
          {mine.length > 0 && <div className="mt-8"><h3 className="font-semibold mb-3">Your requests</h3><ul className="space-y-2" data-testid="my-support-requests">{mine.map((s) => <li key={s.id} className="text-sm flex justify-between border-b border-slate-200 pb-2"><span>{s.subject}</span><span className="capitalize text-slate-500">{s.status.replace("_", " ")}</span></li>)}</ul></div>}
        </div>
      </div>
    </div>
  );
}
