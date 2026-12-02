"use client";
import {useEffect} from "react";
import {createClient} from "@/lib/supabase/client";
export function StoryViewTracker({storyId,authorId}:{storyId:string;authorId:string}){useEffect(()=>{let active=true;void(async()=>{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!active||!user||user.id===authorId)return;await db.from("story_views").upsert({story_id:storyId,viewer_id:user.id,viewed_on:new Date().toISOString().slice(0,10)},{onConflict:"story_id,viewer_id,viewed_on",ignoreDuplicates:true});})();return()=>{active=false;};},[storyId,authorId]);return null;}
