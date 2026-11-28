import {describe,expect,it} from "vitest";
import {canTransition,transitionClaim} from "@/lib/domain/state-machine";
describe("claim state machine",()=>{
it("avança da janela de contestação para compliance",()=>{expect(transitionClaim("CONTESTATION_WINDOW","WINDOW_ELAPSED")).toBe("COMPLIANCE_REVIEW");});
it("permite que o beneficiário solicite contato sem avançar para verificação documental",()=>{expect(transitionClaim("REPORTED","CONTACT_SENT")).toBe("CONTACT_PENDING");}); 
it("não permite repetir a transição de contato nem regredir estados posteriores",()=>{expect(canTransition("CONTACT_PENDING","CONTACT_SENT")).toBe(false);expect(canTransition("DOCUMENTS_PENDING","CONTACT_SENT")).toBe(false);expect(()=>transitionClaim("SUSPENDED","CONTACT_SENT")).toThrow();});
it("suspende quando contestação é aberta",()=>{expect(transitionClaim("CONTESTATION_WINDOW","CHALLENGE_OPENED")).toBe("SUSPENDED");});
it("encaminha reivindicação suspensa para revisão humana",()=>{expect(transitionClaim("SUSPENDED","HUMAN_REVIEW_STARTED")).toBe("HUMAN_REVIEW");});
it("conclui a revisão humana somente encaminhando para conformidade",()=>{expect(transitionClaim("HUMAN_REVIEW","HUMAN_REVIEW_COMPLETED")).toBe("COMPLIANCE_REVIEW");});
it("não permite executar antes de aprovação e escolha",()=>{expect(canTransition("CONTESTATION_WINDOW","EXECUTION_SUCCEEDED")).toBe(false);expect(()=>transitionClaim("CONTESTATION_WINDOW","EXECUTION_SUCCEEDED")).toThrow();});
it("permite apenas uma transição de execução bem-sucedida",()=>{expect(transitionClaim("EXECUTION_PENDING","EXECUTION_SUCCEEDED")).toBe("EXECUTED");expect(canTransition("EXECUTED","EXECUTION_SUCCEEDED")).toBe(false);});
});
