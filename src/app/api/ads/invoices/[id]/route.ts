import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
const esc=(v:unknown)=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const db=await createClient();if(!db)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {data:account}=await db.from("advertiser_accounts").select("id,business_name,contact_email").eq("user_id",user.id).maybeSingle();
 if(!account)return NextResponse.json({error:"Advertiser account not found."},{status:404});
 const {data:invoice,error}=await db.from("ad_invoices").select("invoice_number,amount_minor,currency,issued_at,metadata").eq("id",id).eq("advertiser_id",account.id).maybeSingle();
 if(error||!invoice)return NextResponse.json({error:"Invoice not found."},{status:404});
 const amount=(Number(invoice.amount_minor)/100).toLocaleString("en-NG",{style:"currency",currency:invoice.currency});
 const html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(invoice.invoice_number)}</title><style>body{font:16px Arial,sans-serif;max-width:720px;margin:50px auto;padding:24px;color:#182238}header{border-bottom:2px solid #5368d8;padding-bottom:20px}h1{color:#5368d8}small{color:#667085}.total{font-size:28px;font-weight:bold;margin:35px 0}button{padding:12px 20px;background:#5368d8;color:white;border:0;border-radius:8px}@media print{button{display:none}}</style></head><body><header><h1>DSquare Stories</h1><p>Advertising payment receipt</p></header><h2>Invoice ${esc(invoice.invoice_number)}</h2><p>Advertiser: ${esc(account.business_name)}</p><p>Email: ${esc(account.contact_email||user.email||"")}</p><p>Issued: ${new Date(invoice.issued_at).toLocaleString("en-NG")}</p><p>Campaign: ${esc(invoice.metadata?.campaign_name||"Advertising campaign")}</p><div class="total">${amount}</div><p><small>Paid via Paystack · NGN</small></p><button onclick="window.print()">Print / Save as PDF</button></body></html>`;
 return new NextResponse(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store"}});
}
