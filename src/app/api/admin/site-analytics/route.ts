import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
type ProfileRow={id:string;username:string|null;display_name:string|null};
type SessionRow={session_id:string;visitor_id:string;user_id:string|null;first_seen_at:string;last_seen_at:string;active_seconds:number;page_views:number;current_path:string|null;landing_path:string|null;referrer:string|null;device_type:string};
type EventRow={id:string;session_id:string;visitor_id:string;user_id:string|null;event_type:"page_view"|"click";event_label:string|null;page_path:string;target_path:string|null;occurred_at:string};
type MemberEventRow={id:string;user_id:string;event_type:string;summary:string;entity_type:string|null;entity_id:string|null;entity_title:string|null;entity_path:string|null;occurred_at:string;metadata:Record<string,unknown>};
function enrich<T extends {user_id:string|null}>(row:T,profiles:Map<string,ProfileRow>){const profile=row.user_id?profiles.get(row.user_id):undefined;return {...row,visitor_name:row.user_id?(profile?.display_name||profile?.username||"Signed-in member"):"Anonymous visitor",username:row.user_id?profile?.username||null:null};}
export async function GET(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();
 if(!user||(user.id!==ADMIN_ID&&user.app_metadata?.role!=="admin"))return NextResponse.json({error:"Administrator access required."},{status:403});
 const days=Number(request.nextUrl.searchParams.get("days")||7);
 const range=[0,1,7,30,90].includes(days)?days:7;
 const since=range===0?null:new Date(Date.now()-range*86400000).toISOString();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!secret)return NextResponse.json({error:"Add SUPABASE_SERVICE_ROLE_KEY to the server environment."},{status:503});
 const admin=createSupabaseClient(url,secret,{auth:{autoRefreshToken:false,persistSession:false}});
 const sessionsQuery=admin.from("site_analytics_sessions").select("session_id,visitor_id,user_id,first_seen_at,last_seen_at,active_seconds,page_views,current_path,landing_path,referrer,device_type").order("last_seen_at",{ascending:false}).limit(5000);
 const eventsQuery=admin.from("site_analytics_events").select("id,session_id,visitor_id,user_id,event_type,event_label,page_path,target_path,occurred_at").order("occurred_at",{ascending:false}).limit(10000);
 if(since){sessionsQuery.gte("last_seen_at",since);eventsQuery.gte("occurred_at",since);}
 const [{data:sessions,error:sessionError},{data:events,error:eventError}]=await Promise.all([sessionsQuery,eventsQuery]);
 if(sessionError||eventError)return NextResponse.json({error:sessionError?.message||eventError?.message||"Analytics query failed."},{status:500});
 // A browser session can span a sign-out/sign-in switch. Prefer the latest
 // authenticated identity recorded on its events so the visit appears under
 // the member who actually generated those actions.
 const eventUserBySession=new Map<string,string>();
 for(const event of [...(events||[])].sort((a,b)=>new Date(b.occurred_at).getTime()-new Date(a.occurred_at).getTime())){
  if(event.user_id&&!eventUserBySession.has(event.session_id))eventUserBySession.set(event.session_id,event.user_id);
 }
 const effectiveUserId=(session:SessionRow)=>eventUserBySession.get(session.session_id)||session.user_id;
 const userIds=Array.from(new Set([
  ...(sessions||[]).map(s=>effectiveUserId(s)),
  ...(events||[]).map(e=>e.user_id)
 ].filter(Boolean) as string[]));
 const {data:profiles}=userIds.length?await admin.from("profiles").select("id,username,display_name").in("id",userIds):{data:[]};
 const profileRows=(profiles||[]) as ProfileRow[];
 const profileMap=new Map(profileRows.map(p=>[p.id,p]));
 const memberQuery=admin.from("member_activity_events").select("id,user_id,event_type,summary,entity_type,entity_id,entity_title,entity_path,occurred_at,metadata").in("user_id",userIds).order("occurred_at",{ascending:false}).limit(10000);
 if(since)memberQuery.gte("occurred_at",since);
 const {data:memberEvents,error:memberError}=userIds.length?await memberQuery:{data:[],error:null};
 if(memberError)return NextResponse.json({error:"Could not load account activity."},{status:500});
 const sessionRows=(sessions||[]) as SessionRow[];
 const eventRows=(events||[]) as EventRow[];
 const now=Date.now();
 const visitorIds=new Set(sessionRows.map(s=>effectiveUserId(s)?"user:"+effectiveUserId(s):"browser:"+s.visitor_id));
 const activeVisitorIds=new Set(sessionRows.filter(s=>now-new Date(s.last_seen_at).getTime()<=90000).map(s=>effectiveUserId(s)?"user:"+effectiveUserId(s):"browser:"+s.visitor_id));
 const pageViews=eventRows.filter(e=>e.event_type==="page_view").length;
 const totalSeconds=sessionRows.reduce((sum,s)=>sum+(s.active_seconds||0),0);
 const pageCounts=new Map<string,number>();
 for(const event of eventRows)if(event.event_type==="page_view")pageCounts.set(event.page_path,(pageCounts.get(event.page_path)||0)+1);
 const topPages=Array.from(pageCounts,([path,count])=>({path,count})).sort((a,b)=>b.count-a.count).slice(0,12);
 
 return NextResponse.json({
  range,
  summary:{visitors:visitorIds.size,sessions:sessionRows.length,activeVisitors:activeVisitorIds.size,pageViews,totalSeconds,averageSeconds:(sessions||[]).length?Math.round(totalSeconds/sessionRows.length):0},
  topPages,sessions:sessionRows.map(row=>enrich({...row,user_id:effectiveUserId(row)},profileMap)),events:eventRows.map(row=>enrich(row,profileMap)),memberEvents:(memberEvents||[]).map(row=>({...row,visitor_name:profileMap.get(row.user_id)?.display_name||profileMap.get(row.user_id)?.username||"Signed-in member",username:profileMap.get(row.user_id)?.username||null}))
 },{headers:{"Cache-Control":"private, no-store"}});
}
