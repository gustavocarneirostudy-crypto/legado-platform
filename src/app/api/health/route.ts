import {NextResponse} from "next/server";
export async function GET(){return NextResponse.json({ok:true,service:"legado-platform",version:"0.1.0",mode:"demo",timestamp:new Date().toISOString()});}
