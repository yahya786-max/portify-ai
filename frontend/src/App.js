import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import SupabaseAuthProvider from "./components/auth/SupabaseAuthProvider";
import { SignInPage, SignUpPage, ForgotPasswordPage, UpdatePasswordPage } from "./pages/AuthPages";
import PublicLayout from "./components/site/PublicLayout";
import Home from "./pages/Home";
import { HowItWorksPage, TemplatesPage, PricingPage, AboutPage, ContactPage, LegalPage, NotFound } from "./pages/PublicPages";
import PublicPortfolio from "./pages/PublicPortfolio";
import DashboardLayout from "./dashboard/DashboardLayout";
import { Overview, MyPortfolios, DashTemplates } from "./dashboard/Overview";
import CreateWizard from "./dashboard/CreateWizard";
import Editor from "./dashboard/Editor";
import ResumePage from "./dashboard/ResumePage";
import { Subscription, Checkout, PaymentHistory, SettingsPage, HelpPage } from "./dashboard/Billing";
import AdminLayout, { AdminOverview, AdminUsers, AdminPortfolios, AdminTemplates, AdminSubscriptions, AdminAI, AdminReports, AdminSupport } from "./admin/AdminPages";
import { AdminPayments, AdminSettings } from "./admin/AdminPayments";
import { publicApi } from "./lib/api";

// Detects <username>.<platform-domain> so wildcard subdomains render the published portfolio.
function useSubdomain() {
  const host = window.location.hostname;
  const isStaticHost = host.endsWith("github.io") || host === "localhost" || host === "127.0.0.1";
  const [state, setState] = useState(!isStaticHost && host.split(".").length >= 3 ? undefined : null);
  useEffect(() => {
    if (state !== undefined || isStaticHost) return;
    publicApi.get("/config/public").then(({ data }) => {
      const d = data.domain;
      const sub = d && host.endsWith(`.${d}`) ? host.slice(0, -(d.length + 1)) : "";
      setState(sub && sub !== "www" && !sub.includes(".") ? sub : null);
    }).catch(() => setState(null));
  }, [host, state, isStaticHost]);
  return state;
}

function App() {
  const sub = useSubdomain();
  if (sub === undefined) return null;
  if (sub) return <><PublicPortfolio username={sub} /><Toaster /></>;
  return (
    <BrowserRouter basename={process.env.PUBLIC_URL || "/"}>
      <SupabaseAuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
            <Route path="/refund-policy" element={<LegalPage kind="refund" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/update-password" element={<UpdatePasswordPage />} />
          <Route path="/p/:username" element={<PublicPortfolio />} />
          <Route path="/resume/:id" element={<ResumePage />} />
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<Overview />} />
            <Route path="portfolios" element={<MyPortfolios />} />
            <Route path="create" element={<CreateWizard />} />
            <Route path="editor/:id" element={<Editor />} />
            <Route path="templates" element={<DashTemplates />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="checkout/:planId" element={<Checkout />} />
            <Route path="payments" element={<PaymentHistory />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="help" element={<HelpPage />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="portfolios" element={<AdminPortfolios />} />
            <Route path="templates" element={<AdminTemplates />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="subscriptions" element={<AdminSubscriptions />} />
            <Route path="ai-usage" element={<AdminAI />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="support" element={<AdminSupport />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Routes>
        <Toaster richColors position="top-right" />
      </SupabaseAuthProvider>
    </BrowserRouter>
  );
}

export default App;
