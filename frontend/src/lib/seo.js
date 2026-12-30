import { useEffect } from "react";

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value || "");
}

export function useSeo(title, description, image) {
  useEffect(() => {
    const t = title ? `${title}` : "Portify AI — Build Your Professional Portfolio with AI";
    document.title = t;
    const d = description || "Portify AI turns your details into a beautiful, publish-ready portfolio website with AI. Made for students, developers, designers and professionals in India.";
    setMeta("name", "description", d);
    setMeta("property", "og:title", t);
    setMeta("property", "og:description", d);
    setMeta("property", "og:type", "website");
    setMeta("name", "twitter:card", "summary_large_image");
    if (image) setMeta("property", "og:image", image);
  }, [title, description, image]);
}
