"use client";
import {useState} from "react";
import {Copy,Share2,Check} from "lucide-react";
import {showToast} from "@/components/toast-notifications";
export function ReferralShareButton({url}:{url:string}){
 const [copied,setCopied]=useState(false);
 async function copy(){try{await navigator.clipboard.writeText(url);setCopied(true);showToast("Referral link copied successfully.","success");window.setTimeout(()=>setCopied(false),2200);}catch{setCopied(false);showToast("Could not copy the referral link.","error");}}
 async function share(){if(navigator.share){try{await navigator.share({title:"Join DSquare Stories",text:"Read amazing stories and join the DSquare Stories community.",url});showToast("Share invitation opened.","success");}catch{}}else await copy();}
 return <div className="referral-share-actions"><button type="button" className="button button-dark" onClick={()=>void copy()}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?"Copied":"Copy referral link"}</button><button type="button" className="button button-outline" onClick={()=>void share()}><Share2 size={16}/> Share invite</button></div>;
}