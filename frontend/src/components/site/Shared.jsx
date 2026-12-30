import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Lock, UserPlus, FileText, Wand2, LayoutTemplate, SlidersHorizontal, Rocket } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import { publicApi, inr } from "../../lib/api";
import { TemplateThumb } from "../../portfolio/Renderer";

export function usePublic(path, initial = []) {
  const [data, setData] = useState(initial);
  useEffect(() => { publicApi.get(path).then((r) => setData(r.data)).catch(() => {}); }, [path]);
  return data;
}

export const STEPS = [
  [UserPlus, "Create an account", "Sign up free with email or Google in under a minute."],
  [FileText, "Enter your information", "Add your education, skills, experience and projects in a guided form."],
  [Wand2, "Let AI write it", "AI polishes your details into clear, professional copy — without inventing anything."],
  [LayoutTemplate, "Choose a template", "Pick from 8 hand-crafted layouts and 5 colour themes."],
  [SlidersHorizontal, "Customize", "Edit every word, reorder sections and upload photos with a live preview."],
  [Rocket, "Publish", "Go live on your own Portify AI address and share it with recruiters."],
];

export function HowSteps() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {STEPS.map(([I, t, d], i) => (
        <div key={t} className="card-dash fade-up" style={{ animationDelay: `${i * 70}ms` }} data-testid={`how-step-${i + 1}`}>
          <div className="flex items-center justify-between">
            <span className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><I className="size-5" /></span>
            <span className="font-display text-3xl font-extrabold text-slate-200">0{i + 1}</span>
          </div>
          <h3 className="mt-5 font-semibold text-lg">{t}</h3>
          <p className="mt-2 text-slate-600 text-sm leading-relaxed">{d}</p>
        </div>
      ))}
    </div>
  );
}

export function PricingCards({ onSelect, currentPlanId }) {
  const plans = usePublic("/plans");
  return (
    <div className="grid gap-6 md:grid-cols-3" data-testid="pricing-cards">
      {plans.map((p) => {
        const featured = p.id === "pro";
        const suffix = p.billing_type === "monthly" ? "/month" : p.billing_type === "one_time" ? " one-time" : "";
        return (
          <div key={p.id} data-testid={`plan-card-${p.id}`}
            className={`relative rounded-3xl p-8 border transition-[transform,box-shadow] duration-200 hover:-translate-y-1 ${featured ? "bg-slate-950 text-white border-slate-900 shadow-2xl shadow-indigo-500/20" : "bg-white border-slate-200"}`}>
            {featured && <span className="absolute -top-3 left-8 badge-soft !bg-indigo-600 !text-white !border-indigo-600">Most popular</span>}
            <h3 className="font-display text-xl font-bold">{p.name}</h3>
            <p className="mt-4"><span className="font-display text-4xl font-extrabold">{inr(p.price)}</span><span className={featured ? "text-slate-400" : "text-slate-500"}>{suffix}</span></p>
            <ul className="mt-6 space-y-3 text-sm">
              {p.features.map((f) => <li key={f} className="flex gap-2.5"><Check className={`size-4 mt-0.5 shrink-0 ${featured ? "text-indigo-400" : "text-indigo-600"}`} />{f}</li>)}
            </ul>
            {p.billing_type === "monthly" && <p className={`mt-5 text-xs ${featured ? "text-slate-400" : "text-slate-500"}`}>Manual UPI: renew each month by paying again. No automatic charges.</p>}
            <div className="mt-8">
              {currentPlanId === p.id ? (
                <div className="text-center text-sm font-semibold py-2.5 rounded-xl bg-indigo-50 text-indigo-700" data-testid={`plan-current-${p.id}`}>Current plan</div>
              ) : onSelect ? (
                p.price > 0 && <button data-testid={`plan-select-${p.id}`} onClick={() => onSelect(p)} className={`w-full ${featured ? "btn-primary" : "btn-secondary"}`}>{p.billing_type === "monthly" && currentPlanId === "premium" ? "Renew" : `Get ${p.name}`}</button>
              ) : (
                <Link to={p.price > 0 ? `/dashboard/checkout/${p.id}` : "/sign-up"} data-testid={`plan-cta-${p.id}`} className={`w-full ${featured ? "btn-primary" : "btn-secondary"}`}>{p.price > 0 ? `Choose ${p.name}` : "Start free"}</Link>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TemplateGallery({ limit, onUse, locked }) {
  const templates = usePublic("/templates");
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" data-testid="template-gallery">
      {templates.slice(0, limit || 99).map((t) => (
        <div key={t.id} className="group" data-testid={`template-card-${t.id}`}>
          <div className="transition-transform duration-300 group-hover:-translate-y-1"><TemplateThumb templateId={t.id} theme={t.default_theme} /></div>
          <div className="mt-3 flex items-start justify-between gap-2">
            <div><h3 className="font-semibold">{t.name}</h3><p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{t.description}</p></div>
            {t.is_premium ? <span className="badge-soft shrink-0">{locked ? <Lock className="size-3" /> : null}Premium</span> : <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full shrink-0">Free</span>}
          </div>
          {onUse && <button onClick={() => onUse(t)} className="btn-secondary w-full mt-3 !py-2" data-testid={`template-use-${t.id}`}>Use template</button>}
        </div>
      ))}
    </div>
  );
}

export const FAQS = [
  ["Does the AI make up details about me?", "No. Portify AI only rewrites and polishes the information you provide. It never invents degrees, jobs, certifications or projects. Missing details stay blank."],
  ["How do payments work?", "Paid plans are paid by scanning our UPI QR code at checkout and submitting your UTR / transaction reference. Our team verifies each payment against the bank statement before activating your plan, usually within 24 hours."],
  ["Is Premium charged automatically every month?", "No. Payments are manual UPI transfers, so nothing is auto-debited. To continue Premium after 30 days, simply pay again from the Subscription page."],
  ["Can I switch templates later?", "Yes. Your content is stored separately from the design, so you can switch templates and themes any time without losing anything."],
  ["Can I use my own domain?", "Portfolios are published on a Portify AI address like yourname.portifyai.in. Custom domains are planned for a future release."],
  ["Can I unpublish my portfolio?", "Yes, with one click from the editor. Your draft stays saved."],
];

export function FAQList({ items = FAQS }) {
  return (
    <Accordion type="single" collapsible className="w-full" data-testid="faq-list">
      {items.map(([q, a], i) => (
        <AccordionItem key={q} value={`f${i}`}>
          <AccordionTrigger className="text-left font-semibold" data-testid={`faq-q-${i}`}>{q}</AccordionTrigger>
          <AccordionContent className="text-slate-600 leading-relaxed">{a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export function PageHero({ eyebrow, title, sub }) {
  return (
    <section className="grid-bg border-b border-slate-200">
      <div className="container-x py-16 md:py-24">
        <p className="eyebrow fade-up">{eyebrow}</p>
        <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] max-w-3xl fade-up">{title}</h1>
        {sub && <p className="mt-5 text-base md:text-lg text-slate-600 max-w-2xl fade-up">{sub}</p>}
      </div>
    </section>
  );
}
