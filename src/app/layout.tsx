import type {Metadata} from "next";
import "./globals.css";
import {ThemeProvider} from "@/components/theme-provider";
import {SiteHeader} from "@/components/site-header";
import {SiteFooter} from "@/components/site-footer";
export const metadata:Metadata={metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://dsquareweb.name.ng"),title:{default:"DSquareWeb Stories — Where Every Story Finds Its Reader",template:"%s | DSquareWeb"},description:"Discover stories, read new chapters, meet writers and publish your own stories on DSquareWeb.",verification:{google:"coHuRxThDAkUzTKzSTftGDy9alZXuEOyuFFJUcP7-dw"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><ThemeProvider><SiteHeader/><main>{children}</main><SiteFooter/></ThemeProvider></body></html>;}