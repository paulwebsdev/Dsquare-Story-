"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
export function FollowButton({profileId,initialFollowerCount=0}:{profileId:string;initialFollowerCount?:number}){
 const [db]=useState(()=>createClient());const [userId,setUserId]=useState<string|null>(null);const [following,setFollowing]=useState(false);const [count,setCount]=useState(initialFollowerCount);const [busy,setBusy]=useState(false);const [ready,setReady]=useState(false);const [error,setError]=useState("");
 useEffect(()=>{let alive=true;async function load(){const {data:{user}}=await db.auth.getUser();if(!alive)return;setUserId(user?.id||null);if(user&&user.id!==profileId){const {data}=await db.from("follows").select("follower_id").eq("follower_id",user.id).eq("following_id",profileId).maybeSingle();if(alive)setFollowing(Boolean(data));}setReady(true);}void load();return()=>{alive=false;};},[db,profileId]);
 async function toggle(){if(!userId)return;if(userId===profileId||busy)return;setBusy(true);setError("");if(following){const {error:e}=await db.from("follows").delete().eq("follower_id",userId).eq("following_id",profileId);if(e)setError(e.message);else{setFollowing(false);setCount(n=>Math.max(0,n-1));}}else{const {error:e}=await db.from("follows").insert({follower_id:userId,following_id:profileId});if(e){if(e.code==="23505"){setFollowing(true);}else setError(e.message);}else{setFollowing(true);setCount(n=>n+1);}}setBusy(false);}
 if(ready&&userId===profileId)return <span className="follow-self-label">This is your profile · {count.toLocaleString()} followers</span>;
 if(ready&&!userId)return <Link className="button button-dark follow-button" href="/login?next=%2Fpeople">Sign in to follow</Link>;
 return <div className="follow-action-wrap"><button type="button" className={following?"button button-outline follow-button is-following":"button button-dark follow-button"} disabled={!ready||busy} onClick={()=>void toggle()}>{busy?"Please wait…":following?"Following · Unfollow":"Follow"}</button><span className="follow-count">{count.toLocaleString()} followers</span>{error&&<small className="follow-error" role="alert">{error}</small>}</div>;
}
