import {createHash} from "node:crypto";
import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
export const runtime="nodejs";export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 try{
  const body=await request.json(),token=String(body.token||""),password=String(body.password||"");
  if(token.length<30||token.length>200)return json({error:"This reset link is invalid or has expired. Request a new one."},400);
  if(password.length<8||password.length>128)return json({error:"Your password must be at least 8 characters."},400);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)return json({error:"Password reset is temporarily unavailable."},503);
  const db=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}}),tokenHash=createHash("sha256").update(token).digest("hex");
  const {data:row,error}=await db.from("password_reset_tokens").select("id,user_id,expires_at,used_at").eq("token_hash",tokenHash).maybeSingle();if(error)throw error;
  if(!row||!row.user_id||row.used_at||!row.expires_at||new Date(row.expires_at).getTime()<=Date.now())return json({error:"This reset link is invalid or has expired. Request a new one."},400);
  const now=new Date().toISOString(),{data:claimed,error:claimError}=await db.from("password_reset_tokens").update({used_at:now}).eq("id",row.id).is("used_at",null).gt("expires_at",now).select("id").maybeSingle();
  if(claimError)throw claimError;if(!claimed)return json({error:"This reset link has already been used or expired. Request a new one."},400);
  const {error:updateError}=await db.auth.admin.updateUserById(row.user_id,{password});
  if(updateError){await db.from("password_reset_tokens").update({used_at:null}).eq("id",row.id);if(/password/i.test(updateError.message))return json({error:updateError.message},400);throw updateError;}
  return json({message:"Your password has been changed. You can now sign in with your new password."});
 }catch(e){console.error("Password reset confirmation failed",e);return json({error:"We couldn't change your password. Please request a new reset link and try again."},500);}
}