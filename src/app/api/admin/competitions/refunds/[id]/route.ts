import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient} from "@/lib/paystack/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const trustedAdminIds=new Set(["f33ec3d0-bf28-4127-b7ec-c5998f329c56"]);
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user||!(user.app_metadata?.role==="admin"||trustedAdminIds.has(user.id)))return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await params;const body=await request.json().catch(()=>null) as {status?:string;provider_reference?:string;admin_note?:string}|null;
 if(!body||!["requested","approved","rejected","processing","paid"].includes(body.status||""))return NextResponse.json({error:"Invalid refund status."},{status:400});
 if(body.status==="paid"&&!body.provider_reference?.trim())return NextResponse.json({error:"A bank or Paystack refund reference is required."},{status:400});
 try{const admin=createPaystackAdminClient();const {data:refund,error}=await admin.from("competition_refund_requests").select("id,payment_id,user_id").eq("id",id).maybeSingle();if(error||!refund)return NextResponse.json({error:"Refund request not found."},{status:404});
 const {error:updateError}=await admin.from("competition_refund_requests").update({status:body.status,provider_reference:body.provider_reference||null,admin_note:(body.admin_note||"").slice(0,1000),updated_at:new Date().toISOString()}).eq("id",id);if(updateError)throw updateError;
 const paymentStatus=body.status==="paid"?"refunded":body.status==="rejected"?"paid":"refund_pending";
 const {error:paymentError}=await admin.from("competition_entry_payments").update({status:paymentStatus,updated_at:new Date().toISOString()}).eq("id",refund.payment_id);if(paymentError)throw paymentError;
 await admin.from("notifications").insert({recipient_id:refund.user_id,type:"competition_refund",message:body.status==="paid"?"Your DSquare Stories competition entry refund has been marked as paid.":body.status==="rejected"?"Your competition refund request was not approved. Please contact support if you need clarification.":"Your competition refund request is now "+body.status+".",is_read:false});
 return NextResponse.json({ok:true});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to update refund."},{status:500});}
}
