import {NextResponse} from "next/server";
import {demoFamilies,demoCases} from "@/lib/demo-data";
export async function GET(){return NextResponse.json({disclaimer:"Dados inteiramente fictícios para demonstração. Não representam pessoas ou ativos reais.",families:demoFamilies,cases:demoCases});}
