import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LIAM FARM",
    short_name: "LIAM FARM",
    lang: "id",
    start_url: "/",
    display: "standalone",
    background_color: "#141a16",
    theme_color: "#242424",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      {
        src: "/icons/512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Kalender", url: "/?view=kalender" },
      { name: "Kalkulator", url: "/?view=kalkulator" },
    ],
  };
}
