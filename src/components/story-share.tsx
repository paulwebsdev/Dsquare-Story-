"use client";
import {useState} from "react";
import {Share2,Copy,MessageCircle,Facebook,Send} from "lucide-react";
export function StoryShare({title,storyId}:{title:string;storyId?:string}){
 const [copied,setCopied]=useState(false);
 const shareUrl=()=>typeof window!=="undefined"?window.location.href:"";
 const encodedUrl=encodeURIComponent(typeof window!=="undefined"?window.location.href:"");
 const encodedTitle=encodeURIComponent(title);
 async function recordShare(){if(storyId)try{await fetch("/api/referrals/share",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({storyId})});}catch{}}
 async function copy(){try{await navigator.clipboard.writeText(shareUrl());await recordShare();setCopied(true);window.setTimeout(()=>setCopied(false),2200);}catch{setCopied(false);}}
 async function nativeShare(){if(navigator.share){try{await navigator.share({title,text:"Read this story on DSquare Stories",url:shareUrl()});await recordShare();}catch{}}else await copy();}
 return <div className="story-share" aria-label="Share this story"><strong><Share2 size={17}/> Share this story</strong><div className="story-share-actions"><button type="button" onClick={()=>void nativeShare()}><Share2 size={16}/> Share</button><a href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><MessageCircle size={16}/> WhatsApp</a><a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><Facebook size={16}/> Facebook</a><a href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}><Send size={16}/> Telegram</a><a href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`} target="_blank" rel="noreferrer" onClick={()=>void recordShare()}>𝕏</a><button type="button" onClick={()=>void copy()}><Copy size={16}/> {copied?"Copied!":"Copy link"}</button></div></div>;
}