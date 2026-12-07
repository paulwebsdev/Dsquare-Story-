import {AdvertiserPortal} from "@/components/advertiser-portal";
import type {Metadata} from "next";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Advertise with DSquare Stories",description:"Reach readers and storytellers with advertising opportunities on DSquare Stories.",alternates:{canonical:"/advertise"}};
export default function AdvertisePage(){return <AdvertiserPortal/>;}
