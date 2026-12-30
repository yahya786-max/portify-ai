import { Mail, MapPin, ArrowUpRight, Terminal, Sparkles } from "lucide-react";
import { LABELS, Photo, Socials, SectionBody, Branding } from "./parts";

const Name = (p) => p.full_name || "Your Name";

export function StudentMinimal({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div className="max-w-3xl mx-auto px-6 py-14 @2xl:py-20">
      <header className="flex flex-col @lg:flex-row gap-6 @lg:items-center">
        <Photo id={p.photo_id} name={p.full_name} className="w-24 h-24 rounded-full" />
        <div>
          <h1 className="text-4xl @2xl:text-5xl font-bold tracking-tight font-display">{Name(p)}</h1>
          <p className="pf-accent font-medium mt-1">{p.title}</p>
          {p.location && <p className="pf-muted text-sm mt-1 inline-flex items-center gap-1"><MapPin className="size-3.5" />{p.location}</p>}
        </div>
      </header>
      {c.headline && <p className="mt-8 text-xl font-medium leading-snug">{c.headline}</p>}
      {p.intro && <p className="mt-3 pf-muted leading-relaxed">{p.intro}</p>}
      {keys.map((k) => (
        <section key={k} id={k} className="mt-14">
          <h2 className="text-xs uppercase tracking-[0.22em] pf-muted mb-5 font-semibold">{LABELS[k]}</h2>
          <SectionBody k={k} c={c} v={{ skills: "chips", projects: "list" }} />
        </section>
      ))}
      <Branding show={showBranding} />
    </div>
  );
}

export function DeveloperModern({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div className="font-body">
      <div className="max-w-6xl mx-auto px-6 py-16 @3xl:py-24 grid gap-10 @4xl:grid-cols-[1.3fr_1fr] items-center">
        <div>
          <p className="font-mono-pf text-sm pf-accent">&gt; hello_world, I am</p>
          <h1 className="text-4xl @2xl:text-6xl font-extrabold tracking-tight mt-3 font-display">{Name(p)}</h1>
          <p className="text-xl pf-muted mt-3">{p.title}</p>
          {c.headline && <p className="mt-6 text-lg leading-relaxed">{c.headline}</p>}
          <Socials s={c.socials} className="mt-6" item="w-10 h-10 rounded-lg border pf-border" />
        </div>
        <div className="rounded-2xl border pf-border pf-surface overflow-hidden font-mono-pf text-sm">
          <div className="flex items-center gap-2 px-4 py-3 border-b pf-border"><span className="w-3 h-3 rounded-full bg-red-400" /><span className="w-3 h-3 rounded-full bg-amber-400" /><span className="w-3 h-3 rounded-full bg-emerald-400" /><Terminal className="size-4 ml-2 pf-muted" /></div>
          <pre className="p-5 whitespace-pre-wrap leading-relaxed">{`const dev = {\n  name: "${Name(p)}",\n  location: "${p.location || "—"}",\n  stack: [${(c.skills || []).slice(0, 4).map((s) => `"${s.name}"`).join(", ")}],\n};`}</pre>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-6 pb-10">
        {keys.map((k) => (
          <section key={k} id={k} className="py-12 border-t pf-border">
            <h2 className="font-mono-pf text-sm pf-accent mb-6">// {LABELS[k].toLowerCase()}</h2>
            <SectionBody k={k} c={c} v={{ skills: "chips", projects: "grid", experience: "line", education: "plain" }} />
          </section>
        ))}
      </div>
      <Branding show={showBranding} />
    </div>
  );
}

export function CreativeDesigner({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div className="overflow-hidden">
      <header className="max-w-6xl mx-auto px-6 pt-16 pb-12 @3xl:pt-24">
        <p className="pf-accent font-semibold uppercase tracking-[0.25em] text-xs">{p.title}</p>
        <h1 className="font-display font-extrabold leading-[0.95] tracking-tight text-5xl @2xl:text-7xl @4xl:text-8xl mt-4 break-words">{Name(p)}</h1>
        <div className="mt-10 grid gap-8 @3xl:grid-cols-[1fr_2fr] items-end">
          <Photo id={p.photo_id} name={p.full_name} className="w-full aspect-[4/5] max-w-xs rounded-[2rem] rotate-[-2deg]" />
          <div>{c.headline && <p className="text-2xl @2xl:text-3xl font-display font-semibold leading-tight">{c.headline}</p>}{p.intro && <p className="mt-4 pf-muted text-lg">{p.intro}</p>}</div>
        </div>
      </header>
      {keys.map((k, i) => (
        <section key={k} id={k} className={`py-14 ${i % 2 ? "pf-surface" : ""}`}>
          <div className="max-w-6xl mx-auto px-6 grid gap-8 @3xl:grid-cols-[200px_1fr]">
            <div><span className="font-display text-5xl font-extrabold pf-accent">{String(i + 1).padStart(2, "0")}</span><h2 className="font-display text-xl font-bold mt-2">{LABELS[k]}</h2></div>
            <SectionBody k={k} c={c} v={{ skills: "chips", projects: "gallery", experience: "cards", education: "cards" }} />
          </div>
        </section>
      ))}
      <Branding show={showBranding} />
    </div>
  );
}

