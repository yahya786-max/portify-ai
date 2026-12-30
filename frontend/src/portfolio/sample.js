// Clearly labelled SAMPLE data, used only for template previews on marketing pages.
export const SAMPLE_PORTFOLIO = {
  theme: "light",
  sections: ["about", "skills", "experience", "projects", "education", "certifications", "achievements", "contact"].map((key) => ({ key, visible: true })),
  content: {
    personal: { full_name: "Ananya Rao (Sample)", title: "Frontend Developer", location: "Bengaluru, India", email: "sample@example.com", phone: "", photo_id: "", intro: "I build fast, accessible web interfaces." },
    headline: "Crafting delightful, accessible web experiences",
    about: "Sample profile used to preview this template. Frontend developer who enjoys turning complex problems into simple, beautiful interfaces with React and modern CSS.",
    summary: "", contact_text: "Open to frontend roles and freelance projects.",
    skills: [{ name: "React", description: "Component architecture and hooks" }, { name: "TypeScript", description: "" }, { name: "Tailwind CSS", description: "" }, { name: "Figma", description: "" }, { name: "Node.js", description: "" }],
    experience: [{ company: "Sample Labs", role: "Frontend Intern", start: "2024", end: "Present", description: "Built reusable UI components for an internal dashboard." }],
    projects: [
      { name: "Campus Connect", description: "A student event discovery app.", tech: "React, Firebase", link: "", image_id: "" },
      { name: "Budget Buddy", description: "Personal expense tracker with charts.", tech: "Next.js, Chart.js", link: "", image_id: "" },
    ],
    education: [{ institution: "Sample Institute of Technology", degree: "B.Tech, Computer Science", start: "2021", end: "2025", description: "" }],
    certifications: [], achievements: [], languages: ["English", "Hindi", "Kannada"],
    socials: { github: "github.com", linkedin: "linkedin.com", twitter: "", instagram: "", dribbble: "", behance: "", youtube: "", website: "" },
  },
};
