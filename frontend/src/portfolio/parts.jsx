import { Github, Linkedin, Twitter, Instagram, Dribbble, Youtube, Globe, Palette, Mail, MapPin, Phone, ExternalLink, Award, Trophy } from "lucide-react";
import { fileUrl } from "../lib/api";

export const LABELS = { about: "About", skills: "Skills", experience: "Experience", projects: "Projects", education: "Education", certifications: "Certifications", achievements: "Achievements", contact: "Contact" };
export const filled = (arr) => (arr || []).filter((x) => Object.values(x).some((v) => v));
export const href = (u) => (!u ? "" : /^https?:\/\//.test(u) ? u : `https://${u}`);
export const period = (a, b) => [a, b].filter(Boolean).join(" — ");

export function hasData(k, c) {
  if (k === "contact") return true;
  if (k === "about") return !!(c.about || c.summary);
  return filled(c[k]).length > 0;
}
export const visibleKeys = (sections, c) => (sections || []).filter((s) => s.visible && hasData(s.key, c)).map((s) => s.key);

const ICONS = { linkedin: Linkedin, github: Github, twitter: Twitter, instagram: Instagram, dribbble: Dribbble, behance: Palette, youtube: Youtube, website: Globe };

export function Socials({ s = {}, className = "", item = "w-9 h-9 rounded-full border pf-border" }) {
  const entries = Object.entries(s).filter(([, v]) => v);
  if (!entries.length) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {entries.map(([k, v]) => {
        const I = ICONS[k] || Globe;
        return <a key={k} href={href(v)} target="_blank" rel="noreferrer" aria-label={k} className={`${item} inline-flex items-center justify-center hover:opacity-70 transition-opacity`}><I className="size-4" /></a>;
      })}
    </div>
  );
}

