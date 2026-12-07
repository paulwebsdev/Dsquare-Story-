import Link from "next/link";
import type {Metadata} from "next";
import {BookOpen,Compass,PenLine,Users,Bookmark,Download,Target,Gift,Wallet,ShieldCheck,MessageCircle,Star} from "lucide-react";

export const metadata:Metadata={
 title:"Help Centre and Getting Started",
 description:"Learn how to create an account, discover and read stories, publish your writing, join Story Clubs, save stories offline and use DSquare Stories features.",
 alternates:{canonical:"/help"},
};

const guides=[
 {icon:Compass,title:"Discover stories",text:"Browse the Discover page, explore genres and open a story to view its description, author and available chapters.",href:"/discover",label:"Explore stories"},
 {icon:BookOpen,title:"Read and track progress",text:"Open a published story and choose a chapter. Your reading activity can help you continue where you stopped when signed in.",href:"/discover",label:"Find a story"},
 {icon:Bookmark,title:"Save stories to your library",text:"Bookmark stories you want to return to. Visit My Library after signing in to find your saved reading.",href:"/library",label:"Open my library"},
 {icon:PenLine,title:"Start writing and publish",text:"Create an account, open Write, create a story, add its details and chapters, preview your work, then publish when it is ready. Unpublished drafts remain private.",href:"/write",label:"Open Writer Studio"},
 {icon:Users,title:"Join Story Clubs",text:"Visit Story Clubs to discover reader communities, join a club and take part in its discussions where membership is available.",href:"/clubs",label:"Explore clubs"},
 {icon:Download,title:"Read offline",text:"Use the Offline area to save supported published chapters to this device while you have an internet connection. Availability depends on your device and browser storage.",href:"/offline",label:"Open offline library"},
 {icon:Target,title:"Set writing goals",text:"Use writing goals to set a daily or weekly word target and keep track of your writing progress.",href:"/write",label:"Go to writing"},
 {icon:Star,title:"Rate, review and discuss",text:"Where enabled, use story ratings, reviews and chapter comments to share thoughtful feedback. Keep discussions respectful.",href:"/discover",label:"Browse stories"},
 {icon:Gift,title:"Invite readers",text:"Open Referrals to find your invite link. Referral rewards are subject to the programme's qualifying reading and engagement requirements.",href:"/referrals",label:"View referrals"},
 {icon:Wallet,title:"Understand D-Coins",text:"D-Coins are platform credits. Check your wallet for available balance, purchase options and transaction history. D-Coins are not cash and are not withdrawable.",href:"/wallet",label:"Open wallet"},
 {icon:MessageCircle,title:"Get support",text:"If you have an account, sign in and send a support request. Never include your password or full payment-card details.",href:"/contact",label:"Contact support"},
 {icon:ShieldCheck,title:"Account and safety",text:"Use a strong, unique password, keep your email secure, report content that breaks the rules and review our privacy policy and terms.",href:"/privacy",label:"Privacy and safety"},
];

export default function HelpPage(){
 return <div className="container section">
  <div className="page-hero"><span className="eyebrow">DSQUARE STORIES SUPPORT</span><h1>Help Centre</h1><p>Everything you need to get started as a reader or writer, understand the features and find your way around DSquare Stories.</p></div>
  <section className="panel" style={{maxWidth:980,margin:"0 auto 24px"}}>
   <h2>New to DSquare Stories?</h2>
   <p>Create a free account to save your reading, follow the community and start publishing original stories. You can browse public stories before creating an account.</p>
   <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:16}}><Link className="button button-dark" href="/signup">Create a free account</Link><Link className="button button-outline" href="/login">Sign in</Link></div>
  </section>
  <div className="admin-panel-grid" style={{gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:16}}>
   {guides.map((g)=><article className="panel" key={g.title} style={{display:"flex",flexDirection:"column",gap:10}}>
    <g.icon size={23} aria-hidden="true"/><h2 style={{margin:0,fontSize:"1.15rem"}}>{g.title}</h2><p style={{margin:0,flex:1}}>{g.text}</p><Link href={g.href} className="button button-outline" style={{alignSelf:"flex-start"}}>{g.label} →</Link>
   </article>)}
  </div>
  <section className="panel" style={{maxWidth:980,margin:"24px auto 0"}}>
   <h2>Frequently asked questions</h2>
   <h3>Is creating an account free?</h3><p>Yes. You can create a reader account for free. Optional paid features or purchases, when offered, are shown separately before checkout.</p>
   <h3>Can I publish immediately?</h3><p>Writers can create and publish their own stories without waiting for routine manual pre-approval. You are responsible for ensuring your work follows the platform rules. Reports may be reviewed under our moderation process.</p>
   <h3>Can I earn money from writing?</h3><p>Some creator monetisation features may be available subject to eligibility and the terms shown inside the platform. Do not assume that every story or account automatically earns money. Check the Earnings area and the applicable feature rules for current eligibility.</p>
   <h3>Are writing competitions open now?</h3><p>Competitions will be listed on the Competitions page when they are officially announced and registration is open. Do not send entry fees for an unannounced competition.</p>
   <h3>What if I cannot sign in?</h3><p>Use Forgot password on the sign-in page to request a secure reset link. If you still need help, contact support.</p>
   <h3>How do I contact the team?</h3><p>Visit the Contact page and send a support request. Please do not share your password or sensitive payment information.</p>
   <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:16}}><Link href="/contact" className="button button-dark">Contact support</Link><Link href="/terms" className="button button-outline">Read terms</Link></div>
  </section>
 </div>;
}
