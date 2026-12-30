import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Wand2, Loader2, AlertTriangle, Check } from "lucide-react";
import { Textarea } from "../components/ui/textarea";
import { useApi, errMsg } from "../lib/api";
import { useMe } from "../lib/me";
import { useSeo } from "../lib/seo";
import { EMPTY_CONTENT, applyAI } from "../lib/ai";
import { F, ListEditor, LIST_FIELDS, PersonalFields, SocialFields, TypePicker, ThemePicker, TemplatePicker, LanguagesField } from "./fields";

const STEPS = ["Personal", "Professional", "Portfolio type", "Design", "Generate"];
const DRAFT_KEY = "portify-wizard-draft";

export function ProfessionalFields({ c, setC }) {
  const list = (k) => (v) => setC((x) => ({ ...x, [k]: v }));
  const block = (k, title, add) => (
    <div key={k}><h3 className="font-semibold mb-3">{title}</h3><ListEditor items={c[k]} onChange={list(k)} fields={LIST_FIELDS[k]} addLabel={add} testid={`list-${k}`} /></div>
  );
  return (
    <div className="space-y-8">
      <F label="About me (your own words — AI will polish it)"><Textarea rows={4} value={c.about} onChange={(e) => setC((x) => ({ ...x, about: e.target.value }))} data-testid="field-about" /></F>
      {block("education", "Education", "Add education")}
      {block("skills", "Skills", "Add skill")}
      {block("experience", "Work experience", "Add experience")}
      {block("projects", "Projects", "Add project")}
      {block("certifications", "Certifications", "Add certification")}
      {block("achievements", "Achievements", "Add achievement")}
      <div><h3 className="font-semibold mb-3">Languages</h3><LanguagesField c={c} setC={setC} /></div>
      <div><h3 className="font-semibold mb-3">Social links</h3><SocialFields c={c} setC={setC} /></div>
    </div>
  );
}

function loadDraft(key, template) {
  try {
    const d = JSON.parse(localStorage.getItem(key));
    if (d?.content) return { ...d, template_id: template || d.template_id };
  } catch {}
  return { content: structuredClone(EMPTY_CONTENT), portfolio_type: "student", theme: "light", template_id: template || "student-minimal", portfolioId: null };
}