export function Photo({ id, name, className = "" }) {
  if (id) return <img src={fileUrl(id)} alt={name || "Profile"} className={`object-cover ${className}`} />;
  const ini = (name || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return <div className={`pf-accent-bg flex items-center justify-center font-bold text-2xl ${className}`}>{ini}</div>;
}

export function SkillsBlock({ items, variant = "chips" }) {
  const list = filled(items);
  if (variant === "cards") return (
    <div className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
      {list.map((s, i) => <div key={i} className="pf-surface rounded-2xl p-5 border pf-border"><h4 className="font-semibold">{s.name}</h4>{s.description && <p className="pf-muted text-sm mt-2 leading-relaxed">{s.description}</p>}</div>)}
    </div>
  );
  if (variant === "list") return (
    <ul className="space-y-2">{list.map((s, i) => <li key={i}><span className="font-semibold">{s.name}</span>{s.description && <span className="pf-muted"> — {s.description}</span>}</li>)}</ul>
  );
  return <div className="flex flex-wrap gap-2">{list.map((s, i) => <span key={i} title={s.description} className="px-3 py-1.5 rounded-full text-sm border pf-border pf-surface">{s.name}</span>)}</div>;
}

export function TimelineBlock({ items, kind, variant = "line" }) {
  const list = filled(items);
  const title = (x) => (kind === "education" ? x.degree : x.role);
  const org = (x) => (kind === "education" ? x.institution : x.company);
  if (variant === "cards") return (
    <div className="grid gap-4 @3xl:grid-cols-2">
      {list.map((x, i) => <div key={i} className="pf-surface border pf-border rounded-2xl p-5"><p className="text-xs pf-accent font-semibold">{period(x.start, x.end)}</p><h4 className="font-semibold mt-1">{title(x)}</h4><p className="pf-muted text-sm">{org(x)}</p>{x.description && <p className="text-sm mt-3 leading-relaxed">{x.description}</p>}</div>)}
    </div>
  );
  return (
    <div className={variant === "line" ? "border-l-2 pf-border pl-6 space-y-8" : "space-y-6"}>
      {list.map((x, i) => (
        <div key={i} className="relative">
          {variant === "line" && <span className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full pf-accent-bg" />}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-semibold text-lg">{title(x)}</h4>
            <span className="text-sm pf-muted">{period(x.start, x.end)}</span>
          </div>
          <p className="pf-accent text-sm font-medium">{org(x)}</p>
          {x.description && <p className="mt-2 pf-muted leading-relaxed">{x.description}</p>}
        </div>
      ))}
    </div>
  );
}

export function ProjectsBlock({ items, variant = "grid" }) {
  const list = filled(items);
  const Card = ({ p, big }) => (
    <div className={`group rounded-2xl overflow-hidden border pf-border pf-surface ${big ? "@3xl:col-span-2" : ""}`}>
      {p.image_id && <img src={fileUrl(p.image_id)} alt={p.name} className={`w-full object-cover ${big ? "h-64" : "h-44"} group-hover:scale-[1.02] transition-transform duration-500`} />}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h4 className="font-semibold text-lg">{p.name}</h4>
          {p.link && <a href={href(p.link)} target="_blank" rel="noreferrer" className="pf-accent" aria-label="Open project"><ExternalLink className="size-4" /></a>}
        </div>
        {p.tech && <p className="text-xs pf-accent font-medium mt-1">{p.tech}</p>}
        {p.description && <p className="pf-muted text-sm mt-2 leading-relaxed">{p.description}</p>}
      </div>
    </div>
  );
  if (variant === "list") return (
    <div className="space-y-6">
      {list.map((p, i) => (
        <div key={i} className="flex flex-col @2xl:flex-row gap-5">
          {p.image_id && <img src={fileUrl(p.image_id)} alt={p.name} className="w-full @2xl:w-48 h-32 object-cover rounded-xl" />}
          <div><h4 className="font-semibold text-lg">{p.name} {p.link && <a href={href(p.link)} target="_blank" rel="noreferrer" className="pf-accent text-sm font-normal ml-1">↗ link</a>}</h4>
            {p.tech && <p className="text-xs pf-muted mt-0.5">{p.tech}</p>}
            {p.description && <p className="pf-muted mt-2 leading-relaxed">{p.description}</p>}</div>
        </div>
      ))}
    </div>
  );
  return <div className="grid gap-5 @2xl:grid-cols-2">{list.map((p, i) => <Card key={i} p={p} big={variant === "gallery" && i % 3 === 0} />)}</div>;
}

export function CertsBlock({ items }) {
  return <div className="grid gap-3 @2xl:grid-cols-2">{filled(items).map((x, i) => <div key={i} className="flex gap-3 items-start"><Award className="size-5 pf-accent shrink-0 mt-0.5" /><div><p className="font-semibold">{x.name}</p><p className="text-sm pf-muted">{[x.issuer, x.year].filter(Boolean).join(" · ")}</p></div></div>)}</div>;
}

export function AchBlock({ items }) {
  return <div className="space-y-3">{filled(items).map((x, i) => <div key={i} className="flex gap-3 items-start"><Trophy className="size-5 pf-accent shrink-0 mt-0.5" /><div><p className="font-semibold">{x.title}</p>{x.description && <p className="text-sm pf-muted">{x.description}</p>}</div></div>)}</div>;
}

export function ContactBlock({ c }) {
  const p = c.personal;
  return (
    <div className="space-y-4">
      {c.contact_text && <p className="text-lg leading-relaxed">{c.contact_text}</p>}
      <div className="flex flex-wrap gap-x-6 gap-y-2 pf-muted">
        {p.email && <a href={`mailto:${p.email}`} className="inline-flex items-center gap-2 hover:opacity-70"><Mail className="size-4" />{p.email}</a>}
        {p.phone && <span className="inline-flex items-center gap-2"><Phone className="size-4" />{p.phone}</span>}
        {p.location && <span className="inline-flex items-center gap-2"><MapPin className="size-4" />{p.location}</span>}
      </div>
      <Socials s={c.socials} />
    </div>
  );
}

export function AboutBlock({ c }) {
  return (
    <div className="space-y-4 leading-relaxed">
      {c.about && <p className="whitespace-pre-line">{c.about}</p>}
      {c.summary && <p className="pf-muted whitespace-pre-line">{c.summary}</p>}
      {c.languages?.filter(Boolean).length > 0 && <p className="text-sm pf-muted">Languages: {c.languages.filter(Boolean).join(", ")}</p>}
    </div>
  );
}

export function SectionBody({ k, c, v = {} }) {
  switch (k) {
    case "about": return <AboutBlock c={c} />;
    case "skills": return <SkillsBlock items={c.skills} variant={v.skills} />;
    case "experience": return <TimelineBlock items={c.experience} kind="experience" variant={v.experience} />;
    case "education": return <TimelineBlock items={c.education} kind="education" variant={v.education} />;
    case "projects": return <ProjectsBlock items={c.projects} variant={v.projects} />;
    case "certifications": return <CertsBlock items={c.certifications} />;
    case "achievements": return <AchBlock items={c.achievements} />;
    case "contact": return <ContactBlock c={c} />;
    default: return null;
  }
}

export function Branding({ show }) {
  if (!show) return null;
  return (
    <div className="py-8 text-center text-xs pf-muted" data-testid="portify-branding">
      Made with <a href="/" className="font-semibold pf-accent">Portify AI</a>
    </div>
  );
}
