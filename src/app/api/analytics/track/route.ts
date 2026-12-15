import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Payload={visitorId?:string;sessionId?:string;eventType?:string;path?:string;label?:string|null;targetPath?:string|null;durationSeconds?:number;deviceType?:string;referrer?:string|null};
function cleanPath(value:unknown){const path=typeof value==="string"?value:"/";return (path.startsWith("/")?path.split(/[?#]/)[0]:"/").slice(0,500)||"/";}
function cleanReferrer(value:unknown){if(typeof value!=="string"||!value)return null;try{const u=new URL(value);return (u.origin+u.pathname).slice(0,500);}catch{return null;}}
export async function POST(request:NextRequest){
 const body=await request.json().catch(()=>null) as Payload|null;
 if(!body||!UUID.test(body.visitorId||"")||!UUID.test(body.sessionId||"")||!["page_view","click","heartbeat"].includes(body.eventType||""))return NextResponse.json({error:"Invalid analytics event."},{status:400});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!secret)return NextResponse.json({error:"Analytics storage is not configured."},{status:503});
 const auth=await createClient();const {data:{user}}=auth?await auth.auth.getUser():{data:{user:null}};
 const admin=createSupabaseClient(url,secret,{auth:{autoRefreshToken:false,persistSession:false}});
 const sessionId=body.sessionId as string;const visitorId=body.visitorId as string;const eventType=body.eventType as "page_view"|"click"|"heartbeat";
 const path=cleanPath(body.path);const now=new Date().toISOString();
 const duration=eventType==="heartbeat"?Math.max(0,Math.min(20,Math.floor(Number(body.durationSeconds)||0))):0;
 const {data:existing,error:readError}=await admin.from("site_analytics_sessions").select("session_id,user_id,active_seconds,page_views,landing_path").eq("session_id",sessionId).maybeSingle();
 if(readError)return NextResponse.json({error:"Could not update analytics session."},{status:500});
 const sessionValues={
  visitor_id:visitorId,user_id:user?.id||existing?.user_id||null,last_seen_at:now,
  active_seconds:(existing?.active_seconds||0)+duration,
  page_views:(existing?.page_views||0)+(eventType==="page_view"?1:0),
  current_path:path,landing_path:existing?.landing_path||path,
  referrer:cleanReferrer(body.referrer),device_type:["mobile","tablet","desktop"].includes(body.deviceType||"")?body.deviceType:"unknown"
 };
 if(existing){
  const {error}=await admin.from("site_analytics_sessions").update(sessionValues).eq("session_id",sessionId);
  if(error)return NextResponse.json({error:"Could not update analytics session."},{status:500});
 }else{
  const {error}=await admin.from("site_analytics_sessions").insert({session_id:sessionId,...sessionValues,first_seen_at:now});
  if(error)return NextResponse.json({error:"Could not start analytics session."},{status:500});
 }
 // If a visitor signs in during this browser session, attach earlier anonymous
 // events from this same session to that account. Do not overwrite events already
 // attributed to another signed-in member.
 if(user){
  const {error:backfillError}=await admin.from("site_analytics_events").update({user_id:user.id}).eq("session_id",sessionId).is("user_id",null);
  if(backfillError)return NextResponse.json({error:"Could not associate earlier visit activity with the signed-in account."},{status:500});
 }
 if(eventType!=="heartbeat"){
  const label=typeof body.label==="string"?body.label.replace(/[\u0000-\u001f]/g," ").trim().slice(0,120):null;
  const targetPath=typeof body.targetPath==="string"?body.targetPath.replace(/[\u0000-\u001f]/g,"").slice(0,500):null;
  const {error}=await admin.from("site_analytics_events").insert({session_id:sessionId,visitor_id:visitorId,user_id:user?.id||existing?.user_id||null,event_type:eventType,event_label:label,page_path:path,target_path:targetPath});
  if(error)return NextResponse.json({error:"Could not record analytics event."},{status:500});
 }
 return NextResponse.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
