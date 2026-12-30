import { Link, Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { Logo } from "../Logo";

const COLS = [
  ["Product", [["/how-it-works", "How it works"], ["/templates", "Templates"], ["/pricing", "Pricing"]]],
  ["Company", [["/about", "About"], ["/contact", "Contact"]]],
  ["Legal", [["/privacy", "Privacy Policy"], ["/terms", "Terms & Conditions"], ["/refund-policy", "Refund Policy"]]],
];

export function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-400" data-testid="site-footer">
      <div className="container-x py-16 grid gap-12 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-5 font-display text-2xl font-bold text-white leading-snug max-w-sm">Your identity. Your portfolio. Powered by AI.</p>
          <p className="mt-4 text-sm">Made in India for students, freelancers and professionals.</p>
        </div>
        {COLS.map(([title, links]) => (
          <div key={title}>
            <h4 className="text-white text-sm font-semibold mb-4">{title}</h4>
            <ul className="space-y-2.5 text-sm">
              {links.map(([to, l]) => <li key={to}><Link to={to} className="hover:text-white transition-colors">{l}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-800">
        <div className="container-x py-6 text-xs flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} Portify AI. All rights reserved.</span>
          <span>Payments via manual UPI verification.</span>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1 pt-16"><Outlet /></main>
      <Footer />
    </div>
  );
}
