import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient} from "@/lib/paystack/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const trustedAdminIds=new Set(["f33ec3d0-bf28-4127-b7ec-c5998f329c56"]);
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user||!(user.app_metadata?.role==="admin"||trustedAdminIds.has(user.id)))return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await params;const body=await request.json().catch(()=>({})) as {reason?:string};
 try{const admin=createPaystackAdminClient();const {data:competition,error}=await admin.from("creator_competitions").select("id,status").eq("id",id).maybeSingle();if(error||!competition)return NextResponse.json({error:"Competition not found."},{status:404});
 const {data:payments,error:paymentError}=await admin.from("competition_entry_payments").select("id,user_id").eq("competition_id",id).eq("status","paid");if(paymentError)throw paymentError;
 const {error:updateError}=await admin.from("creator_competitions").update({status:"closed",cancellation_reason:(body.reason||"Cancelled by DSquare Stories admin.").slice(0,500),updated_at:new Date().toISOString()}).eq("id",id);if(updateError)throw updateError;
 for(const p of payments||[]){const {error:e}=await admin.from("competition_entry_payments").update({status:"refund_pending",updated_at:new Date().toISOString()}).eq("id",p.id);if(e)throw e;const {error:r}=await admin.from("competition_refund_requests").upsert({payment_id:p.id,user_id:p.user_id,reason:"Competition cancelled by DSquare Stories.",status:"requested"},{onConflict:"payment_id"});if(r)throw r;await admin.from("notifications").insert({recipient_id:p.user_id,type:"competition_refund",message:"The competition has been cancelled. Your paid entry is queued for refund review.",is_read:false});}
 return NextResponse.json({ok:true,refunds_queued:payments?.length||0});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to cancel competition."},{status:500});}
}
