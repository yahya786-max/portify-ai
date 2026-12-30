import * as T from "./templates";
import { paletteStyle } from "./themes";
import { visibleKeys } from "./parts";
import { SAMPLE_PORTFOLIO } from "./sample";

export const TEMPLATE_COMPONENTS = {
  "student-minimal": T.StudentMinimal,
  "developer-modern": T.DeveloperModern,
  "creative-designer": T.CreativeDesigner,
  "professional-corporate": T.ProfessionalCorporate,
  "freelancer": T.Freelancer,
  "dark-modern": T.DarkModern,
  "elegant-personal": T.ElegantPersonal,
  "academic": T.Academic,
};

export function PortfolioRenderer({ portfolio, showBranding = false, className = "" }) {
  const Tpl = TEMPLATE_COMPONENTS[portfolio.template_id] || T.StudentMinimal;
  const keys = visibleKeys(portfolio.sections, portfolio.content);
  return (
    <div className={`@container pf-bg pf-fg min-h-full ${className}`} style={paletteStyle(portfolio.theme)} data-testid="portfolio-render">
      <Tpl c={portfolio.content} keys={keys} showBranding={showBranding} />
    </div>
  );
}

// Scaled-down live render of a template using labelled SAMPLE data.
export function TemplateThumb({ templateId, theme, height = 260, portfolio }) {
  const scale = 0.32;
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ height }}>
      <div className="absolute top-0 left-0 origin-top-left pointer-events-none" style={{ width: `${100 / scale}%`, transform: `scale(${scale})` }}>
        <PortfolioRenderer portfolio={portfolio || { ...SAMPLE_PORTFOLIO, template_id: templateId, theme: theme || SAMPLE_PORTFOLIO.theme }} />
      </div>
      {!portfolio && <span className="absolute bottom-2 right-2 text-[10px] font-semibold uppercase tracking-wider bg-slate-900/80 text-white px-2 py-0.5 rounded">Sample data</span>}
    </div>
  );
}
