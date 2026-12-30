import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Image as ImageIcon, ShieldAlert, Upload, Loader2, Copy } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { Checkbox } from "../components/ui/checkbox";
import { Switch } from "../components/ui/switch";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { errMsg, inr, fmtDate, blobUrl } from "../lib/api";
import { StatusPill } from "../dashboard/Billing";
import { F } from "../dashboard/fields";
import { useAdmin, H, Table, Td } from "./AdminPages";

const FILTERS = ["pending", "approved", "rejected", "refunded", ""];

function ProofImage({ api, id }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let u; blobUrl(api, `/files/${id}`).then((x) => { u = x; setUrl(x); }).catch(() => setUrl("err")); return () => u && URL.revokeObjectURL(u); }, [api, id]);
  if (url === "err") return <p className="text-sm text-red-600">Could not load screenshot.</p>;
  return url ? <img src={url} alt="Payment screenshot" className="max-h-80 rounded-lg border" data-testid="proof-image" /> : <Loader2 className="size-5 animate-spin" />;
}

function ReviewDialog({ p, api, onClose, onDone }) {
  const [note, setNote] = useState(p?.admin_note || "");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setNote(p?.admin_note || ""); setConfirmed(false); }, [p]);
  if (!p) return null;
  const act = async (action) => {
    setBusy(true);
    try {
      if (action === "note") await api.patch(`/admin/payments/${p.id}/note`, { note });
      else await api.post(`/admin/payments/${p.id}/${action}`, { note });
      toast.success(action === "note" ? "Note saved" : `Payment ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "refunded"}`);
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="payment-review-dialog">
        <DialogHeader><DialogTitle>Review payment</DialogTitle></DialogHeader>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <p><span className="text-slate-500">Customer:</span> {p.customer_name || "—"}</p>
          <p><span className="text-slate-500">Email:</span> {p.customer_email}</p>
          <p><span className="text-slate-500">Plan:</span> {p.plan_name}</p>
          <p><span className="text-slate-500">Amount:</span> <b>{inr(p.amount)}</b></p>
          <p className="flex items-center gap-1"><span className="text-slate-500">UTR:</span> <b className="font-mono" data-testid="review-utr">{p.transaction_reference}</b><button onClick={() => navigator.clipboard.writeText(p.transaction_reference)} aria-label="Copy UTR"><Copy className="size-3.5 text-indigo-600" /></button></p>
          <p><span className="text-slate-500">Paid on:</span> {fmtDate(p.payment_date)}</p>
          <p><span className="text-slate-500">Submitted:</span> {new Date(p.created_at).toLocaleString("en-IN")}</p>
          <p><span className="text-slate-500">Status:</span> <StatusPill s={p.status} /></p>
          {p.verified_at && <p className="sm:col-span-2"><span className="text-slate-500">Verified by:</span> {p.verified_by_email} on {new Date(p.verified_at).toLocaleString("en-IN")}</p>}
        </div>
        {p.duplicate_utr_count > 0 && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3" data-testid="dup-utr-warning">Warning: {p.duplicate_utr_count} other submission(s) use this UTR.</p>}
        <div><p className="text-sm font-semibold mb-2">Screenshot</p>{p.proof_file_id ? <ProofImage api={api} id={p.proof_file_id} /> : <p className="text-sm text-slate-500">No screenshot provided.</p>}</div>
        <F label="Internal note (required for rejection)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} data-testid="review-note" /></F>
        {p.status === "pending" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
            <p className="flex gap-2"><ShieldAlert className="size-4 shrink-0 mt-0.5" />Before approving, open your official UPI / bank statement and confirm a credit of exactly {inr(p.amount)} with UTR {p.transaction_reference}. A screenshot alone is never proof.</p>
            <label className="flex items-center gap-2 font-medium"><Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} data-testid="review-confirm-checkbox" />I verified this UTR and amount in the official account statement.</label>
          </div>
        )}
        <DialogFooter className="flex-wrap gap-2">
          <button onClick={() => act("note")} disabled={busy} className="btn-secondary" data-testid="review-save-note">Save note</button>
          {p.status === "pending" && <button onClick={() => act("reject")} disabled={busy || !note.trim()} className="btn-secondary !text-red-600" data-testid="review-reject">Reject</button>}
          {p.status === "pending" && <button onClick={() => act("approve")} disabled={busy || !confirmed} className="btn-primary !bg-emerald-600 hover:!bg-emerald-700" data-testid="review-approve">Approve & activate plan</button>}
          {p.status === "approved" && <button onClick={() => act("refund")} disabled={busy} className="btn-secondary" data-testid="review-refund">Mark refunded</button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminPayments() {
  const [filter, setFilter] = useState("pending");
  const [d, load, api] = useAdmin(`/admin/payments?status=${filter}`);
  const [sel, setSel] = useState(null);
  return (
    <div><H sub="Approve only after confirming the credit in your authorised UPI account statement.">Payments</H>
      <div className="flex flex-wrap gap-2 mb-4">{FILTERS.map((f) => <button key={f || "all"} onClick={() => setFilter(f)} data-testid={`pay-filter-${f || "all"}`} className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${filter === f ? "bg-indigo-600 text-white" : "bg-white border border-slate-200"}`}>{f || "All"}</button>)}</div>
      <Table head={["Customer", "Plan", "Amount", "UTR", "Proof", "Submitted", "Status", ""]} testid="admin-payments-table">
        {(d || []).map((p) => (
          <tr key={p.id} data-testid={`admin-payment-${p.id}`}>
            <Td><p className="font-medium">{p.customer_name || "—"}</p><p className="text-xs text-slate-500">{p.customer_email}</p></Td>
            <Td>{p.plan_name}</Td><Td className="font-semibold">{inr(p.amount)}</Td>
            <Td className="font-mono text-xs">{p.transaction_reference}{p.duplicate_utr_count > 0 && <span className="block text-red-600">dup ×{p.duplicate_utr_count}</span>}</Td>
            <Td>{p.proof_file_id ? <ImageIcon className="size-4 text-indigo-600" /> : "—"}</Td>
            <Td className="whitespace-nowrap">{fmtDate(p.created_at)}</Td><Td><StatusPill s={p.status} /></Td>
            <Td><button onClick={() => setSel(p)} className="text-indigo-600 font-semibold" data-testid={`review-btn-${p.id}`}>Review</button></Td>
          </tr>
        ))}
      </Table>
      {d && d.length === 0 && <p className="text-sm text-slate-500 mt-4" data-testid="no-admin-payments">No payments in this view.</p>}
      <ReviewDialog p={sel} api={api} onClose={() => setSel(null)} onDone={() => { setSel(null); load(); }} />
    </div>
  );
}

function QrSettings({ api, payment, reload }) {
  const ref = useRef();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (payment.upi_qr_file_id) blobUrl(api, "/checkout/qr").then(setPreview).catch(() => {}); }, [api, payment.upi_qr_file_id]);
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 5 * 1024 * 1024) return toast.error("QR must be an image under 5 MB.");
    setBusy(true);
    try { const fd = new FormData(); fd.append("file", f); await api.post("/admin/settings/qr", fd); toast.success("Payment QR updated"); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <div className="card-dash hover:!border-slate-200" data-testid="qr-settings">
      <h2 className="font-semibold text-lg">UPI payment QR</h2>
      <p className="text-sm text-slate-600 mt-1">Upload your real UPI QR image. It's stored privately and shown only on the checkout page to signed-in customers. The original file is served unmodified.</p>
      <div className="mt-4 flex flex-col sm:flex-row gap-6 items-start">
        <div className="w-56 h-56 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">{preview ? <img src={preview} alt="Current QR" className="w-full h-full object-contain" data-testid="admin-qr-preview" /> : <span className="text-sm text-slate-400 text-center px-4" data-testid="admin-qr-missing">No QR uploaded — checkout is disabled until you add one.</span>}</div>
        <button onClick={() => ref.current.click()} disabled={busy} className="btn-primary" data-testid="admin-qr-upload">{busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{payment.upi_qr_file_id ? "Replace QR" : "Upload QR"}</button>
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={upload} />
        {payment.qr_file && <div className="text-xs text-slate-500 space-y-1" data-testid="admin-qr-meta"><p>File: <b className="text-slate-700">{payment.qr_file.original_filename}</b></p><p>{Math.round(payment.qr_file.size / 1024)} KB · {payment.qr_file.content_type}</p><p>Uploaded {fmtDate(payment.qr_file.created_at)}</p><p className={payment.manual_payment_enabled ? "text-emerald-600" : "text-amber-600"}>{payment.manual_payment_enabled ? "Shown at checkout" : "Manual UPI payments disabled"}</p></div>}
      </div>
    </div>
  );
}

function PlanEditor({ plan, api, reload }) {
  const [f, setF] = useState({ ...plan, featuresText: plan.features.join("\n") });
  const num = (k) => (e) => setF({ ...f, [k]: Number(e.target.value) });
  const save = async () => {
    const { featuresText, ...rest } = f;
    try { await api.put(`/admin/plans/${plan.id}`, { ...rest, features: featuresText.split("\n").map((s) => s.trim()).filter(Boolean) }); toast.success(`${plan.name} saved`); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const flag = (k, l) => <label className="flex items-center gap-2 text-sm"><Switch checked={!!f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v })} data-testid={`plan-${plan.id}-${k}`} />{l}</label>;
  return (
    <div className="card-dash hover:!border-slate-200 space-y-3" data-testid={`plan-editor-${plan.id}`}>
      <h3 className="font-semibold">{plan.name} <span className="text-xs text-slate-500 font-normal">({plan.billing_type})</span></h3>
      <div className="grid grid-cols-3 gap-3">
        <F label="Price ₹"><Input type="number" min={0} value={f.price} disabled={plan.id === "free"} onChange={num("price")} data-testid={`plan-${plan.id}-price`} /></F>
        <F label="AI / month"><Input type="number" min={0} value={f.ai_limit} onChange={num("ai_limit")} data-testid={`plan-${plan.id}-ai`} /></F>
        <F label="Portfolios"><Input type="number" min={0} value={f.max_portfolios} onChange={num("max_portfolios")} data-testid={`plan-${plan.id}-max`} /></F>
      </div>
      <div className="grid grid-cols-2 gap-2">{flag("premium_templates", "Premium templates")}{flag("remove_branding", "Remove branding")}{flag("can_publish", "Publishing")}{flag("advanced_customization", "Advanced custom.")}{flag("priority_support", "Priority support")}{plan.id !== "free" && flag("is_active", "Plan active")}</div>
      <F label="Features shown on pricing (one per line)"><Textarea rows={4} value={f.featuresText} onChange={(e) => setF({ ...f, featuresText: e.target.value })} /></F>
      <button onClick={save} className="btn-primary !py-2" data-testid={`plan-${plan.id}-save`}>Save plan</button>
    </div>
  );
}

export function AdminSettings() {
  const [d, load, api] = useAdmin("/admin/settings");
  const [pay, setPay] = useState(null);
  const [plat, setPlat] = useState(null);
  useEffect(() => { if (d) { setPay(d.payment); setPlat(d.platform); } }, [d]);
  if (!d || !pay || !plat) return <p className="text-slate-500">Loading…</p>;
  const savePay = async () => { try { await api.put("/admin/settings/payment", { payment_instructions: pay.payment_instructions, manual_payment_enabled: pay.manual_payment_enabled, upi_id: pay.upi_id, payee_name: pay.payee_name }); toast.success("Payment settings saved"); load(); } catch (e) { toast.error(errMsg(e)); } };
  const savePlat = async () => { try { await api.put("/admin/settings/platform", { domain: plat.domain.trim().toLowerCase(), domain_live: plat.domain_live }); toast.success("Platform settings saved"); load(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="space-y-8"><H>Settings</H>
      <QrSettings api={api} payment={d.payment} reload={load} />
      <div className="card-dash hover:!border-slate-200 space-y-4 max-w-3xl" data-testid="payment-settings">
        <h2 className="font-semibold text-lg">Manual UPI payments</h2>
        <label className="flex items-center gap-2 text-sm"><Switch checked={pay.manual_payment_enabled} onCheckedChange={(v) => setPay({ ...pay, manual_payment_enabled: v })} data-testid="manual-payment-toggle" />Accept manual UPI payments</label>
        <div className="grid sm:grid-cols-2 gap-4"><F label="UPI ID (optional, shown at checkout)"><Input value={pay.upi_id} onChange={(e) => setPay({ ...pay, upi_id: e.target.value })} data-testid="upi-id-input" /></F><F label="Payee name (optional)"><Input value={pay.payee_name} onChange={(e) => setPay({ ...pay, payee_name: e.target.value })} data-testid="payee-input" /></F></div>
        <F label="Payment instructions"><Textarea rows={5} value={pay.payment_instructions} onChange={(e) => setPay({ ...pay, payment_instructions: e.target.value })} data-testid="instructions-input" /></F>
        <button onClick={savePay} className="btn-primary" data-testid="save-payment-settings">Save payment settings</button>
      </div>
      <div className="card-dash hover:!border-slate-200 space-y-4 max-w-3xl" data-testid="platform-settings">
        <h2 className="font-semibold text-lg">Publishing domain</h2>
        <p className="text-sm text-slate-600">Set your platform domain (e.g. portifyai.in). Turn on “live” only after wildcard DNS (*.yourdomain → this app) and hosting are configured. Until then users share their /p/username link.</p>
        <F label="Platform domain"><Input value={plat.domain} onChange={(e) => setPlat({ ...plat, domain: e.target.value })} placeholder="portifyai.in" data-testid="domain-input" /></F>
        <label className="flex items-center gap-2 text-sm"><Switch checked={plat.domain_live} onCheckedChange={(v) => setPlat({ ...plat, domain_live: v })} data-testid="domain-live-toggle" />Wildcard subdomains are configured and live</label>
        <button onClick={savePlat} className="btn-primary" data-testid="save-platform-settings">Save domain settings</button>
      </div>
      <div><h2 className="font-semibold text-lg mb-3">Plans & entitlements</h2><div className="grid gap-6 lg:grid-cols-3">{d.plans.map((p) => <PlanEditor key={p.id} plan={p} api={api} reload={load} />)}</div></div>
    </div>
  );
}
