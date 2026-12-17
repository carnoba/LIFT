const BASE = "https://l1ft-remastered.vercel.app";

export default function sitemap() {
  const lastModified = new Date();
  return [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/routines`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE}/connect`, lastModified, changeFrequency: "monthly", priority: 0.6 },
  ];
}
