import type { ComplianceInput, ComplianceResult } from "./types";
const RULE_VERSION={AURORA:"AURORA-2026.1",BOREAL:"BOREAL-2026.1"} as const;
/** Motor didático determinístico: aplica somente regras fictícias versionadas. */
export function evaluateCompliance(input:ComplianceInput):ComplianceResult{
const reasons:string[]=[];
const distinctConfirmations=new Set(input.confirmations.filter(x=>x.confirmed).map(x=>x.witnessId)).size;
const requiresHumanReview=input.structureJurisdiction==="BOREAL"||input.beneficiaryJurisdiction==="BOREAL"||input.beneficiaryAge<18||input.contested;
const result=(status:ComplianceResult["status"]):ComplianceResult=>({status,ruleVersions:[RULE_VERSION[input.structureJurisdiction],RULE_VERSION[input.beneficiaryJurisdiction]],distinctConfirmations,reasons,permittedDestinations:status==="APPROVED"?["PORTABILITY","RESCUE"]:[],requiresHumanReview});
if(!input.documents.deathCertificate||!input.documents.identity||!input.documents.relationship){reasons.push("Documentação obrigatória incompleta: óbito, identidade e vínculo.");return result("NEEDS_DOCUMENTS");}
if(input.beneficiaryAge<18&&!input.documents.guardianOrCustodian){reasons.push("Beneficiário menor: falta comprovação do representante ou da custódia protegida.");return result("NEEDS_DOCUMENTS");}
if(distinctConfirmations<2){reasons.push(`São necessárias duas confirmações independentes; recebidas: ${distinctConfirmations}.`);return result("NEEDS_DOCUMENTS");}
if(input.contested){reasons.push("Existe contestação em aberto. A execução permanece suspensa até decisão humana.");return result("SUSPENDED");}
if(input.structureJurisdiction==="BOREAL"&&input.beneficiaryJurisdiction!=="BOREAL"&&!input.approvedCustodian){reasons.push("Boreal não permite transferência direta a não residentes; indique custodiante aprovado.");return result("NEEDS_DOCUMENTS");}
if(requiresHumanReview&&!input.analystApproved){reasons.push("Revisão humana obrigatória ainda não concluída.");return result("PENDING_HUMAN_REVIEW");}
if(input.beneficiaryAge<18)reasons.push("A parcela deve seguir para custódia protegida; não há recebimento direto pelo menor.");
else if(input.structureJurisdiction==="BOREAL"&&input.beneficiaryJurisdiction!=="BOREAL")reasons.push("Portabilidade somente por custodiante aprovado.");
else reasons.push("Documentação e requisitos fictícios atendidos.");
return result("APPROVED");
}
