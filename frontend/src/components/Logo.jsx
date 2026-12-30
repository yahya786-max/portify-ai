import { Link } from "react-router-dom";

export const LogoMark = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#4F46E5" />
    <path d="M10 23V9h7a5 5 0 0 1 0 10h-7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="23" cy="23" r="2.4" fill="#A5B4FC" />
  </svg>
);

export const Logo = ({ to = "/", light = false }) => (
  <Link to={to} data-testid="brand-logo" className="flex items-center gap-2.5 group">
    <LogoMark className="w-8 h-8 transition-transform duration-300 group-hover:rotate-[-6deg]" />
    <span className={`font-display font-extrabold text-lg tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
      Portify<span className="text-indigo-600">AI</span>
    </span>
  </Link>
);
