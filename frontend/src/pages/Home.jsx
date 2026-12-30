import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, ShieldCheck, Wand2, LayoutTemplate, Smartphone, Globe2, IndianRupee, Quote, Check } from "lucide-react";
import { useSeo } from "../lib/seo";
import { HowSteps, PricingCards, TemplateGallery, FAQList } from "../components/site/Shared";
import { TemplateThumb } from "../portfolio/Renderer";

const FEATURES = [
  [Wand2, "Truthful AI copywriting", "Turns rough notes into a polished headline, about section and project write-ups — never invents facts.", "md:col-span-2"],
  [LayoutTemplate, "8 distinct templates", "From student minimal to academic CV.", ""],
  [Smartphone, "Mobile-perfect", "Every template adapts to phones, tablets and desktops.", ""],
  [Globe2, "Your own address", "Publish at yourname.portifyai.in and update any time.", ""],
  [IndianRupee, "UPI-friendly pricing", "Pay with any UPI app. Verified by a real person.", ""],
  [ShieldCheck, "Private by default", "Your drafts and payments are visible only to you.", "md:col-span-2"],
];

const TESTIMONIALS = [
  ["Sample testimonial", "Placeholder quote shown until real customer reviews are collected. Replace from the codebase once you have genuine feedback.", "Sample User", "Student"],
  ["Sample testimonial", "This card demonstrates how a real review will look on the homepage. It is not a real customer statement.", "Sample User", "Developer"],
  ["Sample testimonial", "Real testimonials will appear here after launch. This text is placeholder content.", "Sample User", "Designer"],
];

function HeroVisual() {
  return (
    <div className="relative h-[420px] sm:h-[480px]">
      <div className="absolute right-0 top-0 w-[88%] rounded-2xl shadow-2xl shadow-indigo-500/15 rotate-[2deg] fade-up"><TemplateThumb templateId="developer-modern" theme="dark" height={300} /></div>
      <div className="absolute left-0 bottom-0 w-[70%] rounded-2xl shadow-2xl shadow-slate-900/10 -rotate-[3deg] fade-up" style={{ animationDelay: "150ms" }}><TemplateThumb templateId="creative-designer" theme="creative" height={250} /></div>
      <div className="absolute left-[8%] top-[18%] float-y bg-white rounded-2xl border border-slate-200 shadow-lg px-4 py-3 flex items-center gap-3">
        <span className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center"><Sparkles className="size-4" /></span>
        <div><p className="text-xs text-slate-500">AI is writing</p><p className="text-sm font-semibold">Your about section</p></div>
      </div>
    </div>
  );
}

export default function Home() {
  useSeo("Portify AI — Build Your Professional Portfolio with AI");
  return (
    <div>
      <section className="relative overflow-hidden grid-bg">
        <div className="container-x py-16 md:py-24 grid gap-12 lg:grid-cols-[1.05fr_1fr] items-center">
          <div>
            <span className="badge-soft fade-up"><span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />Made for Indian talent</span>
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] fade-up" data-testid="hero-heading">
              Build Your Professional <span className="text-indigo-600">Portfolio</span> with AI.
            </h1>
            <p className="mt-6 text-base md:text-lg text-slate-600 max-w-xl leading-relaxed fade-up" style={{ animationDelay: "80ms" }}>
              Enter your details once. Portify AI writes clear, honest copy, drops it into a beautiful template and publishes your portfolio website — ready to share with recruiters and clients.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 fade-up" style={{ animationDelay: "160ms" }}>
              <Link to="/dashboard/create" className="btn-primary !px-6 !py-3" data-testid="hero-create-btn">Create Your Portfolio <ArrowRight className="size-4" /></Link>
              <Link to="/templates" className="btn-secondary !px-6 !py-3" data-testid="hero-templates-btn">Explore Templates</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Free plan available", "No credit card", "Pay with UPI"].map((t) => <li key={t} className="flex items-center gap-2"><Check className="size-4 text-indigo-600" />{t}</li>)}
            </ul>
          </div>
          <HeroVisual />
        </div>
      </section>

      <section className="py-16 md:py-24" id="how">
        <div className="container-x">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight max-w-2xl">From blank page to published portfolio in six steps.</h2>
          <div className="mt-12"><HowSteps /></div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-slate-50 border-y border-slate-200">
        <div className="container-x">
          <p className="eyebrow">Features</p>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight max-w-2xl">Everything you need to look hire-ready.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {FEATURES.map(([I, t, d, span]) => (
              <div key={t} className={`card-dash ${span}`}>
                <I className="size-6 text-indigo-600" />
                <h3 className="mt-4 font-semibold text-lg">{t}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container-x">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div><p className="eyebrow">Templates</p><h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">Designed for every career.</h2></div>
            <Link to="/templates" className="btn-secondary" data-testid="home-all-templates">View all templates <ArrowRight className="size-4" /></Link>
          </div>
          <div className="mt-12"><TemplateGallery limit={4} /></div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-slate-50 border-y border-slate-200" id="pricing">
        <div className="container-x">
          <p className="eyebrow">Pricing</p>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">Simple pricing in rupees.</h2>
          <div className="mt-12"><PricingCards /></div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container-x">
          <p className="eyebrow">Testimonials</p>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">What users will say.</h2>
          <p className="mt-3 text-sm text-amber-700 bg-amber-50 border border-amber-200 inline-block px-3 py-1 rounded-lg" data-testid="testimonials-sample-label">Sample content — real testimonials will replace these after launch.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map(([tag, q, n, r], i) => (
              <figure key={i} className="card-dash" data-testid={`testimonial-${i}`}>
                <Quote className="size-6 text-indigo-200" />
                <blockquote className="mt-4 text-slate-700 leading-relaxed">{q}</blockquote>
                <figcaption className="mt-6 text-sm"><span className="font-semibold">{n}</span> <span className="text-slate-500">· {r}</span> <span className="ml-2 text-[10px] uppercase tracking-wider text-amber-700">{tag}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-slate-50 border-t border-slate-200">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.5fr]">
          <div><p className="eyebrow">FAQ</p><h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">Questions, answered.</h2></div>
          <FAQList />
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container-x">
          <div className="rounded-3xl bg-indigo-600 text-white p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight max-w-xl">Your next opportunity starts with a great portfolio.</h2>
            <Link to="/dashboard/create" className="inline-flex items-center gap-2 bg-white text-indigo-700 font-semibold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors" data-testid="cta-create-btn">Create Your Portfolio <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
