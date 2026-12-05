import {NextResponse,type NextRequest} from "next/server";
import {verifyAndCreditPaystackPurchase,verifyPaystackWebhook} from "@/lib/paystack/server";
import {verifyAndActivateAdPayment} from "@/lib/ads/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function POST(request:NextRequest){
  const rawBody=await request.text();
  if(!verifyPaystackWebhook(rawBody,request.headers))
    return NextResponse.json({error:"Invalid Paystack webhook signature."},{status:401});
  let event:{event?:string;data?:{reference?:string;metadata?:{product_type?:string}}};
  try{event=JSON.parse(rawBody) as typeof event;}catch{return NextResponse.json({error:"Invalid webhook payload."},{status:400});}
  if(event.event!=="charge.success") return NextResponse.json({received:true});
  const reference=event.data?.reference;
  if(!reference) return NextResponse.json({error:"Missing transaction reference."},{status:400});
  try{
    if(event.data?.metadata?.product_type==="advertising"||reference.startsWith("DSQAD")){await verifyAndActivateAdPayment(reference);return NextResponse.json({received:true,processed:true,product:"advertising"});}
    await verifyAndCreditPaystackPurchase(reference);
    return NextResponse.json({received:true,processed:true});
  }catch(error){
    return NextResponse.json({error:error instanceof Error?error.message:"Unable to process payment."},{status:400});
  }
}
