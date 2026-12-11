'use client';

import {useEffect,useState} from "react";

const brandImage="https://raw.githubusercontent.com/paulwebsdev/Dsquare-Story-/main/1797017964447.jpg";

export function SiteSplashScreen(){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{
  const started=window.performance.now();
  let frame=0;
  const hide=()=>{
   const remaining=Math.max(0,550-(window.performance.now()-started));
   window.setTimeout(()=>setVisible(false),remaining);
  };
  frame=window.requestAnimationFrame(hide);
  return()=>window.cancelAnimationFrame(frame);
 },[]);
 if(!visible)return null;
 return <div className="site-splash" role="status" aria-label="Opening DSquare Stories">
  <img src={brandImage} alt="DSquare Stories" width="88" height="88" fetchPriority="high"/>
  <strong>DSquare<span>Stories</span></strong>
  <small>READ · IMAGINE · BELONG</small>
  <span className="site-splash-loader" aria-hidden="true"/>
 </div>;
}
