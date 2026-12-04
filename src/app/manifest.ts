import type { MetadataRoute } from "next";

/** Lets phones "Add to Home screen" with the MAHANDI icon and colours. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MAHANDI TECH SUPPLIERS",
    short_name: "MAHANDI",
    description: "Genuine iPhone and Samsung Galaxy devices, delivered across East and Southern Africa.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
