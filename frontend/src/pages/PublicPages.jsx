import { useParams } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/react";
import { useSeo } from "../lib/seo";
import { HowSteps, PricingCards, TemplateGallery, FAQList, PageHero } from "../components/site/Shared";
import { SupportForm } from "../components/site/SupportForm";
import { Logo } from "../components/Logo";

export function HowItWorksPage() {
  useSeo("How it works — Portify AI");
  return <><PageHero eyebrow="How it works" title="Six steps to a portfolio you're proud of." sub="Portify AI guides you from sign-up to a live website. You stay in control of every word." /><section className="container-x py-16 md:py-24"><HowSteps /></section></>;
}

export function TemplatesPage() {
  useSeo("Templates — Portify AI", "Browse 8 professionally designed portfolio templates for students, developers, designers and professionals.");
  return <><PageHero eyebrow="Templates" title="Eight layouts. Five themes. Your content." sub="Previews below use clearly labelled sample data. Your portfolio renders your own information." /><section className="container-x py-16 md:py-24"><TemplateGallery /></section></>;
}

export function PricingPage() {
  useSeo("Pricing — Portify AI", "Free, Pro (₹499 one-time) and Premium (₹149/month) plans for Portify AI.");
  return <><PageHero eyebrow="Pricing" title="Start free. Upgrade when you're ready." sub="Pay securely with any UPI app. Every payment is verified by our team before your plan activates." /><section className="container-x py-16 md:py-24"><PricingCards /><div className="mt-20 max-w-3xl"><h2 className="text-2xl font-bold mb-6">Billing FAQ</h2><FAQList /></div></section></>;
}

export function AboutPage() {
  useSeo("About — Portify AI");
  return (
    <><PageHero eyebrow="About" title="Helping every Indian professional show their best work." />
      <section className="container-x py-16 md:py-24 grid gap-10 md:grid-cols-2 text-slate-600 leading-relaxed">
        <p>Portify AI was built for students preparing for placements, freelancers pitching clients and professionals switching roles. A strong portfolio shouldn't require design or coding skills.</p>
        <p>Our AI is designed to be honest: it improves how you describe what you've done, but never invents qualifications. Your data stays private until you choose to publish.</p>
      </section></>
  );
}

export function ContactPage() {
  useSeo("Contact — Portify AI");
  return (
    <><PageHero eyebrow="Contact" title="We'd love to hear from you." sub="Questions about payments, publishing or your account? Send us a message." />
      <section className="container-x py-16 md:py-24 max-w-3xl"><div className="card-dash"><SupportForm /></div></section></>
  );
}

const LEGAL = {
  privacy: ["Privacy Policy", [
    ["Information we collect", "Account details (name, email) via our sign-in provider, the portfolio content you enter, uploaded images, payment submissions (plan, amount, UTR, optional screenshot) and support messages."],
    ["How we use it", "To provide the portfolio builder, generate AI content you request, verify payments and respond to support. We do not sell your data."],
    ["AI processing", "When you click Generate, your portfolio details are sent to our AI provider solely to produce text for you."],
    ["Visibility", "Drafts, payments and screenshots are private to you and authorised admins. Only portfolios you publish are public."],
    ["Your choices", "You can edit, unpublish or delete portfolios at any time, and request account deletion via Contact."],
  ]],
  terms: ["Terms & Conditions", [
    ["Your content", "You own your content and are responsible for its accuracy. Do not publish false qualifications or unlawful material."],
    ["Usernames", "Portfolio addresses are first-come, first-served. We may reclaim names that are offensive, impersonating or reserved."],
    ["Plans", "Paid features activate only after manual verification of your UPI payment. Premium is a 30-day plan renewed manually."],
    ["Suspension", "We may suspend accounts that abuse the service or violate these terms."],
  ]],
  refund: ["Refund Policy", [
    ["Eligibility", "If a verified payment was made by mistake or the service could not be delivered, contact us within 7 days of verification."],
    ["Process", "Refunds are issued back to the original UPI account after review. Your plan will be downgraded once refunded."],
    ["Non-verified payments", "Payments we cannot match in our account statement are rejected; contact support with proof from your bank if you believe this is an error."],
  ]],
};

export function LegalPage({ kind }) {
  const [title, items] = LEGAL[kind];
  useSeo(`${title} — Portify AI`);
  return (
    <><PageHero eyebrow="Legal" title={title} sub={`Last updated ${new Date().getFullYear()}. This is a template policy — review with a legal professional before launch.`} />
      <section className="container-x py-16 max-w-3xl space-y-8">{items.map(([h, p]) => <div key={h}><h2 className="text-lg font-bold">{h}</h2><p className="mt-2 text-slate-600 leading-relaxed">{p}</p></div>)}</section></>
  );
}

function AuthShell({ children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-slate-950 text-white p-12 grid-bg">
        <Logo light />
        <div><h2 className="text-4xl font-extrabold tracking-tight leading-tight">Your identity.<br />Your portfolio.<br /><span className="text-indigo-400">Powered by AI.</span></h2></div>
        <p className="text-sm text-slate-400">Forgot your password? Use “Forgot password” on the sign-in form to reset it by email.</p>
      </div>
      <div className="flex flex-col items-center justify-center p-4 py-10 bg-slate-50">
        <div className="lg:hidden mb-8"><Logo /></div>
        {children}
      </div>
    </div>
  );
}

export function SignInPage() {
  useSeo("Log in — Portify AI");
  return <AuthShell><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthShell>;
}

export function SignUpPage() {
  useSeo("Sign up — Portify AI");
  return <AuthShell><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthShell>;
}

export function NotFound() {
  const p = useParams();
  return <div className="container-x py-32 text-center" data-testid="not-found"><h1 className="text-4xl font-bold">Page not found</h1><p className="mt-3 text-slate-600">{p["*"]}</p></div>;
}
