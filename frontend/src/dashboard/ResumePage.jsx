import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Printer, Mail, MapPin, Phone, Globe } from "lucide-react";
import { useApi, errMsg } from "../lib/api";
import { useSeo } from "../lib/seo";
import { filled, period, href } from "../portfolio/parts";
import { SignedInOnly } from "./DashboardLayout";

function Sec({ title, children }) {
  return <section className="mt-6 break-inside-avoid"><h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-700 border-b border-slate-300 pb-1 mb-3">{title}</h2>{children}</section>;
}

function Entry({ title, org, when, desc }) {
  return (
    <div className="mb-3 break-inside-avoid">
      <div className="flex justify-between gap-4"><p className="font-semibold">{title}{org && <span className="font-normal text-slate-600"> — {org}</span>}</p><p className="text-sm text-slate-500 whitespace-nowrap">{when}</p></div>
      {desc && <p className="text-sm text-slate-700 leading-relaxed mt-0.5">{desc}</p>}
    </div>
  );
}

function Resume({ c }) {
  const p = c.personal;
  const socials = Object.values(c.socials || {}).filter(Boolean);
  return (
    <article className="bg-white text-slate-900 w-full max-w-[210mm] mx-auto p-10 print:p-0 shadow-xl print:shadow-none" data-testid="resume-sheet">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">{p.full_name}</h1>
        {p.title && <p className="text-lg text-indigo-700 font-medium">{p.title}</p>}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
          {p.email && <span className="inline-flex items-center gap-1"><Mail className="size-3.5" />{p.email}</span>}
          {p.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{p.phone}</span>}
          {p.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{p.location}</span>}
          {socials.map((s) => <a key={s} href={href(s)} className="inline-flex items-center gap-1"><Globe className="size-3.5" />{s.replace(/^https?:\/\//, "")}</a>)}
        </p>
      </header>
      {(c.summary || c.about || p.intro) && <Sec title="Profile"><p className="text-sm leading-relaxed">{c.summary || c.about || p.intro}</p></Sec>}
      {filled(c.experience).length > 0 && <Sec title="Experience">{filled(c.experience).map((x, i) => <Entry key={i} title={x.role} org={x.company} when={period(x.start, x.end)} desc={x.description} />)}</Sec>}
      {filled(c.projects).length > 0 && <Sec title="Projects">{filled(c.projects).map((x, i) => <Entry key={i} title={x.name} org={x.tech} when={x.link ? x.link.replace(/^https?:\/\//, "") : ""} desc={x.description} />)}</Sec>}
      {filled(c.education).length > 0 && <Sec title="Education">{filled(c.education).map((x, i) => <Entry key={i} title={x.degree} org={x.institution} when={period(x.start, x.end)} desc={x.description} />)}</Sec>}
      {filled(c.skills).length > 0 && <Sec title="Skills"><p className="text-sm">{filled(c.skills).map((s) => s.name).join(" · ")}</p></Sec>}
      {filled(c.certifications).length > 0 && <Sec title="Certifications">{filled(c.certifications).map((x, i) => <Entry key={i} title={x.name} org={x.issuer} when={x.year} />)}</Sec>}
      {filled(c.achievements).length > 0 && <Sec title="Achievements">{filled(c.achievements).map((x, i) => <Entry key={i} title={x.title} desc={x.description} />)}</Sec>}
      {c.languages?.length > 0 && <Sec title="Languages"><p className="text-sm">{c.languages.join(", ")}</p></Sec>}
    </article>
  );
}

function ResumeLoader() {
  const { id } = useParams();
  const api = useApi();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  useSeo(doc ? `${doc.content.personal.full_name || "Resume"} — Resume` : "Resume — Portify AI");
  useEffect(() => { api.get(`/portfolios/${id}`).then((r) => setDoc(r.data)).catch((e) => setError(errMsg(e))); }, [api, id]);
  useEffect(() => { if (doc) { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); } }, [doc]);
  if (error) return <p className="p-10 text-red-600" data-testid="resume-error">{error}</p>;
  if (!doc) return <p className="p-10 text-slate-500">Preparing your resume…</p>;
  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <style>{"@page { size: A4; margin: 14mm; }"}</style>
      <div className="print:hidden max-w-[210mm] mx-auto mb-4 flex items-center justify-between gap-3 px-4">
        <p className="text-sm text-slate-600">In the print dialog choose <b>“Save as PDF”</b> as the destination.</p>
        <button onClick={() => window.print()} className="btn-primary" data-testid="resume-print-btn"><Printer className="size-4" />Download PDF</button>
      </div>
      <Resume c={doc.content} />
    </div>
  );
}

export default function ResumePage() {
  return <SignedInOnly><ResumeLoader /></SignedInOnly>;
}
