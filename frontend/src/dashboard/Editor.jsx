import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Monitor, Tablet, Smartphone, Wand2, Loader2, Check, CloudOff, Eye, Pencil, ChevronUp, ChevronDown, ArrowLeft, Save, FileDown } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Switch } from "../components/ui/switch";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { useApi, errMsg } from "../lib/api";
import { useMe } from "../lib/me";
import { useSeo } from "../lib/seo";
import { applyAI } from "../lib/ai";
import { PortfolioRenderer } from "../portfolio/Renderer";
import { LABELS } from "../portfolio/parts";
import { F, ListEditor, LIST_FIELDS, PersonalFields, SocialFields, ThemePicker, TemplatePicker, TypePicker, LanguagesField } from "./fields";
import { PublishPanel } from "./PublishPanel";

const FIELDS = ["title", "template_id", "theme", "portfolio_type", "content", "sections", "seo_title", "seo_description"];
const DEVICES = { desktop: ["100%", Monitor], tablet: ["768px", Tablet], mobile: ["390px", Smartphone] };

function SaveStatus({ s }) {
  const map = { saved: [Check, "All changes saved", "text-emerald-600"], saving: [Loader2, "Saving…", "text-slate-500 [&>svg]:animate-spin"], unsaved: [Save, "Unsaved changes", "text-amber-600"], error: [CloudOff, "Save failed", "text-red-600"] };
  const [I, l, cls] = map[s];
  return <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cls}`} data-testid="save-status"><I className="size-3.5" />{l}</span>;
}

function SectionsControl({ sections, onChange }) {
  const move = (i, d) => { const a = [...sections]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div className="space-y-2" data-testid="sections-control">
      {sections.map((s, i) => (
        <div key={s.key} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
          <div className="flex items-center gap-3"><Switch checked={s.visible} onCheckedChange={(v) => onChange(sections.map((x, j) => (j === i ? { ...x, visible: v } : x)))} data-testid={`section-toggle-${s.key}`} /><span className="text-sm font-medium">{LABELS[s.key]}</span></div>
          <div className="flex gap-1">
            <button disabled={i === 0} onClick={() => move(i, -1)} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" data-testid={`section-up-${s.key}`} aria-label="Move up"><ChevronUp className="size-4" /></button>
            <button disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="p-1 rounded hover:bg-slate-100 disabled:opacity-30" data-testid={`section-down-${s.key}`} aria-label="Move down"><ChevronDown className="size-4" /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Editor() {
  const { id } = useParams();
  const api = useApi();
  const { me, refresh } = useMe();
  const [doc, setDoc] = useState(null);
  const [status, setStatus] = useState("saved");
  const [device, setDevice] = useState("desktop");
  const [mobileView, setMobileView] = useState("edit");
  const [aiBusy, setAiBusy] = useState(false);
  const dirty = useRef(false);
  const docRef = useRef(null);
  useSeo(doc ? `Editing ${doc.title} — Portify AI` : "Editor — Portify AI");

  useEffect(() => { api.get(`/portfolios/${id}`).then((r) => { if (!dirty.current) setDoc(r.data); }).catch((e) => toast.error(errMsg(e))); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  docRef.current = doc;

  const save = useCallback(async () => {
    const d = docRef.current;
    if (!d) return;
    dirty.current = false;
    setStatus("saving");
    try {
      const { data } = await api.put(`/portfolios/${id}`, Object.fromEntries(FIELDS.map((k) => [k, d[k]])));
      setDoc((cur) => ({ ...cur, status: data.status, username: data.username, updated_at: data.updated_at }));
      setStatus(dirty.current ? "unsaved" : "saved");
      return true;
    } catch (e) { setStatus("error"); toast.error(errMsg(e)); return false; }
  }, [api, id]);

  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(save, 1200);
    return () => clearTimeout(t);
  }, [doc, save]);

  // Leaving the editor before the autosave delay must not lose the last edit.
  useEffect(() => () => { if (dirty.current) save(); }, [save]);

  const update = (patch) => { dirty.current = true; setStatus("unsaved"); setDoc((d) => ({ ...d, ...(typeof patch === "function" ? patch(d) : patch) })); };
  const setC = (fn) => update((d) => ({ content: fn(d.content) }));
  const list = (k) => (v) => setC((c) => ({ ...c, [k]: v }));

  const runAI = async () => {
    setAiBusy(true);
    try {
      if (dirty.current && !(await save())) return;
      const { data } = await api.post(`/portfolios/${id}/generate`);
      setC((c) => applyAI(c, data.generated));
      refresh();
      toast.success("AI updated your text. Review and edit anything you like.");
    } catch (e) { toast.error(errMsg(e)); } finally { setAiBusy(false); }
  };

  if (!doc) return <div className="text-slate-500">Loading editor…</div>;
  const c = doc.content;
  const [width] = DEVICES[device];

  return (
    <div className="-m-4 sm:-m-8">
      <div className="sticky top-16 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/dashboard/portfolios" className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="Back"><ArrowLeft className="size-4" /></Link>
          <Input value={doc.title} onChange={(e) => update({ title: e.target.value })} className="h-8 w-44 sm:w-64 font-semibold" data-testid="editor-title" />
          <SaveStatus s={status} />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={runAI} disabled={aiBusy} className="btn-secondary !py-1.5 !px-3" data-testid="editor-ai-btn">{aiBusy ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}<span className="hidden sm:inline">AI rewrite</span></button>
          <Link to={`/resume/${id}`} target="_blank" className="btn-secondary !py-1.5 !px-3" data-testid="editor-resume-btn"><FileDown className="size-4" /><span className="hidden sm:inline">Resume PDF</span></Link>
          <button onClick={save} className="btn-secondary !py-1.5 !px-3" data-testid="editor-save-btn"><Save className="size-4" /><span className="hidden sm:inline">Save draft</span></button>
          <div className="lg:hidden flex rounded-lg border border-slate-200 overflow-hidden">
            <button onClick={() => setMobileView("edit")} className={`px-2.5 py-1.5 ${mobileView === "edit" ? "bg-indigo-600 text-white" : ""}`} data-testid="mobile-edit-tab" aria-label="Edit"><Pencil className="size-4" /></button>
            <button onClick={() => setMobileView("preview")} className={`px-2.5 py-1.5 ${mobileView === "preview" ? "bg-indigo-600 text-white" : ""}`} data-testid="mobile-preview-tab" aria-label="Preview"><Eye className="size-4" /></button>
          </div>
        </div>
      </div>
      <div className="grid lg:grid-cols-[440px_1fr] xl:grid-cols-[500px_1fr]">
        <div className={`${mobileView === "edit" ? "block" : "hidden"} lg:block border-r border-slate-200 bg-slate-50 lg:h-[calc(100vh-8.5rem)] lg:overflow-y-auto p-4 sm:p-6`}>
          <Tabs defaultValue="basics">
            <TabsList className="flex flex-wrap h-auto gap-1 bg-white border border-slate-200 p-1 justify-start">
              {["basics", "about", "skills", "experience", "education", "projects", "more", "design", "publish"].map((t) => <TabsTrigger key={t} value={t} className="capitalize text-xs" data-testid={`tab-${t}`}>{t}</TabsTrigger>)}
            </TabsList>
            <div className="mt-5">
              <TabsContent value="basics"><PersonalFields c={c} setC={setC} /><div className="mt-6"><h3 className="font-semibold mb-3">Social links</h3><SocialFields c={c} setC={setC} /></div></TabsContent>
              <TabsContent value="about" className="space-y-4">
                <F label="Headline"><Input value={c.headline} onChange={(e) => setC((x) => ({ ...x, headline: e.target.value }))} data-testid="field-headline" /></F>
                <F label="About"><Textarea rows={7} value={c.about} onChange={(e) => setC((x) => ({ ...x, about: e.target.value }))} data-testid="editor-about" /></F>
                <F label="Professional summary"><Textarea rows={3} value={c.summary} onChange={(e) => setC((x) => ({ ...x, summary: e.target.value }))} data-testid="field-summary" /></F>
                <F label="Contact section text"><Textarea rows={2} value={c.contact_text} onChange={(e) => setC((x) => ({ ...x, contact_text: e.target.value }))} data-testid="field-contact-text" /></F>
                <F label="Languages"><LanguagesField c={c} setC={setC} /></F>
              </TabsContent>
              {["skills", "experience", "education", "projects"].map((k) => (
                <TabsContent key={k} value={k}><ListEditor items={c[k]} onChange={list(k)} fields={LIST_FIELDS[k]} addLabel={`Add ${k === "education" ? "education" : k.replace(/s$/, "")}`} testid={`editor-${k}`} /></TabsContent>
              ))}
              <TabsContent value="more" className="space-y-8">
                <div><h3 className="font-semibold mb-3">Certifications</h3><ListEditor items={c.certifications} onChange={list("certifications")} fields={LIST_FIELDS.certifications} addLabel="Add certification" testid="editor-certifications" /></div>
                <div><h3 className="font-semibold mb-3">Achievements</h3><ListEditor items={c.achievements} onChange={list("achievements")} fields={LIST_FIELDS.achievements} addLabel="Add achievement" testid="editor-achievements" /></div>
              </TabsContent>
              <TabsContent value="design" className="space-y-8">
                <div><h3 className="font-semibold mb-3">Theme</h3><ThemePicker value={doc.theme} onChange={(v) => update({ theme: v })} /></div>
                <div><h3 className="font-semibold mb-3">Sections (show / hide / reorder)</h3><SectionsControl sections={doc.sections} onChange={(v) => update({ sections: v })} /></div>
                <div><h3 className="font-semibold mb-3">Template</h3><TemplatePicker value={doc.template_id} theme={doc.theme} canPremium={me.plan.premium_templates} onChange={(v) => update({ template_id: v })} /></div>
                <div><h3 className="font-semibold mb-3">Portfolio type</h3><TypePicker value={doc.portfolio_type} onChange={(v) => update({ portfolio_type: v })} /></div>
              </TabsContent>
              <TabsContent value="publish"><PublishPanel doc={doc} update={update} setDoc={setDoc} save={save} /></TabsContent>
            </div>
          </Tabs>
        </div>
        <div className={`${mobileView === "preview" ? "block" : "hidden"} lg:block bg-slate-200/60 lg:h-[calc(100vh-8.5rem)] lg:overflow-y-auto`}>
          <div className="hidden lg:flex justify-center gap-1 py-3">
            {Object.entries(DEVICES).map(([k, [, I]]) => <button key={k} onClick={() => setDevice(k)} data-testid={`device-${k}`} className={`p-2 rounded-lg ${device === k ? "bg-white shadow text-indigo-600" : "text-slate-500"}`} aria-label={k}><I className="size-4" /></button>)}
          </div>
          <div className="px-0 lg:px-6 pb-6">
            <div className="mx-auto bg-white lg:rounded-xl overflow-hidden shadow-xl transition-[max-width] duration-300" style={{ maxWidth: width }} data-testid="live-preview">
              <PortfolioRenderer portfolio={doc} showBranding={!me.plan.remove_branding} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