export function ProfessionalCorporate({ c, keys, showBranding }) {
  const p = c.personal;
  const side = keys.filter((k) => ["skills", "certifications", "contact"].includes(k));
  const main = keys.filter((k) => !side.includes(k));
  return (
    <div className="max-w-6xl mx-auto @3xl:my-8 @3xl:rounded-2xl overflow-hidden border pf-border grid @3xl:grid-cols-[300px_1fr]">
      <aside className="pf-accent-bg p-8 space-y-8">
        <Photo id={p.photo_id} name={p.full_name} className="w-32 h-32 rounded-2xl ring-4 ring-white/30" />
        <div><h1 className="text-3xl font-bold font-display leading-tight">{Name(p)}</h1><p className="opacity-80 mt-1">{p.title}</p></div>
        {side.map((k) => <div key={k} id={k} className="[&_.pf-surface]:bg-white/10 [&_.pf-border]:border-white/25 [&_.pf-muted]:opacity-80 [&_.pf-muted]:text-current [&_.pf-accent]:text-current"><h2 className="text-xs uppercase tracking-[0.2em] opacity-70 mb-3 font-semibold">{LABELS[k]}</h2><SectionBody k={k} c={c} v={{ skills: "chips" }} /></div>)}
      </aside>
      <main className="p-8 @3xl:p-12 space-y-12">
        {c.headline && <p className="text-2xl font-semibold font-display leading-snug">{c.headline}</p>}
        {main.map((k) => (
          <section key={k} id={k}>
            <h2 className="text-lg font-bold font-display pb-2 mb-5 border-b-2 pf-accent-border inline-block">{LABELS[k]}</h2>
            <SectionBody k={k} c={c} v={{ experience: "plain", education: "plain", projects: "list" }} />
          </section>
        ))}
        <Branding show={showBranding} />
      </main>
    </div>
  );
}

export function Freelancer({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div>
      <header className="max-w-6xl mx-auto px-6 py-16 @3xl:py-24 grid gap-10 @3xl:grid-cols-2 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full pf-surface border pf-border text-sm"><span className="w-2 h-2 rounded-full bg-emerald-500" />Available for work</span>
          <h1 className="text-4xl @2xl:text-6xl font-extrabold font-display tracking-tight mt-5">{c.headline || `${Name(p)} — ${p.title}`}</h1>
          <p className="mt-5 pf-muted text-lg">{p.intro || p.title}</p>
          {p.email && <a href={`mailto:${p.email}`} className="mt-8 inline-flex items-center gap-2 pf-accent-bg px-6 py-3 rounded-full font-semibold">Hire me <ArrowUpRight className="size-4" /></a>}
        </div>
        <div className="relative justify-self-center">
          <Photo id={p.photo_id} name={p.full_name} className="w-64 h-64 @3xl:w-80 @3xl:h-80 rounded-full" />
          <div className="absolute -bottom-3 -left-3 pf-bg border pf-border rounded-2xl px-4 py-3 shadow-lg"><p className="font-semibold">{Name(p)}</p><p className="text-xs pf-muted">{p.location}</p></div>
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-6 space-y-20 pb-16">
        {keys.filter((k) => k !== "contact").map((k) => (
          <section key={k} id={k}>
            <h2 className="text-3xl font-bold font-display mb-8">{k === "skills" ? "Services & Skills" : LABELS[k]}</h2>
            <SectionBody k={k} c={c} v={{ skills: "cards", projects: "grid", experience: "cards", education: "cards" }} />
          </section>
        ))}
      </div>
      {keys.includes("contact") && (
        <section id="contact" className="pf-accent-bg py-16">
          <div className="max-w-6xl mx-auto px-6 [&_.pf-muted]:text-current [&_.pf-border]:border-current">
            <h2 className="text-3xl @2xl:text-5xl font-extrabold font-display mb-6">Let's work together.</h2>
            <SectionBody k="contact" c={c} />
          </div>
        </section>
      )}
      <Branding show={showBranding} />
    </div>
  );
}

