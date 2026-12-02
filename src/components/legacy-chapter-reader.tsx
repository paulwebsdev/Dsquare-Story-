'use client';
import Link from "next/link";
import {useEffect,useState} from "react";
type Props={storySlug:string;chapterNumber:number;title:string;body:string;previous:number|null;next:number|null};
export function LegacyChapterReader(p:Props){
 const [font,setFont]=useState(19);
 useEffect(()=>{const n=Number(localStorage.getItem("dsquareweb-reader-font"));if(n>=15&&n<=27){const timer=window.setTimeout(()=>setFont(n),0);return()=>window.clearTimeout(timer);}},[]);
 function change(n:number){setFont(n);localStorage.setItem("dsquareweb-reader-font",String(n));}
 return <article className="reader-content">
 <div className="reader-tools"><button className="icon-button" onClick={()=>change(Math.max(15,font-1))} aria-label="Decrease text size">−</button><span>Text size</span><button className="icon-button" onClick={()=>change(Math.min(27,font+1))} aria-label="Increase text size">＋</button></div>
 <span className="eyebrow">CHAPTER {p.chapterNumber} · DSQUARE STORIES</span><h1>{p.title}</h1>
 <div className="reader-prose legacy-prose" style={{fontSize:font}} dangerouslySetInnerHTML={{__html:p.body}}/>
 <nav className="chapter-navigation">{p.previous?<Link className="button button-outline" href={`/story/${p.storySlug}/chapter/${p.previous}`}>← Previous</Link>:<span/>}{p.next?<Link className="button button-dark" href={`/story/${p.storySlug}/chapter/${p.next}`}>Next chapter →</Link>:<Link className="button button-dark" href={`/story/${p.storySlug}`}>Finish story</Link>}</nav>
 </article>;
}
