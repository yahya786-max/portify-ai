import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { publicApi, fileUrl } from "../lib/api";
import { useSeo } from "../lib/seo";
import { PortfolioRenderer } from "../portfolio/Renderer";

export default function PublicPortfolio({ username: fromHost }) {
  const params = useParams();
  const username = fromHost || params.username;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    publicApi.get(`/public/portfolios/${username}`).then((r) => { setData(r.data); publicApi.post(`/public/portfolios/${username}/view`).catch(() => {}); }).catch(() => setError("This portfolio doesn't exist or isn't published."));
  }, [username]);
  const p = data?.content?.personal;
  useSeo(data ? data.seo_title || `${p.full_name} — ${p.title}` : "Portfolio", data ? data.seo_description || data.content.headline || p.intro : "", p?.photo_id ? fileUrl(p.photo_id) : undefined);
  if (error) return <div className="min-h-screen flex items-center justify-center p-6 text-center" data-testid="public-portfolio-missing"><div><h1 className="text-3xl font-bold">Portfolio not found</h1><p className="mt-2 text-slate-600">{error}</p><a href="/" className="btn-primary mt-6">Build yours with Portify AI</a></div></div>;
  if (!data) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading…</div>;
  return <div className="min-h-screen" data-testid="public-portfolio"><PortfolioRenderer portfolio={data} showBranding={data.show_branding} className="min-h-screen" /></div>;
}
