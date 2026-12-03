'use client';
import Link from "next/link";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {BookOpen,Compass,House,Menu,Moon,PenLine,Sun,UserRound,X,Bookmark,Wallet} from "lucide-react";
import {useTheme} from "@/components/theme-provider";
import {NotificationLink} from "@/components/notification-link";
const links=[["Home","/",House],["Discover","/discover",Compass],["Write","/write",PenLine],["My Library","/library",Bookmark],["Profile","/profile/edit",UserRound],["Wallet","/wallet",Wallet]] as const;
export function SiteHeader(){
 const [open,setOpen]=useState(false);
 const {theme,toggleTheme}=useTheme();
 const pathname=usePathname();
 useEffect(()=>{setOpen(false);},[pathname]);
 useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[open]);
 const active=(href:string)=>href==="/" ? pathname==="/" : pathname===href||pathname.startsWith(href+"/");
 return <><header className="app-header"><div className="app-header-inner">
  <Link href="/" className="app-brand" aria-label="DSquare Stories home"><span className="app-brand-mark"><BookOpen size={20}/></span><span>DSquare<span>Stories</span><small>READ · IMAGINE · BELONG</small></span></Link>
  <nav className="app-desktop-nav" aria-label="Main navigation">{links.slice(0,3).map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined}><I size={16}/>{n}</Link>)}</nav>
  <div className="app-header-actions"><NotificationLink/><button className="app-icon-button" onClick={toggleTheme} aria-label={theme==="light"?"Switch to dark mode":"Switch to light mode"}>{theme==="light"?<Moon size={18}/>:<Sun size={18}/>}</button><Link className="app-signin" href="/login">Sign in</Link><Link className="button button-dark app-join" href="/signup">Join free</Link><button className="app-icon-button app-menu-button" onClick={()=>setOpen(!open)} aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="app-mobile-menu">{open?<X/>:<Menu/>}</button></div>
 </div>{open&&<nav id="app-mobile-menu" className="app-mobile-menu" aria-label="Mobile navigation">{links.map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined}><I size={17}/>{n}</Link>)}<Link href="/login" onClick={()=>setOpen(false)}>Sign in</Link></nav>}</header>
 <nav className="app-bottom-nav" aria-label="Main navigation">{links.map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined}><I size={20}/><span>{n==="My Library"?"Library":n}</span></Link>)}</nav></>;
}
