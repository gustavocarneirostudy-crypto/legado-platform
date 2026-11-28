"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

type FormState = { error: string } | null;
type NeonEmailOtpApi = { emailOtp: { verifyEmail: (credentials: { email: string; otp: string }) => Promise<{ error?: unknown }> } };

const signInSchema = z.object({
  email: z.string().trim().email().max(256),
  password: z.string().min(1).max(128),
});

const signUpSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(256),
  password: z.string().min(12).max(128),
});

const verifySchema = z.object({
  email: z.string().trim().email().max(256),
  otp: z.string().trim().regex(/^\d{6}$/),
});

export async function signInAction(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Informe um e-mail válido e sua senha." };

  try {
    const { error } = await auth.signIn.email(parsed.data);
    if (error) return { error: "Não foi possível entrar. Confira os dados e confirme seu e-mail." };
  } catch {
    return { error: "Serviço de autenticação indisponível no momento. Tente novamente." };
  }

  redirect("/");
}

export async function signUpAction(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Informe nome, e-mail válido e senha com pelo menos 12 caracteres." };
  }

  try {
    const { error } = await auth.signUp.email(parsed.data);
    if (error) return { error: "Não foi possível criar a conta. Verifique os dados ou tente entrar." };
  } catch {
    return { error: "Serviço de autenticação indisponível no momento. Tente novamente." };
  }

  redirect("/auth/verify-email");
}

export async function verifyEmailAction(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = verifySchema.safeParse({
    email: formData.get("email"),
    otp: formData.get("otp"),
  });
  if (!parsed.success) return { error: "Informe o e-mail cadastrado e o código de seis dígitos." };

  try {
    const { error } = await (auth as unknown as NeonEmailOtpApi).emailOtp.verifyEmail(parsed.data);
    if (error) return { error: "Código inválido ou expirado. Confira a mensagem recebida e tente novamente." };
  } catch {
    return { error: "Não foi possível verificar o código agora. Tente novamente." };
  }

  redirect("/");
}

export async function signOutAction() {
  await auth.signOut();
  redirect("/auth/sign-in");
}
