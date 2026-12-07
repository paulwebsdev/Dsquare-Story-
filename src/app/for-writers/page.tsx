import Link from "next/link";
import type {Metadata} from "next";
import {ArrowRight,BookOpen,CheckCircle2,PenLine,Users,Wallet} from "lucide-react";

export const metadata:Metadata={
 title:"Write and Publish Stories on DSquare Stories",
 description:"Join DSquare Stories as a writer. Create stories, publish chapters, reach readers and learn about creator reward features and writing tools.",
 alternates:{canonical:"/for-writers"},
 robots:{index:true,follow:true},
 openGraph:{title:"Write on DSquare Stories",description:"Create your free account, publish your stories and find your readers on DSquare Stories.",url:"/for-writers",type:"website"},
};

const steps=[
 ["Create your account","Sign up for free, confirm your email and open Writer Studio."],
 ["Build your story","Add a title, synopsis, category and cover, then create your chapters."],
 ["Preview and publish","Check your story before publishing. Your drafts remain private until you choose to publish."],
 ["Connect with readers","Share your story, respond to readers and keep building your writing community."],
];

export default function ForWritersPage(){
 return <div className="container section for-writers-page">
  <section className="for-writers-hero">
   <span className="eyebrow">A HOME FOR YOUR NEXT STORY</span>
   <h1>Your words deserve<br/><em>to find their readers.</em></h1>
   <p>DSquare Stories is a place to publish original stories, share chapters, connect with readers and grow your writing journey.</p>
   <div className="for-writers-actions"><Link href="/signup" className="button button-dark">Create a free writer account <ArrowRight size={16}/></Link><Link href="/discover" className="for-writers-secondary">Explore stories first</Link></div>
   <div className="for-writers-highlights"><span><PenLine size={16}/> Publish your own work</span><span><Users size={16}/> Find your readers</span><span><BookOpen size={16}/> Build chapter-by-chapter</span></div>
  </section>
  <section className="for-writers-steps">
   <div className="for-writers-section-heading"><span className="eyebrow">HOW IT WORKS</span><h2>Start writing in four steps.</h2></div>
   <div className="for-writers-step-grid">{steps.map(([title,description],i)=><article className="for-writers-step" key={title}><b>0{i+1}</b><h3>{title}</h3><p>{description}</p></article>)}</div>
  </section>
  <section className="for-writers-benefits">
   <article><PenLine size={22}/><h3>Your writing space</h3><p>Use Writer Studio to manage multiple stories, add chapters, edit details and preview your work.</p></article>
   <article><Users size={22}/><h3>A reader community</h3><p>Readers can discover stories, follow writers, comment, review and join Story Clubs.</p></article>
   <article><Wallet size={22}/><h3>Creator reward features</h3><p>Eligible creators may receive D-Coin rewards from supported reader gifts and premium chapter purchases, subject to the feature rules.</p></article>
  </section>
  <section className="for-writers-earnings"><div><span className="eyebrow">UNDERSTAND REWARDS</span><h2>Clear information. No earnings promises.</h2><p>D-Coins are platform credits, not cash, and cannot be withdrawn. Any cash earnings or withdrawals are separate and depend on eligible, settled and funded earnings under the platform rules. Publishing a story does not guarantee income. Review the current terms before using paid or reward features.</p><Link href="/help" className="for-writers-secondary">Read the Help Centre <ArrowRight size={15}/></Link></div><CheckCircle2 size={32}/></section>
  <section className="for-writers-bottom-cta"><h2>Ready to share your story?</h2><p>Create your free account and start building your story library.</p><Link href="/signup" className="button button-dark">Join DSquare Stories <ArrowRight size={16}/></Link></section>
 </div>;
}
