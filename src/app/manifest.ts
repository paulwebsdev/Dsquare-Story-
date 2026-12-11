import type {MetadataRoute} from "next";

export default function manifest():MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DSquare Stories",
    short_name: "DSquare",
    description: "Discover stories, read chapters and publish your own stories.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#f7f7f2",
    theme_color: "#173d2b",
    categories: ["books", "education", "entertainment"],
    icons: [
      {src: "https://raw.githubusercontent.com/paulwebsdev/Dsquare-Story-/main/1797017964447.jpg", sizes: "any", type: "image/jpeg", purpose: "any"},
      {src: "https://raw.githubusercontent.com/paulwebsdev/Dsquare-Story-/main/1797017964447.jpg", sizes: "any", type: "image/jpeg", purpose: "maskable"}
    ],
    shortcuts: [
      {name: "Discover stories", short_name: "Discover", url: "/discover"},
      {name: "My library", short_name: "Library", url: "/library"}
    ]
  };
}
