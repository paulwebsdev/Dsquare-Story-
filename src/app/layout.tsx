import type {Metadata} from "next";
import "./globals.css";
import {ThemeProvider} from "@/components/theme-provider";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng";
const brandImage="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEik3ccnMKAp5GQaonsOvBangj92ic9aLj35DpNdxUuTMucC5zfCtgElgI8bgXx_H18EIJ9YxXFaBYJGt1CdiCfVnvHhDHa4";
export const metadata:Metadata={
 metadataBase:new URL(siteUrl),
 title:{default:"DSquare Stories — Read, Imagine, Belong",template:"%s | DSquare Stories"},
 description:"Discover original stories, read new chapters, meet writers and publish your own stories on DSquare Stories.",
 applicationName:"DSquare Stories",
 icons:{
  icon:[{url:brandImage}],
  shortcut:[{url:brandImage}],
  apple:[{url:brandImage}]
 },
 openGraph:{
  type:"website",
  siteName:"DSquare Stories",
  title:"DSquare Stories — Read, Imagine, Belong",
  description:"Discover original stories, read new chapters, meet writers and publish your own stories.",
  url:siteUrl,
  images:[{url:brandImage,alt:"DSquare Stories — Read, Write and Share",width:1200,height:630}]
 },
 twitter:{
  card:"summary_large_image",
  title:"DSquare Stories — Read, Imagine, Belong",
  description:"Discover original stories, read new chapters and publish your own stories.",
  images:[{url:brandImage,alt:"DSquare Stories — Read, Write and Share"}]
 },
 verification:{google:"coHuRxThDAkUzTKzSTftGDy9alZXuEOyuFFJUcP7-dw"}
};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><ThemeProvider><SiteHeader/><main>{children}</main><SiteFooter/></ThemeProvider></body></html>;}
