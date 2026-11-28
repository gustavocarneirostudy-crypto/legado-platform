import {describe,expect,it} from "vitest";
import {calculateRescue} from "@/lib/domain/money";
describe("calculateRescue",()=>{
it("calcula resgate com penalidade de 5%",()=>{expect(calculateRescue(120000,.05)).toEqual({grossAmount:120000,penaltyRate:.05,penaltyAmount:6000,netAmount:114000});});
it("não permite valor negativo",()=>{expect(()=>calculateRescue(-10,.05)).toThrow();});
it("não permite taxa acima de 100%",()=>{expect(()=>calculateRescue(100,1.2)).toThrow();});
});
