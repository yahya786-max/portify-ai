import { useState } from "react";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { useAuth } from "../auth/SupabaseAuthProvider";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { publicApi, errMsg } from "../../lib/api";

export function SupportForm({ defaultEmail = "", defaultName = "", onSent }) {
  const { getToken } = useAuth();
  const [f, setF] = useState({ name: defaultName, email: defaultEmail, category: "general", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const t = await getToken();
      await publicApi.post("/support", f, t ? { headers: { Authorization: `Bearer ${t}` } } : {});
      toast.success("Message sent. We'll reply by email.");
      setF({ ...f, subject: "", message: "" });
      onSent?.();
    } catch (err) {
      toast.error(errMsg(err));
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="support-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="field-label">Name</label><Input required value={f.name} onChange={set("name")} data-testid="support-name" /></div>
        <div><label className="field-label">Email</label><Input required type="email" value={f.email} onChange={set("email")} data-testid="support-email" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="field-label">Topic</label>
          <select value={f.category} onChange={set("category")} data-testid="support-category" className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="general">General</option><option value="payment">Payment</option><option value="account">Account</option><option value="publishing">Publishing</option><option value="portfolio">Portfolio</option>
          </select></div>
        <div><label className="field-label">Subject</label><Input required minLength={2} value={f.subject} onChange={set("subject")} data-testid="support-subject" /></div>
      </div>
      <div><label className="field-label">Message</label><Textarea required minLength={5} rows={5} value={f.message} onChange={set("message")} data-testid="support-message" /></div>
      <button disabled={busy} className="btn-primary" data-testid="support-submit"><Send className="size-4" />{busy ? "Sending..." : "Send message"}</button>
    </form>
  );
}
