import { useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, ChevronUp, ChevronDown, ImagePlus, Loader2, Lock, Check, X } from "lucide-react";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { useApi, errMsg, fileUrl } from "../lib/api";
import { THEMES, PORTFOLIO_TYPES } from "../lib/ai";
import { PALETTES } from "../portfolio/themes";
import { TemplateThumb } from "../portfolio/Renderer";
import { usePublic } from "../components/site/Shared";

const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function ImageUpload({ value, onChange, kind, testid, round }) {
  const api = useApi();
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!OK_TYPES.includes(f.type)) return toast.error("Please choose a JPG, PNG, WEBP or GIF image.");
    if (f.size > 5 * 1024 * 1024) return toast.error("Image must be under 5 MB.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", f);
      const { data } = await api.post("/uploads", fd);
      onChange(data.id);
      toast.success("Image uploaded");
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => ref.current.click()} data-testid={testid}
        className={`relative overflow-hidden border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 flex items-center justify-center transition-colors ${round ? "w-20 h-20 rounded-full" : "w-28 h-20 rounded-xl"}`}>
        {busy ? <Loader2 className="size-5 animate-spin text-indigo-600" /> : value ? <img src={fileUrl(value)} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <ImagePlus className="size-5 text-slate-400" />}
      </button>
      {value && <button type="button" onClick={() => onChange("")} className="text-xs text-slate-500 hover:text-red-600" data-testid={`${testid}-remove`}>Remove</button>}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
}

export function F({ label, children, className = "" }) {
  return <div className={className}><label className="field-label">{label}</label>{children}</div>;
}

export function ListEditor({ items, onChange, fields, addLabel, testid, empty }) {
  const set = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i, d) => { const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  const blank = Object.fromEntries(fields.map(([k]) => [k, ""]));
  return (
    <div className="space-y-3" data-testid={testid}>
      {items.length === 0 && <p className="text-sm text-slate-500">{empty || "Nothing added yet."}</p>}
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3" data-testid={`${testid}-item-${i}`}>
          <div className="flex justify-end gap-1 -mt-1 -mr-1">
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" aria-label="Move up"><ChevronUp className="size-4" /></button>
            <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" aria-label="Move down"><ChevronDown className="size-4" /></button>
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="p-1 rounded hover:bg-red-50 text-red-600" data-testid={`${testid}-remove-${i}`} aria-label="Remove"><Trash2 className="size-4" /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([k, label, type]) => (
              <F key={k} label={label} className={type === "textarea" || type === "image" ? "sm:col-span-2" : ""}>
                {type === "textarea" ? <Textarea rows={3} value={it[k] || ""} onChange={(e) => set(i, k, e.target.value)} data-testid={`${testid}-${i}-${k}`} />
                  : type === "image" ? <ImageUpload value={it[k]} onChange={(v) => set(i, k, v)} kind="project" testid={`${testid}-${i}-${k}`} />
                  : <Input value={it[k] || ""} onChange={(e) => set(i, k, e.target.value)} data-testid={`${testid}-${i}-${k}`} />}
              </F>
            ))}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, blank])} className="btn-secondary !py-2" data-testid={`${testid}-add`}><Plus className="size-4" />{addLabel}</button>
    </div>
  );
}

export const LIST_FIELDS = {
  skills: [["name", "Skill"], ["description", "Short description (optional)"]],
  experience: [["role", "Role / title"], ["company", "Company / organisation"], ["start", "Start"], ["end", "End (or Present)"], ["description", "What you did", "textarea"]],
  education: [["degree", "Degree / course"], ["institution", "Institution"], ["start", "Start"], ["end", "End"], ["description", "Details (optional)", "textarea"]],
  projects: [["name", "Project name"], ["tech", "Tech / tools used"], ["link", "Link (optional)"], ["description", "What it does / your role", "textarea"], ["image_id", "Project image", "image"]],
  certifications: [["name", "Certification"], ["issuer", "Issuer"], ["year", "Year"]],
  achievements: [["title", "Achievement"], ["description", "Details", "textarea"]],
};

