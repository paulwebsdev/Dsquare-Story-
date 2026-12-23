"use client";
import {useState} from "react";
import {Share2,Copy,MessageCircle,Facebook,Send} from "lucide-react";
import {showToast} from "@/components/toast-notifications";

type StoryShareProps={title:string;synopsis?:string;storyId?:string};

export function StoryShare({title,synopsis,storyId}:StoryShareProps){
 const [copied,setCopied]=useState(false);
 const shareUrl=()=>typeof window!=="undefined"?window.location.href:"";
 const summary=(synopsis||"Discover this story on DSquare Stories.").replace(/\\s+/g," ").trim();
 const shareText=()=>`${title}\\n\\n${summary}`;
 const encodedUrl=encodeURIComponent(typeof window!=="undefined"?window.location.href:"");
 const encodedTitle=encodeURIComponent(title);
 const encodedSummary=encodeURIComponent(summary);
 const encodedShareText=encodeURIComponent(shareText());
 async function recordShare(){if(storyId)try{await fetch("/api/referrals/share",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({storyId})});}catch{}}
 async function copy(){try{await navigator.clipboard.writeText(`${shareText()}\\n\\nRead on DSquare Stories: ${shareUrl()}`);await recordShare();setCopied(true);showToast("Story link copied. Ready to share!","success");window.setTimeout(()=>setCopied(false),2200);}catch{setCopied(false);showToast("Could not copy the story link. Check clipboard permissions.","error");}}
 async function nativeShare(){if(navigator.share){try{await navigator.share({title,text:summary,url:shareUrl()});await recordShare();showToast("Share sheet opened successfully.","success");}catch{}}else await copy();}
 return <div className="story-share" aria-label="Share this story"><strong><Share2 size={17}/> Share this story</strong><div className="story-share-actions"><button type="button" onClick={()=>void nativeShare()}><Share2 size={16}/> Share</button><a href={`https://wa.me/?text=${encodedShareText}%0A%0ARead%20on%20DSquare%20Stories:%20${encodedUrl}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><MessageCircle size={16}/> WhatsApp</a><a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedSummary}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><Facebook size={16}/> Facebook</a><a href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedShareText}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><Send size={16}/> Telegram</a><a href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent(title+" — "+summary.slice(0,180))}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}>𝕏</a><button type="button" onClick={()=>void copy()}><Copy size={16}/> {copied?"Copied!":"Copy story & link"}</button></div></div>;
}