export default function CreateWizard() {
  useSeo("Create Portfolio — Portify AI");
  const api = useApi();
  const navigate = useNavigate();
  const { me, refresh } = useMe();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  // One draft per account, so people sharing a browser never see each other's details.
  const draftKey = `${DRAFT_KEY}:${me.user.user_id}`;
  const [w, setW] = useState(() => loadDraft(draftKey, params.get("template")));
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  useEffect(() => { localStorage.setItem(draftKey, JSON.stringify(w)); }, [draftKey, w]);
  const setC = (fn) => setW((x) => ({ ...x, content: fn(x.content) }));
  const atLimit = !w.portfolioId && me.portfolio_count >= me.plan.max_portfolios;

  const payload = (content) => ({ title: `${content.personal.full_name || "My"} Portfolio`.trim().slice(0, 120), template_id: w.template_id, theme: w.theme, portfolio_type: w.portfolio_type, content });

  const ensureSaved = async () => {
    if (w.portfolioId) {
      try { await api.put(`/portfolios/${w.portfolioId}`, payload(w.content)); return w.portfolioId; }
      catch (e) { if (e.response?.status !== 404) throw e; } // deleted since the draft was saved: create a new one
    }
    const { data } = await api.post("/portfolios", payload(w.content));
    setW((x) => ({ ...x, portfolioId: data.id }));
    refresh();
    return data.id;
  };

  const generate = async () => {
    if (!w.content.personal.full_name.trim()) { setStep(0); return toast.error("Please add your full name first."); }
    setBusy(true); setAiError("");
    let pid;
    try { pid = await ensureSaved(); } catch (e) { setBusy(false); return setAiError(errMsg(e)); }
    try {
      const { data } = await api.post(`/portfolios/${pid}/generate`);
      const content = applyAI(w.content, data.generated);
      await api.put(`/portfolios/${pid}`, payload(content));
      localStorage.removeItem(draftKey);
      refresh();
      toast.success("Your portfolio was generated!");
      navigate(`/dashboard/editor/${pid}`);
    } catch (e) {
      setAiError(errMsg(e));
    } finally { setBusy(false); }
  };

  const skipAI = async () => {
    setBusy(true);
    try { const pid = await ensureSaved(); localStorage.removeItem(draftKey); navigate(`/dashboard/editor/${pid}`); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  if (atLimit) return (
    <div className="card-dash max-w-xl" data-testid="portfolio-limit">
      <h1 className="text-2xl font-bold">Portfolio limit reached</h1>
      <p className="text-slate-600 mt-2">Your {me.plan.name} plan allows {me.plan.max_portfolios} portfolio(s). Upgrade to create more, or edit an existing one.</p>
      <div className="flex gap-3 mt-6"><Link to="/dashboard/subscription" className="btn-primary">Upgrade plan</Link><Link to="/dashboard/portfolios" className="btn-secondary">My portfolios</Link></div>
    </div>
  );

  return (
    <div className="max-w-4xl">
      <p className="eyebrow">Create portfolio</p>
      <h1 className="text-3xl font-extrabold tracking-tight mt-2">AI Portfolio Generator</h1>
      <ol className="mt-6 flex gap-2 overflow-x-auto pb-2" data-testid="wizard-steps">
        {STEPS.map((s, i) => (
          <li key={s}><button onClick={() => setStep(i)} data-testid={`wizard-step-${i + 1}`} className={`flex items-center gap-2 whitespace-nowrap px-3 py-2 rounded-xl text-sm font-medium transition-colors ${i === step ? "bg-indigo-600 text-white" : i < step ? "bg-indigo-50 text-indigo-700" : "bg-white border border-slate-200 text-slate-500"}`}>
            <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs bg-white/20">{i < step ? <Check className="size-3" /> : i + 1}</span>{s}</button></li>
        ))}
      </ol>
      <div className="card-dash mt-6 hover:!border-slate-200">
        {step === 0 && <PersonalFields c={w.content} setC={setC} />}
        {step === 1 && <ProfessionalFields c={w.content} setC={setC} />}
        {step === 2 && <TypePicker value={w.portfolio_type} onChange={(v) => setW({ ...w, portfolio_type: v })} />}
        {step === 3 && <div className="space-y-6"><div><h3 className="font-semibold mb-3">Theme</h3><ThemePicker value={w.theme} onChange={(v) => setW({ ...w, theme: v })} /></div><div><h3 className="font-semibold mb-3">Template</h3><TemplatePicker value={w.template_id} theme={w.theme} canPremium={me.plan.premium_templates} onChange={(v) => setW({ ...w, template_id: v })} /></div></div>}
        {step === 4 && (
          <div className="text-center py-8">
            <span className="w-14 h-14 rounded-2xl bg-indigo-600 text-white inline-flex items-center justify-center"><Wand2 className="size-6" /></span>
            <h2 className="text-2xl font-bold mt-5">Ready to generate</h2>
            <p className="text-slate-600 mt-2 max-w-lg mx-auto">AI will write your headline, about section and descriptions using only what you entered. Nothing will be invented. You can edit everything afterwards.</p>
            <p className="text-xs text-slate-500 mt-2" data-testid="ai-usage-note">{me.ai_used}/{me.plan.ai_limit} AI generations used this month</p>
            <button onClick={generate} disabled={busy} className="btn-primary !px-7 !py-3.5 mt-6 text-base" data-testid="generate-ai-btn">{busy ? <><Loader2 className="size-5 animate-spin" />Generating… this can take up to a minute</> : <><Wand2 className="size-5" />Generate My Portfolio with AI</>}</button>
            {aiError && (
              <div className="mt-6 text-left max-w-lg mx-auto rounded-xl border border-red-200 bg-red-50 p-4" data-testid="ai-error">
                <p className="font-semibold text-red-700 flex items-center gap-2"><AlertTriangle className="size-4" />Generation failed</p>
                <p className="text-sm text-red-700 mt-1">{aiError}</p>
                <p className="text-sm text-slate-600 mt-2">Your information has been saved. You can try again or continue editing manually.</p>
                <button onClick={skipAI} disabled={busy} className="btn-secondary mt-3 !py-2" data-testid="skip-ai-btn">Continue to editor without AI</button>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex justify-between mt-6">
        <button disabled={step === 0} onClick={() => setStep(step - 1)} className="btn-secondary" data-testid="wizard-back"><ArrowLeft className="size-4" />Back</button>
        {step < 4 && <button onClick={() => { if (step === 0 && !w.content.personal.full_name.trim()) return toast.error("Full name is required."); setStep(step + 1); }} className="btn-primary" data-testid="wizard-next">Next<ArrowRight className="size-4" /></button>}
      </div>
    </div>
  );
}
