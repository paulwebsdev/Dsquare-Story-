import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const body=await request.json().catch(()=>null) as {campaign_id?:string;event_type?:string;event_key?:string}|null;
 if(!body?.campaign_id||!body.event_key||!["impression","click"].includes(body.event_type||""))return NextResponse.json({error:"Invalid ad event."},{status:400});
 if(!/^[0-9a-f-]{36}$/i.test(body.event_key))return NextResponse.json({error:"Invalid event key."},{status:400});
 try{const admin=createAdsAdminClient();const now=new Date();const {data:campaign}=await admin.from("ad_campaigns").select("id,status,starts_at,ends_at").eq("id",body.campaign_id).eq("review_status","approved").eq("payment_status","paid").maybeSingle();
 if(!campaign||campaign.status!=="active"||(campaign.starts_at&&new Date(campaign.starts_at)>now)||(campaign.ends_at&&new Date(campaign.ends_at)<=now))return NextResponse.json({ok:false},{status:404});
 const auth=await createClient();const {data:{user}}=auth?await auth.auth.getUser():{data:{user:null}};
 const {error}=await admin.from("ad_events").insert({campaign_id:campaign.id,event_type:body.event_type,event_key:body.event_key,user_id:user?.id||null});
 if(error&&error.code!=="23505")throw error;
 if(!error){const column=body.event_type==="impression"?"impressions":"clicks";const {data:current}=await admin.from("ad_campaigns").select(column).eq("id",campaign.id).maybeSingle();await admin.from("ad_campaigns").update({[column]:Number(current?.[column]||0)+1,updated_at:now.toISOString()}).eq("id",campaign.id);}
 return NextResponse.json({ok:true});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to record ad event."},{status:500});}
}
