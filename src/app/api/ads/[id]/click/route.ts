import {createHmac} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {createAdsAdminClient} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 try{const admin=createAdsAdminClient();const now=new Date();const {data:ad}=await admin.from("ad_campaigns").select("id,destination_url,status,starts_at,ends_at,review_status,payment_status").eq("id",id).maybeSingle();
 if(!ad||!ad.destination_url||!["active","scheduled"].includes(ad.status)||ad.review_status!=="approved"||!["paid","not_required"].includes(ad.payment_status)||(ad.starts_at&&new Date(ad.starts_at)>now)||(ad.ends_at&&new Date(ad.ends_at)<=now))return NextResponse.redirect(new URL("/",request.url));
 const ip=request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||request.headers.get("x-real-ip")||"unknown";const secret=process.env.AD_EVENT_HASH_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY||"dsquare-ad-event";const ipHash=createHmac("sha256",secret).update(ip).digest("hex");const {count}=await admin.from("ad_events").select("id",{count:"exact",head:true}).eq("ip_hash",ipHash).gte("created_at",new Date(Date.now()-60000).toISOString());if((count||0)>=80)return NextResponse.redirect(new URL("/",request.url));const {error}=await admin.from("ad_events").insert({campaign_id:id,event_type:"click",event_key:crypto.randomUUID(),ip_hash:ipHash});if(error&&error.code!=="23505")throw error;
 const target=new URL(ad.destination_url);if(target.protocol!=="https:")return NextResponse.redirect(new URL("/",request.url));
 return NextResponse.redirect(target);
 }catch{return NextResponse.redirect(new URL("/",request.url));}
}
