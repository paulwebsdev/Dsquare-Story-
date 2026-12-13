'use client';
import Link from "next/link";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {BookOpen,Compass,House,Menu,Moon,PenLine,Sun,UserRound,Wallet,X,Gift,Bookmark,LayoutDashboard,Trophy,Users,Download} from "lucide-react";
import {useTheme} from "@/components/theme-provider";
import {NotificationLink} from "@/components/notification-link";
import {createClient} from "@/lib/supabase/client";
const links=[["Home","/",House],["Discover","/discover",Compass],["Following","/following",BookOpen],["People","/people",Users],["Clubs","/clubs",Users],["Write","/write",PenLine],["My Stories","/my-stories",BookOpen],["Competitions","/competitions",Trophy],["My Library","/library",Bookmark],["Offline","/offline",Download],["Profile","/profile/edit",UserRound],["Wallet","/wallet",Wallet],["Refer","/referrals",Gift]] as const;
export function SiteHeader(){
 const [open,setOpen]=useState(false);
 const [signedIn,setSignedIn]=useState(false);
 const [isAdmin,setIsAdmin]=useState(false);
 const {theme,toggleTheme}=useTheme();
 const pathname=usePathname();
 useEffect(()=>{
  const db=createClient();
  let alive=true;
  const syncUser=(user:{id?:string;app_metadata?:Record<string,unknown>}|null|undefined)=>{
   if(!alive)return;
   setSignedIn(Boolean(user));
   setIsAdmin(user?.app_metadata?.role==="admin"||user?.id==="f33ec3d0-bf28-4127-b7ec-c5998f329c56");
  };
  db.auth.getSession().then(({data})=>syncUser(data.session?.user));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>syncUser(session?.user));
  return()=>{alive=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[open]);
 const signOut=async()=>{const db=createClient();await db.auth.signOut();setSignedIn(false);setIsAdmin(false);setOpen(false);window.location.assign("/login");};
 const active=(href:string)=>href==="/" ? pathname==="/" : pathname===href||pathname.startsWith(href+"/");
 return <><header className="app-header"><div className="app-header-inner">
  <Link href="/" className="app-brand" aria-label="DSquare Stories home"><span className="app-brand-mark"><img src="https://raw.githubusercontent.com/paulwebsdev/Dsquare-Story-/main/1797017964447.jpg" alt="DSquare Stories icon" width="39" height="39" /></span><span>DSquare<span>Stories</span><small>READ · IMAGINE · BELONG</small></span></Link>
  <nav className="app-desktop-nav" aria-label="Main navigation">{links.slice(0,7).map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined} onClick={()=>setOpen(false)}><I size={16}/>{n}</Link>)}</nav>
  <div className="app-header-actions"><NotificationLink/><button className="app-icon-button" onClick={toggleTheme} aria-label={theme==="light"?"Switch to dark mode":"Switch to light mode"}>{theme==="light"?<Moon size={18}/>:<Sun size={18}/>}</button>{signedIn?<><Link className="app-signin" href="/library">My Library</Link><Link className="app-signin" href="/wallet">Wallet</Link><Link className="app-signin" href="/my-promotions">My Promotions</Link><Link className="app-signin" href="/competitions/my-entries">My competitions</Link>{isAdmin&&<Link className="app-signin" href="/admin"><LayoutDashboard size={15}/> Admin</Link>}<Link className="button button-dark app-join" href="/profile/edit">My account</Link><button className="app-signin" type="button" onClick={signOut}>Sign out</button></>:<><Link className="app-signin" href="/login">Sign in</Link><Link className="button button-dark app-join" href="/signup">Join free</Link></>}<button className="app-icon-button app-menu-button" onClick={()=>setOpen(!open)} aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="app-mobile-menu">{open?<X/>:<Menu/>}</button></div>
 </div>{open&&<nav id="app-mobile-menu" className="app-mobile-menu" aria-label="Mobile navigation">{links.slice(0,signedIn?11:5).map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined} onClick={()=>setOpen(false)}><I size={17}/>{n}</Link>)}{isAdmin&&<Link href="/admin" className={active("/admin")?"is-active":""} onClick={()=>setOpen(false)}><LayoutDashboard size={17}/>Admin dashboard</Link>}{signedIn?<><Link href="/competitions/my-entries" onClick={()=>setOpen(false)}>My competitions</Link><Link href="/profile/edit" onClick={()=>setOpen(false)}>My account</Link><button className="app-mobile-signout" type="button" onClick={signOut}>Sign out</button></>:<><Link href="/login" onClick={()=>setOpen(false)}>Sign in</Link><Link href="/signup" onClick={()=>setOpen(false)}>Join free</Link></>}</nav>}</header>
 <nav className="app-bottom-nav" aria-label="Main navigation">{links.slice(0,signedIn?6:3).map(([n,h,I])=><Link key={n} href={h} className={active(h)?"is-active":""} aria-current={active(h)?"page":undefined}><I size={20}/><span>{n==="My Library"?"Library":n}</span></Link>)}</nav></>;
}
