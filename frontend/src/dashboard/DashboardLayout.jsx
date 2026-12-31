import { useState } from "react";
import { Link, NavLink, Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../components/auth/SupabaseAuthProvider";
import { LayoutDashboard, FolderOpen, PlusCircle, LayoutTemplate, CreditCard, Receipt, Settings, LifeBuoy, Menu, ShieldCheck, Bell } from "lucide-react";
import { Sheet, SheetContent } from "../components/ui/sheet";
import { Logo } from "../components/Logo";
import { MeProvider, useMe } from "../lib/me";

const NAV = [
  ["/dashboard", "Overview", LayoutDashboard, true], ["/dashboard/portfolios", "My Portfolios", FolderOpen], ["/dashboard/create", "Create Portfolio", PlusCircle],
  ["/dashboard/templates", "Templates", LayoutTemplate], ["/dashboard/subscription", "Subscription", CreditCard], ["/dashboard/payments", "Payment History", Receipt],
  ["/dashboard/settings", "Settings", Settings], ["/dashboard/help", "Help & Support", LifeBuoy],
];

export function SideNav({ items, onNavigate, extra }) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map(([to, label, I, end]) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate} data-testid={`side-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
          className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
          <I className="size-4" />{label}
        </NavLink>
      ))}
      {extra}
    </nav>
  );
}

export function Shell({ items, extra, title, children }) {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-slate-200 bg-white">
        <div className="h-16 flex items-center px-6 border-b border-slate-200"><Logo /></div>
        <div className="flex-1 overflow-y-auto"><SideNav items={items} extra={extra} /></div>
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 p-0"><div className="h-16 flex items-center px-6 border-b"><Logo /></div><SideNav items={items} extra={extra} onNavigate={() => setOpen(false)} /></SheetContent>
      </Sheet>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-xl border-b border-slate-200 flex items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 -ml-2" onClick={() => setOpen(true)} data-testid="dash-menu-toggle" aria-label="Open menu"><Menu className="size-5" /></button>
            <span className="font-semibold text-slate-800">{title}</span>
          </div>
          <div className="flex items-center gap-3">{children}<span className="hidden sm:inline text-xs text-slate-500">{user?.email}</span><button onClick={signOut} className="text-xs font-semibold text-slate-600 hover:text-indigo-600">Sign out</button></div>
        </header>
        <main className="p-4 sm:p-8 max-w-[1600px] mx-auto"><Outlet /></main>
      </div>
    </div>
  );
}

function TopStatus() {
  const { me } = useMe();
  if (!me) return null;
  return (
    <>
      <Link to="/dashboard" className="relative p-2 text-slate-500 hover:text-indigo-600" data-testid="notif-bell" aria-label="Notifications"><Bell className="size-5" />{me.unread_notifications > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />}</Link>
      <span className="hidden sm:inline-flex badge-soft" data-testid="top-plan-badge">{me.plan.name} plan</span>
    </>
  );
}

function AdminLink() {
  const { me } = useMe();
  if (me?.user?.role !== "admin") return null;
  return <NavLink to="/admin" data-testid="side-admin" className="mt-4 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800"><ShieldCheck className="size-4" />Admin dashboard</NavLink>;
}

function Gate({ children }) {
  const { me, error } = useMe();
  if (error && !me) return <div className="min-h-screen flex items-center justify-center p-6 text-center" data-testid="account-error"><div><h1 className="text-2xl font-bold">Can't load your account</h1><p className="text-slate-600 mt-2">{error}</p></div></div>;
  if (!me) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading your workspace…</div>;
  return children;
}

export function SignedInOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Checking your session…</div>;
  return user ? children : <Navigate to="/sign-in" replace />;
}

export default function DashboardLayout() {
  return (
    <SignedInOnly>
      <MeProvider>
        <Gate><Shell items={NAV} extra={<AdminLink />} title="Dashboard"><TopStatus /></Shell></Gate>
      </MeProvider>
    </SignedInOnly>
  );
}
