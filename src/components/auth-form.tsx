'use client';

import {useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type Mode="login"|"signup"|"forgot"|"reset";

export function AuthForm({mode}:{mode:Mode}){
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState("");
  const [err,setErr]=useState("");
  const [completed,setCompleted]=useState(false);

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setErr("");
    const form=new FormData(e.currentTarget);
    const email=String(form.get("email")||"").trim().toLowerCase();
    const password=String(form.get("password")||"");
    const confirmPassword=String(form.get("confirmPassword")||"");

    if(mode==="reset" && password!==confirmPassword){
      setErr("Your passwords do not match.");
      setBusy(false);
      return;
    }

    try{
      const db=createClient();
      if(mode==="signup"){
        const {data,error}=await db.auth.signUp({
          email,
          password,
          options:{
            emailRedirectTo:(process.env.NEXT_PUBLIC_SITE_URL||location.origin)+"/auth/callback?next=/",
            data:{display_name:String(form.get("displayName")||"").trim()}
          }
        });
        if(error)throw error;
        if(data.session){
          setMsg("Your account is ready. Welcome to DSquare Stories!");
          router.push("/");
          router.refresh();
        }else{
          setMsg("Account created. Check your email to confirm your address before signing in.");
        }
      }else if(mode==="login"){
        const {error}=await db.auth.signInWithPassword({email,password});
        if(error)throw error;
        router.push("/");
        router.refresh();
      }else if(mode==="forgot"){
        const {error}=await db.auth.resetPasswordForEmail(email,{
          redirectTo:(process.env.NEXT_PUBLIC_SITE_URL||location.origin)+"/auth/callback?next=/reset-password"
        });
        if(error)throw error;
        setMsg("If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.");
      }else{
        const {error}=await db.auth.updateUser({password});
        if(error)throw error;
        setCompleted(true);
        setMsg("Your password has been changed successfully. You can now sign in with your new password.");
      }
    }catch(error){
      const message=error instanceof Error?error.message:"Something went wrong. Please try again.";
      if(mode==="reset" && /session|token|expired|invalid/i.test(message)){
        setErr("This password reset link is invalid or has expired. Request a new reset link and try again.");
      }else if(mode==="forgot"){
        setErr("We couldn't send the reset email right now. Please wait a moment and try again.");
      }else{
        setErr(message);
      }
    }finally{
      setBusy(false);
    }
  }

  const titles={login:"Welcome back",signup:"Create your reader account",forgot:"Forgot your password?",reset:"Create a new password"};
  const descriptions={
    login:"Sign in to continue reading and writing on DSquare Stories.",
    signup:"One account lets you read stories and publish your own.",
    forgot:"Enter the email address connected to your account. We'll send you a secure reset link.",
    reset:"Choose a new password for your DSquare Stories account."
  };

  return (
    <form className="auth-form" onSubmit={submit}>
      <div>
        <span className="eyebrow">DSQUARE STORIES ACCOUNT</span>
        <h1>{titles[mode]}</h1>
        <p>{descriptions[mode]}</p>
      </div>

      {mode==="signup" && <label>Display name<input name="displayName" required minLength={2} maxLength={60} autoComplete="name"/></label>}
      {mode!=="reset" && !completed && <label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com"/></label>}
      {(mode==="login"||mode==="signup"||(mode==="reset"&&!completed)) && <label>{mode==="reset"?"New password":"Password"}<input name="password" type="password" required minLength={8} autoComplete={mode==="login"?"current-password":"new-password"} placeholder="At least 8 characters"/></label>}
      {mode==="reset"&&!completed && <label>Confirm new password<input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" placeholder="Enter the new password again"/></label>}

      {err&&<p className="form-error" role="alert">{err}</p>}
      {msg&&<p className="form-success" role="status">{msg}</p>}

      {!completed && <button className="button button-dark button-full" disabled={busy}>
        {busy?"Please wait…":{login:"Sign in",signup:"Create account",forgot:"Send password reset link",reset:"Save new password"}[mode]}
      </button>}

      <div className="auth-links">
        {mode==="login"&&<><Link href="/forgot-password">Forgot password?</Link><Link href="/signup">Create account</Link></>}
        {mode==="signup"&&<Link href="/login">Already have an account? Sign in</Link>}
        {mode==="forgot"&&<Link href="/login">Back to sign in</Link>}
        {mode==="reset"&&<Link href="/login">Go to sign in</Link>}
      </div>
    </form>
  );
}
