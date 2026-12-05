import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {getPaystackApiSecret} from "@/lib/paystack/server";

export function createAdsAdminClient(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error("Advertising payment service is not configured.");
 return createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}
export async function verifyAndActivateAdPayment(reference:string){
 const admin=createAdsAdminClient();
 const {data:payment,error}=await admin.from("ad_payments").select("id,advertiser_id,campaign_id,amount_minor,currency,status").eq("provider_reference",reference).maybeSingle();
 if(error||!payment)throw new Error("Advertising payment record was not found.");
 if(payment.status==="paid")return {ok:true,already_processed:true};
 const response=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+getPaystackApiSecret(),Accept:"application/json"},cache:"no-store"});
 const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;domain?:string;id?:number}}|null;
 if(!response.ok||!result?.status||!result.data)throw new Error(result?.message||"Paystack could not verify this advertising payment.");
 const p=result.data;const expected=process.env.PAYSTACK_MODE==="test"?"test":"live";
 if(p.domain!==expected||p.status!=="success"||p.reference!==reference||p.amount!==Number(payment.amount_minor)||p.currency!==payment.currency)throw new Error("Paystack payment details do not match this campaign order.");
 const now=new Date().toISOString();
 const {error:updateError}=await admin.from("ad_payments").update({status:"paid",paid_at:now,provider_transaction_id:String(p.id||""),updated_at:now}).eq("id",payment.id).eq("status","pending");
 if(updateError)throw new Error(updateError.message);
 const {data:campaign,error:campaignError}=await admin.from("ad_campaigns").select("id,starts_at,ends_at,name,placement,review_status").eq("id",payment.campaign_id).maybeSingle();
 if(campaignError||!campaign)throw new Error("Paid campaign could not be found.");if(campaign.review_status!=="approved")throw new Error("Campaign approval was withdrawn. Contact DSquare Stories support.");
 const start=campaign.starts_at?new Date(campaign.starts_at):new Date();const end=campaign.ends_at?new Date(campaign.ends_at):null;
 const status=start>new Date()?"scheduled":end&&end<=new Date()?"completed":"active";
 const {error:campaignUpdateError}=await admin.from("ad_campaigns").update({payment_status:"paid",paid_at:now,status,updated_at:now}).eq("id",campaign.id).eq("review_status","approved").select("id").maybeSingle();
 if(campaignUpdateError)throw new Error(campaignUpdateError.message);
 const invoiceNumber="DSQ-AD-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+payment.id.slice(0,8).toUpperCase();
 await admin.from("ad_invoices").upsert({payment_id:payment.id,advertiser_id:payment.advertiser_id,invoice_number:invoiceNumber,amount_minor:payment.amount_minor,currency:payment.currency,metadata:{campaign_name:campaign.name,placement:campaign.placement}}, {onConflict:"payment_id",ignoreDuplicates:true});
 return {ok:true,already_processed:false};
}
