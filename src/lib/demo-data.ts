export type DemoRole = "holder" | "beneficiary" | "compliance";
export type DemoBeneficiary = { id:string; name:string; relationship:string; country:"AURORA"|"BOREAL"; age:number; share:number; status:"verified"|"pending"|"minor" };
export type DemoCase = { id:string; holder:string; beneficiary:string; jurisdiction:"AURORA"|"BOREAL"; amount:number; share:number; status:"review"|"challenge"|"documents"|"approved"; updated:string };
export const demoFamilies = [
{id:"family-helena",holder:"Helena Vale",jurisdiction:"AURORA" as const,positionValue:100000,version:2,beneficiaries:[{id:"lia",name:"Lia Vale",relationship:"Filha",country:"AURORA" as const,age:16,share:70,status:"minor" as const},{id:"beatriz",name:"Beatriz Vale",relationship:"Irmã",country:"AURORA" as const,age:34,share:30,status:"verified" as const}],note:"A versão 1 foi revogada. A versão 2 distribui 70% para Lia e 30% para Beatriz."},
{id:"family-omar",holder:"Omar Neri",jurisdiction:"BOREAL" as const,positionValue:200000,version:1,beneficiaries:[{id:"elisa",name:"Elisa Neri",relationship:"Esposa",country:"AURORA" as const,age:42,share:60,status:"pending" as const},{id:"bruno",name:"Bruno Neri",relationship:"Filho",country:"BOREAL" as const,age:25,share:40,status:"verified" as const}],note:"Elisa desconhecia o investimento. Bruno abriu uma contestação sobre a última indicação."}
];
export const demoCases:DemoCase[]=[
{id:"LEG-2026-001",holder:"Helena Vale",beneficiary:"Lia Vale",jurisdiction:"AURORA",amount:70000,share:70,status:"documents",updated:"Hoje, 09:42"},
{id:"LEG-2026-002",holder:"Helena Vale",beneficiary:"Beatriz Vale",jurisdiction:"AURORA",amount:30000,share:30,status:"approved",updated:"Hoje, 10:18"},
{id:"LEG-2026-003",holder:"Omar Neri",beneficiary:"Elisa Neri",jurisdiction:"BOREAL",amount:120000,share:60,status:"challenge",updated:"Hoje, 11:06"},
{id:"LEG-2026-004",holder:"Omar Neri",beneficiary:"Bruno Neri",jurisdiction:"BOREAL",amount:80000,share:40,status:"review",updated:"Hoje, 11:34"}
];
export const auditEvents=[
{id:"evt-01",actor:"Sistema",action:"Caso LEG-2026-003 aberto",detail:"Evento sucessório comunicado",time:"11:06:14",tone:"blue"},
{id:"evt-02",actor:"Bruno Neri",action:"Contestação registrada",detail:"Indicação de beneficiários questionada",time:"11:18:32",tone:"amber"},
{id:"evt-03",actor:"Analista 02",action:"Execução suspensa",detail:"Aguardando análise humana obrigatória",time:"11:19:01",tone:"red"},
{id:"evt-04",actor:"Sistema",action:"Regra BOREAL-2026.1 aplicada",detail:"Transferência direta internacional bloqueada",time:"11:19:03",tone:"purple"}
];
export const money=(value:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0}).format(value);
