import {NextResponse,type NextRequest} from "next/server";
import {verifyPaystackWebhook} from "@/lib/paystack/server";
import {verifyAndActivateAdPayment} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const raw=await request.text();if(!verifyPaystackWebhook(raw,request.headers))return NextResponse.json({error:"Invalid Paystack signature."},{status:401});
 let event:{event?:string;data?:{reference?:string;metadata?:{product_type?:string}}};try{event=JSON.parse(raw)}catch{return NextResponse.json({error:"Invalid payload."},{status:400});}
 if(event.event!=="charge.success"||event.data?.metadata?.product_type!=="advertising")return NextResponse.json({received:true,ignored:true});
 const ref=event.data?.reference;if(!ref)return NextResponse.json({error:"Missing reference."},{status:400});
 try{await verifyAndActivateAdPayment(ref);return NextResponse.json({received:true,processed:true});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Could not process payment."},{status:400});}
}
