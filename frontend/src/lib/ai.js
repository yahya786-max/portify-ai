// Merge AI output into content without adding new items (AI only fills text of items the user entered).
export function applyAI(content, gen) {
  const c = structuredClone(content);
  ["headline", "about", "summary", "contact_text"].forEach((k) => { if (gen[k]) c[k] = gen[k]; });
  if (gen.intro) c.personal.intro = gen.intro;
  ["skills", "projects", "education", "experience"].forEach((k) => {
    (gen[k] || []).forEach(({ index, description }) => {
      if (c[k][index] && description) c[k][index].description = description;
    });
  });
  return c;
}

export const EMPTY_CONTENT = {
  personal: { full_name: "", title: "", location: "", email: "", phone: "", photo_id: "", intro: "" },
  headline: "", about: "", summary: "", contact_text: "",
  skills: [], education: [], experience: [], projects: [], certifications: [], achievements: [], languages: [],
  socials: { linkedin: "", github: "", twitter: "", instagram: "", dribbble: "", behance: "", youtube: "", website: "" },
};

export const PORTFOLIO_TYPES = [
  ["student", "Student"], ["web_developer", "Web Developer"], ["software_developer", "Software Developer"],
  ["graphic_designer", "Graphic Designer"], ["uiux_designer", "UI/UX Designer"], ["freelancer", "Freelancer"],
  ["business_professional", "Business Professional"], ["photographer", "Photographer"],
  ["content_creator", "Content Creator"], ["other", "Other"],
];

export const THEMES = [
  ["light", "Light"], ["dark", "Dark"], ["minimal", "Minimal"], ["professional", "Professional"], ["creative", "Creative"],
];
