import {Suspense} from "react";
import {WriterCompetitions} from "@/components/writer-competitions";
export const dynamic="force-dynamic";
export const metadata={title:"My competitions"};
export default function MyCompetitionsPage(){return <Suspense fallback={<div className="container">Loading your competitions…</div>}><WriterCompetitions/></Suspense>;}
