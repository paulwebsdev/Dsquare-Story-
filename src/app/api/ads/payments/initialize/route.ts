import {NextResponse,type NextRequest} from "next/server";
import {randomUUID} from "node:crypto";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
import {getPaystackApiSecret} from "@/lib/paystack/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication is unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user?.email)return NextResponse.json({error:"Sign in with an email address to continue."},{status:401});
 const body=await request.json().catch(()=>null) as {campaign_id?:string}|null;if(!body?.campaign_id)return NextResponse.json({error:"Campaign is required."},{status:400});
 try{
  const admin=createAdsAdminClient();
  const {data:account}=await admin.from("advertiser_accounts").select("id,status").eq("user_id",user.id).maybeSingle();
  if(!account||account.status!=="approved")return NextResponse.json({error:"Your advertiser account must be approved first."},{status:403});
  const {data:campaign}=await admin.from("ad_campaigns").select("id,name,advertiser_id,package_id,review_status,payment_status,starts_at,ends_at").eq("id",body.campaign_id).eq("advertiser_id",account.id).maybeSingle();
  if(!campaign||campaign.review_status!=="approved")return NextResponse.json({error:"This campaign has not been approved for payment."},{status:403});
  if(campaign.ends_at&&new Date(campaign.ends_at)<=new Date())return NextResponse.json({error:"The campaign end date has passed. Edit the campaign before paying."},{status:400});
  if(campaign.payment_status==="paid")return NextResponse.json({error:"This campaign is already paid."},{status:409});
  const {data:existing}=await admin.from("ad_payments").select("provider_reference,authorization_url,status").eq("campaign_id",campaign.id).eq("status","pending").maybeSingle();
  if(existing){if(existing.authorization_url)return NextResponse.json({authorization_url:existing.authorization_url,reference:existing.provider_reference,reused:true});return NextResponse.json({error:"A payment checkout is already being prepared. Please wait a moment and try again."},{status:409});}
  const {data:pack}=await admin.from("advertising_packages").select("id,name,duration_days,price_minor,currency,is_active").eq("id",campaign.package_id).eq("is_active",true).maybeSingle();
  if(!pack)return NextResponse.json({error:"This advertising package is unavailable."},{status:400});
  const reference="DSQAD"+randomUUID().replaceAll("-","").slice(0,24).toUpperCase();
  const {error:insertError}=await admin.from("ad_payments").insert({advertiser_id:account.id,campaign_id:campaign.id,package_id:pack.id,provider:"paystack",provider_reference:reference,amount_minor:pack.price_minor,currency:pack.currency,status:"pending"});
  if(insertError){if(insertError.code==="23505")return NextResponse.json({error:"A payment is already pending for this campaign. Return to your advertiser dashboard and continue that checkout."},{status:409});throw insertError;}
  await admin.from("ad_campaigns").update({payment_status:"pending",price_minor:pack.price_minor,currency:pack.currency,updated_at:new Date().toISOString()}).eq("id",campaign.id);
  const origin=process.env.NEXT_PUBLIC_SITE_URL||request.nextUrl.origin;const callback=new URL("/advertise",origin);callback.searchParams.set("payment","success");callback.searchParams.set("reference",reference);
  const paystack=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:"Bearer "+getPaystackApiSecret(),"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({email:user.email,amount:String(pack.price_minor),currency:pack.currency,reference,callback_url:callback.toString(),metadata:{product_type:"advertising",campaign_id:campaign.id,package_id:pack.id}}),cache:"no-store"});
  const result=await paystack.json().catch(()=>null) as {status?:boolean;message?:string;data?:{authorization_url?:string}}|null;
  if(!paystack.ok||!result?.status||!result.data?.authorization_url){await admin.from("ad_payments").update({status:"failed",updated_at:new Date().toISOString()}).eq("provider_reference",reference);return NextResponse.json({error:result?.message||"Unable to start Paystack checkout."},{status:502});}
  await admin.from("ad_payments").update({authorization_url:result.data.authorization_url,updated_at:new Date().toISOString()}).eq("provider_reference",reference).eq("status","pending");
  return NextResponse.json({authorization_url:result.data.authorization_url,reference});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to create advertising payment."},{status:500});}
}
