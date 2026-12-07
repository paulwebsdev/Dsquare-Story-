import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-b7ec-c5998f329c56";
const cell=(v:unknown)=>'"'+String(v??"").replaceAll('"','""')+'"';
export async function GET(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user||(user.id!==ADMIN_ID&&user.app_metadata?.role!=="admin"))return NextResponse.json({error:"Admin access required."},{status:403});
 const from=request.nextUrl.searchParams.get("from");const to=request.nextUrl.searchParams.get("to");
 try{
  const db=createAdsAdminClient();let q=db.from("ad_payments").select("id,provider_reference,amount_minor,currency,status,created_at,paid_at,advertiser_accounts(business_name,contact_email),ad_campaigns(name,placement)").order("created_at",{ascending:false}).limit(10000);
  if(from)q=q.gte("created_at",from);if(to)q=q.lte("created_at",to+"T23:59:59.999Z");
  const {data:payments,error}=await q;if(error)throw error;
  let rq=db.from("ad_refunds").select("provider_reference,amount_minor,currency,status,reason,created_at,advertiser_accounts(business_name,contact_email)").order("created_at",{ascending:false}).limit(10000);
  if(from)rq=rq.gte("created_at",from);if(to)rq=rq.lte("created_at",to+"T23:59:59.999Z");
  const {data:refunds,error:refundError}=await rq;if(refundError)throw refundError;
  let dq=db.from("ad_payment_disputes").select("provider_reference,event_type,status,resolution,created_at,advertiser_accounts(business_name,contact_email)").order("created_at",{ascending:false}).limit(10000);
  if(from)dq=dq.gte("created_at",from);if(to)dq=dq.lte("created_at",to+"T23:59:59.999Z");
  const {data:disputes,error:disputeError}=await dq;if(disputeError)throw disputeError;
  const header=["Record type","Reference","Advertiser","Email","Campaign","Placement","Amount minor","Currency","Status","Reason","Created at","Paid at"];
  // Supabase relationship result types are dynamic until generated database typings are added.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paymentRows=(payments||[]).map((p:any)=>["payment",p.provider_reference,p.advertiser_accounts?.business_name,p.advertiser_accounts?.contact_email,p.ad_campaigns?.name,p.ad_campaigns?.placement,p.amount_minor,p.currency,p.status,"",p.created_at,p.paid_at]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const refundRows=(refunds||[]).map((r:any)=>["refund",r.provider_reference,r.advertiser_accounts?.business_name,r.advertiser_accounts?.contact_email,"","",r.amount_minor,r.currency,r.status,r.reason,r.created_at,""]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const disputeRows=(disputes||[]).map((d:any)=>["dispute",d.provider_reference,d.advertiser_accounts?.business_name,d.advertiser_accounts?.contact_email,"","", "", "",d.status,d.event_type+" "+(d.resolution||""),d.created_at,""]);
  const csv=[header,...paymentRows,...refundRows,...disputeRows].map(row=>row.map(cell).join(",")).join("\r\n");
  return new NextResponse(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="dsquare-advertising-financial-report.csv"',"Cache-Control":"private, no-store"}});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to export report."},{status:500});}
}
