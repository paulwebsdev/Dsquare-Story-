import {createHash,randomBytes} from "node:crypto";
import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
export const runtime="nodejs"; export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export async function POST(request:Request){
 try{
  const body=await request.json(); const email=String(body.email||"").trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return json({error:"Enter a valid email address."},400);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY, resend=process.env.RESEND_API_KEY, from=process.env.RESEND_FROM_EMAIL, site=process.env.NEXT_PUBLIC_SITE_URL||new URL(request.url).origin;
  if(!url||!key||!resend||!from)return json({error:"Password reset is temporarily unavailable."},503);
  const db=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const ip=request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
  const keys=["ip:"+hash(ip),"email:"+hash(email)], since=new Date(Date.now()-3600000).toISOString();
  for(const k of keys){const {count,error}=await db.from("password_reset_tokens").select("id",{count:"exact",head:true}).eq("request_key",k).gte("created_at",since);if(error)throw error;if((count||0)>=3)return json({message:"If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder."});}
  const {error:rateError}=await db.from("password_reset_tokens").insert(keys.map(request_key=>({request_key})));if(rateError)throw rateError;
  let userId:string|null=null;
  for(let page=1;page<=20&&!userId;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});if(error)throw error;userId=data.users.find(u=>u.email?.toLowerCase()===email)?.id||null;if(data.users.length<1000)break;}
  if(userId){
   const token=randomBytes(32).toString("base64url"), tokenHash=hash(token), expires=new Date(Date.now()+1800000).toISOString();
   const {data:row,error}=await db.from("password_reset_tokens").insert({user_id:userId,request_key:"token",token_hash:tokenHash,expires_at:expires}).select("id").single();if(error)throw error;
   const link=new URL("/reset-password",site);link.searchParams.set("token",token);const href=esc(link.toString());
   const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json"},body:JSON.stringify({from,to:[email],subject:"Reset your DSquare Stories password",html:`<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;color:#172033"><h1>Reset your password</h1><p>We received a request to reset your DSquare Stories password.</p><p><a href="${href}" style="display:inline-block;background:#172033;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none">Create a new password</a></p><p>This link expires in 30 minutes and can only be used once.</p><p>If you did not request this, ignore this email.</p><p>DSquare Stories</p></div>`,text:`Reset your DSquare Stories password: ${link.toString()}\n\nThis link expires in 30 minutes and can only be used once. Ignore this email if you did not request it.`})});
   if(!sent.ok){await db.from("password_reset_tokens").delete().eq("id",row.id);console.error("Resend reset email error", (await sent.text()).slice(0,400));throw new Error("Email delivery failed");}
  }
  return json({message:"If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder."});
 }catch(e){console.error("Password reset request failed",e);return json({error:"We couldn't send the reset email right now. Please wait a moment and try again."},500);}
}