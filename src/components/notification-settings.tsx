"use client";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {showToast} from "@/components/toast-notifications";
type Preferences={new_follower_notifications:boolean;story_like_notifications:boolean;comment_notifications:boolean;reply_notifications:boolean;new_chapter_notifications:boolean;new_story_notifications:boolean;creator_level_notifications:boolean;writer_announcement_notifications:boolean};
const defaults:Preferences={new_follower_notifications:true,story_like_notifications:true,comment_notifications:true,reply_notifications:true,new_chapter_notifications:true,new_story_notifications:true,creator_level_notifications:true,writer_announcement_notifications:true};
const options:{key:keyof Preferences;title:string;description:string}[]=[
 {key:"new_follower_notifications",title:"New followers",description:"When someone follows your writer profile."},
 {key:"story_like_notifications",title:"Story likes",description:"When a reader likes one of your published stories."},
 {key:"comment_notifications",title:"Story comments",description:"When a reader comments on your story."},
 {key:"reply_notifications",title:"Comment replies",description:"When someone replies to your comment."},
 {key:"new_story_notifications",title:"New stories from followed writers",description:"When a writer you follow publishes a new story."},
 {key:"new_chapter_notifications",title:"New chapters from followed writers",description:"When a writer you follow publishes a new chapter."},
 {key:"creator_level_notifications",title:"Creator level achievements",description:"When you unlock a new creator level and its opportunities."},
 {key:"writer_announcement_notifications",title:"Writer announcements",description:"When a writer you follow posts an announcement."}
];
export function NotificationSettings(){
 const [db]=useState(()=>createClient());const [prefs,setPrefs]=useState<Preferences>(defaults);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 useEffect(()=>{let active=true;(async()=>{const {data:{user}}=await db.auth.getUser();if(!user){if(active){setNotice("Sign in to manage your notification preferences.");setLoading(false);}return;}const {data,error}=await db.from("notification_preferences").select("new_follower_notifications,story_like_notifications,comment_notifications,reply_notifications,new_chapter_notifications,new_story_notifications,creator_level_notifications,writer_announcement_notifications").eq("user_id",user.id).maybeSingle();if(active){if(data)setPrefs({...defaults,...data});if(error)setNotice("Could not load your preferences. You can still try saving them.");setLoading(false);}})();return()=>{active=false;};},[db]);
 async function save(){setBusy(true);setNotice("");const {data:{user}}=await db.auth.getUser();if(!user){setNotice("Please sign in first.");showToast("Sign in to update notification preferences.","warning");setBusy(false);return;}const {error}=await db.from("notification_preferences").upsert({user_id:user.id,...prefs,updated_at:new Date().toISOString()},{onConflict:"user_id"});setNotice(error?"Could not save your preferences. Please try again.":"Your notification preferences have been saved.");showToast(error?"Notification preferences could not be saved.":"Notification preferences saved successfully.",error?"error":"success");setBusy(false);}
 return <section className="panel notification-settings"><div><span className="eyebrow">YOUR CONTROL</span><h2>In-app notifications</h2><p className="muted">Choose which activity alerts appear in your DSquare Stories notification centre.</p></div>{loading?<p className="muted">Loading preferences…</p>:<div className="notification-preference-list">{options.map(item=><label key={item.key} className="notification-preference"><span><strong>{item.title}</strong><small>{item.description}</small></span><input type="checkbox" checked={prefs[item.key]} onChange={e=>setPrefs(v=>({...v,[item.key]:e.target.checked}))}/></label>)}</div>}<button className="button button-dark" onClick={()=>void save()} disabled={loading||busy||!!notice.startsWith("Sign in")}>{busy?"Saving…":"Save preferences"}</button>{notice&&<p className="muted" role="status">{notice}</p>}</section>;
}