export function PersonalFields({ c, setC }) {
  const p = c.personal;
  const set = (k) => (e) => setC((x) => ({ ...x, personal: { ...x.personal, [k]: e.target.value } }));
  return (
    <div className="space-y-4">
      <F label="Profile photograph"><ImageUpload round value={p.photo_id} onChange={(v) => setC((x) => ({ ...x, personal: { ...x.personal, photo_id: v } }))} kind="avatar" testid="photo-upload" /></F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Full name *"><Input value={p.full_name} onChange={set("full_name")} data-testid="field-full-name" /></F>
        <F label="Professional title"><Input value={p.title} onChange={set("title")} placeholder="e.g. Final-year CSE student" data-testid="field-title" /></F>
        <F label="Location"><Input value={p.location} onChange={set("location")} placeholder="City, India" data-testid="field-location" /></F>
        <F label="Email"><Input type="email" value={p.email} onChange={set("email")} data-testid="field-email" /></F>
        <F label="Phone (optional, shown publicly)"><Input value={p.phone} onChange={set("phone")} data-testid="field-phone" /></F>
      </div>
      <F label="Short introduction"><Textarea rows={3} value={p.intro} onChange={set("intro")} placeholder="One or two lines about you" data-testid="field-intro" /></F>
    </div>
  );
}

export function SocialFields({ c, setC }) {
  const keys = ["linkedin", "github", "twitter", "instagram", "dribbble", "behance", "youtube", "website"];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {keys.map((k) => <F key={k} label={k[0].toUpperCase() + k.slice(1)}><Input value={c.socials[k] || ""} onChange={(e) => setC((x) => ({ ...x, socials: { ...x.socials, [k]: e.target.value } }))} placeholder="https://" data-testid={`social-${k}`} /></F>)}
    </div>
  );
}

export function TypePicker({ value, onChange }) {
  return (
    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
      {PORTFOLIO_TYPES.map(([k, l]) => (
        <button key={k} type="button" onClick={() => onChange(k)} data-testid={`type-${k}`}
          className={`rounded-xl border p-4 text-sm font-semibold text-left transition-colors ${value === k ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 hover:border-indigo-300"}`}>{l}</button>
      ))}
    </div>
  );
}

export function ThemePicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-3">
      {THEMES.map(([k, l]) => {
        const p = PALETTES[k];
        return (
          <button key={k} type="button" onClick={() => onChange(k)} data-testid={`theme-${k}`}
            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${value === k ? "border-indigo-600 ring-2 ring-indigo-100" : "border-slate-200 hover:border-indigo-300"}`}>
            <span className="flex -space-x-1"><span className="w-4 h-4 rounded-full border" style={{ background: p.bg }} /><span className="w-4 h-4 rounded-full" style={{ background: p.accent }} /><span className="w-4 h-4 rounded-full" style={{ background: p.fg }} /></span>{l}
            {value === k && <Check className="size-3.5 text-indigo-600" />}
          </button>
        );
      })}
    </div>
  );
}

export function TemplatePicker({ value, onChange, canPremium, theme }) {
  const templates = usePublic("/templates");
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
      {templates.map((t) => {
        const locked = t.is_premium && !canPremium;
        return (
          <button key={t.id} type="button" data-testid={`tpl-${t.id}`}
            onClick={() => (locked ? toast.error(`${t.name} is a premium template. Upgrade to Pro or Premium to use it.`) : onChange(t.id))}
            className={`text-left rounded-2xl p-2 border transition-colors ${value === t.id ? "border-indigo-600 ring-2 ring-indigo-100" : "border-slate-200 hover:border-indigo-300"}`}>
            <TemplateThumb templateId={t.id} theme={theme} height={150} />
            <div className="flex items-center justify-between px-1 pt-2">
              <span className="text-sm font-semibold">{t.name}</span>
              {locked ? <span className="badge-soft !py-0.5"><Lock className="size-3" />Premium</span> : t.is_premium ? <span className="badge-soft !py-0.5">Premium</span> : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function LanguagesField({ c, setC }) {
  const [v, setV] = useState("");
  const add = () => { if (v.trim()) { setC((x) => ({ ...x, languages: [...x.languages, v.trim()] })); setV(""); } };
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-2">{c.languages.map((l, i) => <span key={i} className="badge-soft">{l}<button type="button" onClick={() => setC((x) => ({ ...x, languages: x.languages.filter((_, j) => j !== i) }))}><X className="size-3" /></button></span>)}</div>
      <div className="flex gap-2"><Input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="e.g. Hindi" data-testid="language-input" /><button type="button" onClick={add} className="btn-secondary !py-2" data-testid="language-add">Add</button></div>
    </div>
  );
}
