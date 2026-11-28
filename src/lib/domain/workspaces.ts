export type WorkspaceAccess = {
  hasHolder: boolean;
  hasBeneficiaryClaims: boolean;
  hasWitnessAssignments: boolean;
};

export type WorkspaceOption = {
  key: "holder" | "beneficiary" | "witness";
  href: string;
  eyebrow: string;
  title: string;
  description: string;
};

export function getWorkspaceOptions(access: WorkspaceAccess): WorkspaceOption[] {
  const options: WorkspaceOption[] = [
    {
      key: "holder",
      href: access.hasHolder ? "/" : "/setup",
      eyebrow: access.hasHolder ? "ESTRUTURA CADASTRADA" : "NOVO CADASTRO",
      title: access.hasHolder ? "Painel do titular" : "Cadastrar estrutura como titular",
      description: access.hasHolder
        ? "Gerencie sua estrutura, beneficiários, testemunhas e processos."
        : "Crie uma estrutura própria sem perder seus outros vínculos no LEGADO.",
    },
  ];

  if (access.hasBeneficiaryClaims) {
    options.push({
      key: "beneficiary",
      href: "/beneficiary",
      eyebrow: "VÍNCULO LOCALIZADO",
      title: "Portal do beneficiário",
      description: "Consulte somente as reivindicações vinculadas ao seu e-mail confirmado.",
    });
  }

  if (access.hasWitnessAssignments) {
    options.push({
      key: "witness",
      href: "/witness",
      eyebrow: "CONVITE ATIVO",
      title: "Portal da testemunha",
      description: "Consulte estruturas que cadastraram seu e-mail como contato de confiança.",
    });
  }

  return options;
}

export function shouldShowAccessSelector(access: WorkspaceAccess): boolean {
  return access.hasBeneficiaryClaims || access.hasWitnessAssignments;
}
