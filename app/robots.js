export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/routines", "/connect"],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://l1ft-remastered.vercel.app/sitemap.xml",
    host: "https://l1ft-remastered.vercel.app",
  };
}