export function DarkModern({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-[480px] opacity-40 pointer-events-none" style={{ background: "radial-gradient(600px 300px at 30% 0%, var(--pf-accent), transparent 70%)" }} />
      <nav className="sticky top-0 z-10 backdrop-blur-md border-b pf-border" style={{ background: "color-mix(in srgb, var(--pf-bg) 80%, transparent)" }}>
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between"><span className="font-bold font-display">{Name(p)}</span><div className="hidden @3xl:flex gap-5 text-sm pf-muted">{keys.slice(0, 5).map((k) => <a key={k} href={`#${k}`} className="hover:opacity-70">{LABELS[k]}</a>)}</div></div>
      </nav>
      <header className="relative max-w-5xl mx-auto px-6 py-20 @3xl:py-28 text-center">
        <Photo id={p.photo_id} name={p.full_name} className="w-28 h-28 rounded-full mx-auto ring-2 pf-accent-border ring-offset-4" />
        <h1 className="mt-8 text-4xl @2xl:text-6xl font-extrabold font-display tracking-tight">{c.headline || Name(p)}</h1>
        <p className="mt-4 pf-muted text-lg">{p.title}{p.location && ` · ${p.location}`}</p>
        <Socials s={c.socials} className="justify-center mt-6" />
      </header>
      <div className="relative max-w-5xl mx-auto px-6 space-y-6 pb-16">
        {keys.map((k) => (
          <section key={k} id={k} className="rounded-3xl border pf-border p-7 @2xl:p-10" style={{ background: "color-mix(in srgb, var(--pf-surface) 70%, transparent)" }}>
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] pf-accent mb-6"><Sparkles className="size-4" />{LABELS[k]}</h2>
            <SectionBody k={k} c={c} v={{ skills: "chips", projects: "grid", experience: "line", education: "line" }} />
          </section>
        ))}
      </div>
      <Branding show={showBranding} />
    </div>
  );
}

export function ElegantPersonal({ c, keys, showBranding }) {
  const p = c.personal;
  return (
    <div className="max-w-3xl mx-auto px-6 py-16 @3xl:py-24 text-center">
      <Photo id={p.photo_id} name={p.full_name} className="w-36 h-44 rounded-t-full mx-auto" />
      <h1 className="font-serif-pf text-5xl @2xl:text-7xl font-semibold mt-8">{Name(p)}</h1>
      <p className="font-serif-pf italic text-xl pf-muted mt-2">{p.title}</p>
      <div className="w-16 h-px mx-auto my-8" style={{ background: "var(--pf-accent)" }} />
      {c.headline && <p className="font-serif-pf text-2xl leading-snug">{c.headline}</p>}
      <div className="text-left">
        {keys.map((k) => (
          <section key={k} id={k} className="mt-16">
            <h2 className="font-serif-pf text-3xl font-semibold text-center mb-8"><span className="italic pf-accent">~</span> {LABELS[k]} <span className="italic pf-accent">~</span></h2>
            <SectionBody k={k} c={c} v={{ skills: "list", projects: "list", experience: "plain", education: "plain" }} />
          </section>
        ))}
      </div>
      <Branding show={showBranding} />
    </div>
  );
}

export function Academic({ c, keys, showBranding }) {
  const p = c.personal;
  const label = (k) => ({ projects: "Research & Projects", achievements: "Honours & Awards" }[k] || LABELS[k]);
  return (
    <div className="max-w-4xl mx-auto px-6 py-14 font-serif-pf text-[17px]">
      <header className="border-b-2 pf-border pb-6 flex flex-col @2xl:flex-row gap-6 justify-between @2xl:items-end">
        <div>
          <h1 className="text-4xl @2xl:text-5xl font-semibold">{Name(p)}</h1>
          <p className="text-xl pf-muted italic mt-1">{p.title}</p>
          <div className="mt-3 flex flex-wrap gap-4 text-base pf-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
            {p.email && <span className="inline-flex items-center gap-1.5"><Mail className="size-4" />{p.email}</span>}
            {p.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{p.location}</span>}
          </div>
        </div>
        <Photo id={p.photo_id} name={p.full_name} className="w-28 h-28 rounded-md" />
      </header>
      {c.headline && <p className="mt-6 text-xl italic">{c.headline}</p>}
      {keys.map((k, i) => (
        <section key={k} id={k} className="mt-10 grid gap-4 @3xl:grid-cols-[180px_1fr]">
          <h2 className="text-lg font-semibold uppercase tracking-wider pf-accent">{["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][i]}. {label(k)}</h2>
          <div style={{ fontFamily: "Outfit, sans-serif" }} className="text-base"><SectionBody k={k} c={c} v={{ skills: "list", projects: "list", experience: "plain", education: "plain" }} /></div>
        </section>
      ))}
      <Branding show={showBranding} />
    </div>
  );
}
