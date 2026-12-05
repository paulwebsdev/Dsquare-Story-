"use client";
import {useEffect} from "react";
export function AdEventTracker({campaignId}:{campaignId:string}){
 useEffect(()=>{const key=crypto.randomUUID();void fetch("/api/ads/events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({campaign_id:campaignId,event_type:"impression",event_key:key}),keepalive:true}).catch(()=>{});},[campaignId]);
 return null;
}
