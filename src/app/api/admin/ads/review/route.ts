import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
import {sendAdvertiserNotice} from "@/lib/ads/email";
export const runtime="nodejs";export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-b7ec-c5998f329c56";
export async function POST(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user||(user.id!==ADMIN_ID&&user.app_metadata?.role!=="admin"))return NextResponse.json({error:"Admin access required."},{status:403});
 const body=await request.json().catch(()=>null) as {kind?:"account"|"campaign";id?:string;status?:"approved"|"rejected"|"suspended"|"paused"|"active";reason?:string}|null;
 if(!body?.id||!body.kind||!body.status)return NextResponse.json({error:"A target and status are required."},{status:400});
 try{
  const db=createAdsAdminClient();let email:string|null=null;let subject="";let message="";
  if(body.kind==="account"){
   if(!["approved","rejected","suspended"].includes(body.status))return NextResponse.json({error:"Invalid advertiser status."},{status:400});
   const {data:a}=await db.from("advertiser_accounts").select("id,contact_email,business_name").eq("id",body.id).maybeSingle();if(!a)return NextResponse.json({error:"Advertiser account not found."},{status:404});
   const {error}=await db.from("advertiser_accounts").update({status:body.status,updated_at:new Date().toISOString()}).eq("id",a.id);if(error)throw error;
   email=a.contact_email;subject="Advertiser account "+body.status;message=body.status==="approved"?"Your advertiser account for "+a.business_name+" has been approved. You can now submit campaigns for review.":body.status==="rejected"?"Your advertiser account for "+a.business_name+" was not approved. Please contact DSquare Stories support if you need help.":"Your advertiser account for "+a.business_name+" has been suspended. Please contact DSquare Stories support.";
  }else{
   if(!["approved","rejected","paused","active"].includes(body.status))return NextResponse.json({error:"Invalid campaign action."},{status:400});
   const {data:c}=await db.from("ad_campaigns").select("id,name,advertiser_id,review_status,status,payment_status").eq("id",body.id).maybeSingle();if(!c)return NextResponse.json({error:"Campaign not found."},{status:404});
   const {data:a}=await db.from("advertiser_accounts").select("contact_email").eq("id",c.advertiser_id).maybeSingle();email=a?.contact_email||null;
   if(body.status==="approved"||body.status==="rejected"){
    if(c.review_status!=="pending")return NextResponse.json({error:"Only campaigns awaiting review can be approved or rejected. Ask the advertiser to edit and resubmit a rejected campaign."},{status:409});
    const reason=body.status==="rejected"?(body.reason?.trim()||"Please review the campaign and contact support if you need help."):null;
    const {error}=await db.from("ad_campaigns").update({review_status:body.status,rejection_reason:reason,updated_at:new Date().toISOString()}).eq("id",c.id);if(error)throw error;
    subject="Campaign "+body.status+": "+c.name;message=body.status==="approved"?"Your campaign has been approved. Sign in to the advertiser centre to complete payment and launch it.":"Your campaign needs changes before it can be approved. Reason: "+reason;
   }else{
    if(body.status==="paused"&&c.status!=="active")return NextResponse.json({error:"Only active campaigns can be paused."},{status:409});
    if(body.status==="active"&&(c.status!=="paused"||!["paid","not_required"].includes(c.payment_status)||c.review_status!=="approved"))return NextResponse.json({error:"Only approved, paid campaigns can be resumed."},{status:409});
    const {error}=await db.from("ad_campaigns").update({status:body.status,updated_at:new Date().toISOString()}).eq("id",c.id);if(error)throw error;
    subject="Campaign "+body.status+": "+c.name;message="Your campaign delivery has been "+body.status+".";
   }
  }
  await db.from("admin_audit_logs").insert({admin_id:user.id,action:"advertising_"+body.kind+"_"+body.status,target_type:body.kind==="account"?"advertiser_account":"ad_campaign",target_id:body.id,details:{reason:body.reason||null}});
  let emailSent=false;try{const result=await sendAdvertiserNotice(email,subject,message,"ads-"+body.kind+"-"+body.id+"-"+body.status);emailSent=result.sent;}catch{}
  return NextResponse.json({ok:true,email_sent:emailSent});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to update advertising status."},{status:500});}
}