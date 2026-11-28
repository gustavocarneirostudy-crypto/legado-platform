import { createHash } from "node:crypto";
export type AuditEntry={id:string;actor:string;action:string;occurredAt:string;previousHash:string|null;hash:string};
export function hashAuditEntry(entry:Omit<AuditEntry,"hash">):AuditEntry{
const canonical=[entry.id,entry.actor,entry.action,entry.occurredAt,entry.previousHash??"GENESIS"].join("|");
return{...entry,hash:createHash("sha256").update(canonical).digest("hex")};
}
