import {createHmac,randomUUID} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 try{
  const admin=createAdsAdminClient();const now=new Date();
  const {data:ad}=await admin.from("ad_campaigns").select("id,advertiser_id,destination_url,status,starts_at,ends_at,review_status,payment_status").eq("id",id).maybeSingle();
  if(!ad||!ad.destination_url||!["active","scheduled"].includes(ad.status)||ad.review_status!=="approved"||!["paid","not_required"].includes(ad.payment_status)||(ad.starts_at&&new Date(ad.starts_at)>now)||(ad.ends_at&&new Date(ad.ends_at)<=now))return NextResponse.redirect(new URL("/",request.url));
  const target=new URL(ad.destination_url);if(target.protocol!=="https:")return NextResponse.redirect(new URL("/",request.url));
  const auth=await createClient();const {data:{user}}=auth?await auth.auth.getUser():{data:{user:null}};
  const ownAccount=user?await admin.from("advertiser_accounts").select("id").eq("user_id",user.id).eq("id",ad.advertiser_id).maybeSingle():{data:null};
  if(!(user&&(user.app_metadata?.role==="admin"||ownAccount.data))){
   const ip=request.headers.get("x-real-ip")||request.headers.get("x-forwarded-for")?.split(",").pop()?.trim()||null;
   const secret=process.env.AD_EVENT_HASH_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY;
   const ipHash=ip&&secret?createHmac("sha256",secret).update(ip).digest("hex"):null;
   let duplicate=false;
   if(ipHash){const {count}=await admin.from("ad_events").select("id",{count:"exact",head:true}).eq("ip_hash",ipHash).gte("created_at",new Date(Date.now()-60000).toISOString());if((count||0)>=80)return NextResponse.redirect(new URL("/",request.url));
    const {data:recent}=await admin.from("ad_events").select("id").eq("campaign_id",id).eq("event_type","click").eq("ip_hash",ipHash).gte("created_at",new Date(Date.now()-2*60*1000).toISOString()).limit(1);duplicate=Boolean(recent?.length);}
   if(!duplicate){const {error}=await admin.from("ad_events").insert({campaign_id:id,event_type:"click",event_key:randomUUID(),ip_hash:ipHash,user_id:user?.id||null});if(error&&error.code!=="23505")throw error;}
  }
  return NextResponse.redirect(target);
 }catch{return NextResponse.redirect(new URL("/",request.url));}
}
