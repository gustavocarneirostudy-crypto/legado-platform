import {describe,expect,it} from "vitest";
import {canTransition,transitionClaim} from "@/lib/domain/state-machine";
describe("claim state machine",()=>{
it("avança da janela de contestação para compliance",()=>{expect(transitionClaim("CONTESTATION_WINDOW","WINDOW_ELAPSED")).toBe("COMPLIANCE_REVIEW");});
it("suspende quando contestação é aberta",()=>{expect(transitionClaim("CONTESTATION_WINDOW","CHALLENGE_OPENED")).toBe("SUSPENDED");});
it("não permite executar antes de aprovação e escolha",()=>{expect(canTransition("CONTESTATION_WINDOW","EXECUTION_SUCCEEDED")).toBe(false);expect(()=>transitionClaim("CONTESTATION_WINDOW","EXECUTION_SUCCEEDED")).toThrow();});
it("permite apenas uma transição de execução bem-sucedida",()=>{expect(transitionClaim("EXECUTION_PENDING","EXECUTION_SUCCEEDED")).toBe("EXECUTED");expect(canTransition("EXECUTED","EXECUTION_SUCCEEDED")).toBe(false);});
});
