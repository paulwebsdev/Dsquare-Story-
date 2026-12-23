import type {Metadata,Viewport} from "next";
import "./globals.css";
import {ThemeProvider} from "@/components/theme-provider";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
import {OfflineServiceWorker} from "@/components/offline-service-worker";
import {OfflineConnectionStatus} from "@/components/offline-connection-status";
import {PwaInstallPrompt} from "@/components/pwa-install-prompt";
import {SiteSplashScreen} from "@/components/site-splash-screen";
import {SiteAnalyticsTracker} from "@/components/site-analytics-tracker";
import {ToastNotifications} from "@/components/toast-notifications";
const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||"https://dsquarestories.name.ng";
const brandImage="https://raw.githubusercontent.com/paulwebsdev/Dsquare-Story-/main/1797017964447.jpg";
const siteStructuredData={
 "@context":"https://schema.org",
 "@graph":[
  {"@type":"Organization","@id":siteUrl+"/#organization","name":"DSquare Stories","url":siteUrl,"logo":{"@type":"ImageObject","url":brandImage},"description":"A home for discovering original stories, reading chapters, meeting writers and publishing your own stories."},
  {"@type":"WebSite","@id":siteUrl+"/#website","url":siteUrl,"name":"DSquare Stories","alternateName":"DSquare","publisher":{"@id":siteUrl+"/#organization"},"inLanguage":"en"}
 ]
};
export const viewport:Viewport={width:"device-width",initialScale:1,viewportFit:"cover",themeColor:"#173d2b"};
export const metadata:Metadata={
 metadataBase:new URL(siteUrl),
 title:{default:"DSquare Stories — Read, Imagine, Belong",template:"%s | DSquare Stories"},
 description:"Discover original stories, read new chapters, meet writers and publish your own stories on DSquare Stories.",
 applicationName:"DSquare Stories",
 icons:{icon:[{url:brandImage}],shortcut:[{url:brandImage}],apple:[{url:brandImage}]},
 openGraph:{type:"website",siteName:"DSquare Stories",title:"DSquare Stories — Read, Imagine, Belong",description:"Discover original stories, read new chapters, meet writers and publish your own stories.",url:siteUrl,images:[{url:brandImage,alt:"DSquare Stories — Read, Write and Share",width:1200,height:630}]},
 twitter:{card:"summary_large_image",title:"DSquare Stories — Read, Imagine, Belong",description:"Discover original stories, read new chapters and publish your own stories.",images:[{url:brandImage,alt:"DSquare Stories — Read, Write and Share"}]},
 verification:{google:"coHuRxThDAkUzTKzSTftGDy9alZXuEOyuFFJUcP7-dw"}
};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(siteStructuredData).replace(/</g,"\\u003c")}}/><ThemeProvider><SiteAnalyticsTracker/><ToastNotifications/><SiteSplashScreen/><OfflineServiceWorker/><PwaInstallPrompt/><SiteHeader/><OfflineConnectionStatus/><main>{children}</main><SiteFooter/></ThemeProvider></body></html>;}
