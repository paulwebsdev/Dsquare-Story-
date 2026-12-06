import type {Metadata} from "next";
import "./globals.css";
import {ThemeProvider} from "@/components/theme-provider";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng";
export const metadata:Metadata={
 metadataBase:new URL(siteUrl),
 title:{default:"DSquare Stories — Read, Imagine, Belong",template:"%s | DSquare Stories"},
 description:"Discover original stories, read new chapters, meet writers and publish your own stories on DSquare Stories.",
 applicationName:"DSquare Stories",
 openGraph:{type:"website",siteName:"DSquare Stories",title:"DSquare Stories — Read, Imagine, Belong",description:"Discover original stories, read new chapters, meet writers and publish your own stories."},
 twitter:{card:"summary_large_image",title:"DSquare Stories — Read, Imagine, Belong",description:"Discover original stories, read new chapters and publish your own stories."},
 verification:{google:"coHuRxThDAkUzTKzSTftGDy9alZXuEOyuFFJUcP7-dw"}
};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><ThemeProvider><SiteHeader/><main>{children}</main><SiteFooter/></ThemeProvider></body></html>;}
