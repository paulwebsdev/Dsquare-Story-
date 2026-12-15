import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
export async function GET(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();
 if(!user||(user.id!==ADMIN_ID&&user.app_metadata?.role!=="admin"))return NextResponse.json({error:"Administrator access required."},{status:403});
 const days=Number(request.nextUrl.searchParams.get("days")||7);
 const range=[1,7,30,90].includes(days)?days:7;
 const since=new Date(Date.now()-range*86400000).toISOString();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!secret)return NextResponse.json({error:"Add SUPABASE_SERVICE_ROLE_KEY to the server environment."},{status:503});
 const admin=createSupabaseClient(url,secret,{auth:{autoRefreshToken:false,persistSession:false}});
 const [{data:sessions,error:sessionError},{data:events,error:eventError}]=await Promise.all([
  admin.from("site_analytics_sessions").select("session_id,visitor_id,user_id,first_seen_at,last_seen_at,active_seconds,page_views,current_path,landing_path,referrer,device_type").gte("last_seen_at",since).order("last_seen_at",{ascending:false}).limit(1000),
  admin.from("site_analytics_events").select("id,session_id,visitor_id,user_id,event_type,event_label,page_path,target_path,occurred_at").gte("occurred_at",since).order("occurred_at",{ascending:false}).limit(3000)
 ]);
 if(sessionError||eventError)return NextResponse.json({error:sessionError?.message||eventError?.message||"Analytics query failed."},{status:500});
 const userIds=Array.from(new Set((sessions||[]).map(s=>s.user_id).filter(Boolean) as string[]));
 const {data:profiles}=userIds.length?await admin.from("profiles").select("id,username,display_name").in("id",userIds):{data:[]};
 const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));
 const now=Date.now();
 const visitorIds=new Set((sessions||[]).map(s=>s.visitor_id));
 const activeVisitorIds=new Set((sessions||[]).filter(s=>now-new Date(s.last_seen_at).getTime()<=90000).map(s=>s.visitor_id));
 const pageViews=(events||[]).filter(e=>e.event_type==="page_view").length;
 const totalSeconds=(sessions||[]).reduce((sum,s)=>sum+(s.active_seconds||0),0);
 const pageCounts=new Map<string,number>();
 for(const event of events||[])if(event.event_type==="page_view")pageCounts.set(event.page_path,(pageCounts.get(event.page_path)||0)+1);
 const topPages=Array.from(pageCounts,([path,count])=>({path,count})).sort((a,b)=>b.count-a.count).slice(0,12);
 const enrich=(row:any)=>({...row,visitor_name:row.user_id?(profileMap.get(row.user_id)?.display_name||profileMap.get(row.user_id)?.username||"Signed-in member"):"Anonymous visitor",username:row.user_id?profileMap.get(row.user_id)?.username||null:null});
 return NextResponse.json({
  range,
  summary:{visitors:visitorIds.size,sessions:(sessions||[]).length,activeVisitors:activeVisitorIds.size,pageViews,totalSeconds,averageSeconds:(sessions||[]).length?Math.round(totalSeconds/(sessions||[]).length):0},
  topPages,sessions:(sessions||[]).map(enrich),events:(events||[]).map(enrich)
 },{headers:{"Cache-Control":"private, no-store"}});
}
