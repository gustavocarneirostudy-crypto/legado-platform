import {NextResponse} from "next/server";
import {z} from "zod";
import {evaluateCompliance} from "@/lib/domain/rules";
const schema=z.object({
structureJurisdiction:z.enum(["AURORA","BOREAL"]),beneficiaryJurisdiction:z.enum(["AURORA","BOREAL"]),beneficiaryAge:z.number().int().min(0).max(130),
documents:z.object({deathCertificate:z.boolean(),identity:z.boolean(),relationship:z.boolean(),guardianOrCustodian:z.boolean()}),
confirmations:z.array(z.object({witnessId:z.string().min(1),confirmed:z.boolean()})),contested:z.boolean(),analystApproved:z.boolean(),approvedCustodian:z.boolean()
});
export async function POST(request:Request){const body=await request.json().catch(()=>null);const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Dados inválidos",details:parsed.error.flatten()},{status:400});return NextResponse.json({disclaimer:"Parecer didático baseado exclusivamente nas regras fictícias do LEGADO.",opinion:evaluateCompliance(parsed.data)});}
