import {createHmac} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const body=await request.json().catch(()=>null) as {campaign_id?:string;event_type?:string;event_key?:string}|null;
 if(!body?.campaign_id||!body.event_key||!["impression","click"].includes(body.event_type||""))return NextResponse.json({error:"Invalid ad event."},{status:400});
 if(!/^[0-9a-f-]{36}$/i.test(body.event_key))return NextResponse.json({error:"Invalid event key."},{status:400});
 try{const admin=createAdsAdminClient();const now=new Date();const ip=request.headers.get("x-real-ip")||request.headers.get("x-forwarded-for")?.split(",").pop()?.trim()||"unknown";const secret=process.env.AD_EVENT_HASH_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY||"dsquare-ad-event";const ipHash=createHmac("sha256",secret).update(ip).digest("hex");const windowMs=body.event_type==="impression"?30*60*1000:2*60*1000;const {count}=await admin.from("ad_events").select("id",{count:"exact",head:true}).eq("ip_hash",ipHash).gte("created_at",new Date(Date.now()-60000).toISOString());if((count||0)>=80)return NextResponse.json({error:"Ad event limit reached."},{status:429});const {data:campaign}=await admin.from("ad_campaigns").select("id,status,starts_at,ends_at").eq("id",body.campaign_id).eq("review_status","approved").in("payment_status",["paid","not_required"]).maybeSingle();
 if(!campaign||!["active","scheduled"].includes(campaign.status)||(campaign.starts_at&&new Date(campaign.starts_at)>now)||(campaign.ends_at&&new Date(campaign.ends_at)<=now))return NextResponse.json({ok:false},{status:404});
 const auth=await createClient();const {data:{user}}=auth?await auth.auth.getUser():{data:{user:null}};
 const {error}=await admin.from("ad_events").insert({campaign_id:campaign.id,event_type:body.event_type,event_key:body.event_key,user_id:user?.id||null,ip_hash:ipHash});
 if(error&&error.code!=="23505")throw error;
 return NextResponse.json({ok:true});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to record ad event."},{status:500});}
}
