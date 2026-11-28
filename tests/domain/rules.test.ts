import {describe,expect,it} from "vitest";
import {evaluateCompliance} from "@/lib/domain/rules";
import type {ComplianceInput} from "@/lib/domain/types";
const base:ComplianceInput={structureJurisdiction:"AURORA",beneficiaryJurisdiction:"AURORA",beneficiaryAge:35,documents:{deathCertificate:true,identity:true,relationship:true,guardianOrCustodian:false},confirmations:[{witnessId:"w1",confirmed:true},{witnessId:"w2",confirmed:true}],contested:false,analystApproved:false,approvedCustodian:false};
describe("evaluateCompliance",()=>{
it("aprova adulto em Aurora com documentos e duas testemunhas distintas",()=>{expect(evaluateCompliance(base).status).toBe("APPROVED");});
it("não conta duas confirmações da mesma pessoa como independentes",()=>{const r=evaluateCompliance({...base,confirmations:[{witnessId:"w1",confirmed:true},{witnessId:"w1",confirmed:true}]});expect(r.status).toBe("NEEDS_DOCUMENTS");expect(r.distinctConfirmations).toBe(1);});
it("suspende quando existe contestação",()=>{expect(evaluateCompliance({...base,contested:true}).status).toBe("SUSPENDED");});
it("exige custódia para beneficiário menor",()=>{expect(evaluateCompliance({...base,beneficiaryAge:16}).status).toBe("NEEDS_DOCUMENTS");});
it("exige revisão humana em Boreal",()=>{const r=evaluateCompliance({...base,structureJurisdiction:"BOREAL",beneficiaryJurisdiction:"BOREAL"});expect(r.status).toBe("PENDING_HUMAN_REVIEW");});
it("exige custodiante aprovado para não residente de estrutura Boreal",()=>{const r=evaluateCompliance({...base,structureJurisdiction:"BOREAL",beneficiaryJurisdiction:"AURORA",analystApproved:true});expect(r.status).toBe("NEEDS_DOCUMENTS");});
});
