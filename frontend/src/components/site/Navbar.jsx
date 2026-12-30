import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Show, UserButton } from "@clerk/react";
import { Menu, X } from "lucide-react";
import { Logo } from "../Logo";

const LINKS = [["/how-it-works", "How it works"], ["/templates", "Templates"], ["/pricing", "Pricing"], ["/about", "About"], ["/contact", "Contact"]];

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed z-50 top-0 inset-x-0 backdrop-blur-xl bg-white/85 border-b border-slate-200/80">
      <div className="container-x h-16 flex items-center justify-between">
        <Logo />
        <nav className="hidden md:flex items-center gap-7">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} data-testid={`nav-${to.slice(1)}`}
              className={({ isActive }) => `text-sm font-medium transition-colors ${isActive ? "text-indigo-600" : "text-slate-600 hover:text-slate-900"}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden md:flex items-center gap-3">
          <Show when="signed-out">
            <Link to="/sign-in" data-testid="nav-login" className="text-sm font-semibold text-slate-700 hover:text-indigo-600">Log in</Link>
            <Link to="/sign-up" data-testid="nav-signup" className="btn-primary">Get started</Link>
          </Show>
          <Show when="signed-in">
            <Link to="/dashboard" data-testid="nav-dashboard" className="btn-primary">Dashboard</Link>
            <UserButton />
          </Show>
        </div>
        <button className="md:hidden p-2" onClick={() => setOpen(!open)} data-testid="nav-mobile-toggle" aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1" data-testid="nav-mobile-menu">
          {LINKS.map(([to, label]) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} className="block py-2 text-slate-700 font-medium">{label}</Link>
          ))}
          <div className="pt-3 flex gap-3">
            <Show when="signed-out">
              <Link to="/sign-in" onClick={() => setOpen(false)} className="btn-secondary flex-1">Log in</Link>
              <Link to="/sign-up" onClick={() => setOpen(false)} className="btn-primary flex-1">Get started</Link>
            </Show>
            <Show when="signed-in">
              <Link to="/dashboard" onClick={() => setOpen(false)} className="btn-primary flex-1">Dashboard</Link>
            </Show>
          </div>
        </div>
      )}
    </header>
  );
}
