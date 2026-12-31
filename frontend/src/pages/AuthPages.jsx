import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase, supabaseConfigured } from "../lib/supabaseClient";
import { useSeo } from "../lib/seo";
import { Logo } from "../components/Logo";

function AuthShell({ title, children }) {
  return <div className="min-h-screen grid lg:grid-cols-2">
    <div className="hidden lg:flex flex-col justify-between bg-slate-950 text-white p-12 grid-bg"><Logo light /><div><h2 className="text-4xl font-extrabold tracking-tight leading-tight">Your identity.<br/>Your portfolio.<br/><span className="text-indigo-400">Powered by AI.</span></h2></div><p className="text-sm text-slate-400">Create and manage your portfolio with Portify AI.</p></div>
    <div className="flex flex-col items-center justify-center p-4 py-10 bg-slate-50"><div className="lg:hidden mb-8"><Logo /></div><div className="w-full max-w-md"><h1 className="text-3xl font-extrabold mb-2">{title}</h1>{children}</div></div>
  </div>;
}

export function SignInPage() {
  useSeo("Log in — Portify AI");
  const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); setBusy(false); if (error) return toast.error(error.message); navigate("/dashboard", { replace: true }); };
  return <AuthShell title="Welcome back"><p className="text-slate-600 mb-6">Sign in to continue to your workspace.</p>{!supabaseConfigured && <p className="text-sm text-red-600 mb-4">Authentication is not configured in this deployment yet.</p>}<form onSubmit={submit} className="space-y-4"><label className="block text-sm font-medium">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full h-11 rounded-lg border bg-white px-3" /></label><label className="block text-sm font-medium">Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full h-11 rounded-lg border bg-white px-3" /></label><button disabled={busy || !supabaseConfigured} className="btn-primary w-full justify-center">{busy ? "Signing in…" : "Sign in"}</button></form><div className="mt-4 flex justify-between text-sm"><Link className="text-indigo-600" to="/forgot-password">Forgot password?</Link><Link className="text-indigo-600" to="/sign-up">Create account</Link></div></AuthShell>;
}

export function SignUpPage() {
  useSeo("Sign up — Portify AI");
  const navigate = useNavigate();
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [busy,setBusy]=useState(false);
  const submit=async(e)=>{e.preventDefault(); if(password.length<8) return toast.error("Use at least 8 characters for your password."); setBusy(true); const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim()},emailRedirectTo:`${window.location.origin}${process.env.PUBLIC_URL || ""}/dashboard`}}); setBusy(false); if(error) return toast.error(error.message); if(data.session) navigate("/dashboard",{replace:true}); else toast.success("Account created. Check your email to confirm your address, then sign in.");};
  return <AuthShell title="Create your account"><p className="text-slate-600 mb-6">Start building your portfolio today.</p><form onSubmit={submit} className="space-y-4"><label className="block text-sm font-medium">Full name<input required value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full h-11 rounded-lg border bg-white px-3" /></label><label className="block text-sm font-medium">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full h-11 rounded-lg border bg-white px-3" /></label><label className="block text-sm font-medium">Password<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full h-11 rounded-lg border bg-white px-3" /></label><button disabled={busy || !supabaseConfigured} className="btn-primary w-full justify-center">{busy?"Creating account…":"Create account"}</button></form><p className="mt-4 text-sm text-slate-600">Already have an account? <Link className="text-indigo-600" to="/sign-in">Sign in</Link></p></AuthShell>;
}

export function ForgotPasswordPage(){
  useSeo("Reset password — Portify AI"); const [email,setEmail]=useState(""); const [busy,setBusy]=useState(false);
  const submit=async(e)=>{e.preventDefault();setBusy(true);const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:`${window.location.origin}${process.env.PUBLIC_URL || ""}/update-password`});setBusy(false);if(error)toast.error(error.message);else toast.success("If an account exists for that email, a password reset link has been sent.");};
  return <AuthShell title="Reset your password"><p className="text-slate-600 mb-6">Enter your account email and we'll send a reset link.</p><form onSubmit={submit} className="space-y-4"><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" className="w-full h-11 rounded-lg border bg-white px-3"/><button disabled={busy||!supabaseConfigured} className="btn-primary w-full justify-center">{busy?"Sending…":"Send reset link"}</button></form><Link className="block mt-4 text-sm text-indigo-600" to="/sign-in">Back to sign in</Link></AuthShell>;
}

export function UpdatePasswordPage(){
  useSeo("Choose a new password — Portify AI"); const navigate=useNavigate(); const [password,setPassword]=useState("");const [busy,setBusy]=useState(false);
  const submit=async(e)=>{e.preventDefault();if(password.length<8)return toast.error("Use at least 8 characters.");setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error)toast.error(error.message);else{toast.success("Password updated. Please sign in again.");await supabase.auth.signOut();navigate("/sign-in",{replace:true});}};
  return <AuthShell title="Choose a new password"><form onSubmit={submit} className="space-y-4"><input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="New password" className="w-full h-11 rounded-lg border bg-white px-3"/><button disabled={busy||!supabaseConfigured} className="btn-primary w-full justify-center">{busy?"Saving…":"Update password"}</button></form></AuthShell>;
}
