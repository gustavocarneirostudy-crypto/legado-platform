"use client";

import { useActionState } from "react";
import { signInAction, signUpAction, verifyEmailAction } from "./actions";

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, null);
  return (
    <form action={formAction} className="auth-form">
      <label className="auth-field">E-mail
        <input name="email" type="email" autoComplete="email" required maxLength={256} placeholder="voce@exemplo.com" />
      </label>
      <label className="auth-field">Senha
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="auth-button" type="submit" disabled={pending}>{pending ? "Entrando..." : "Entrar com segurança"}</button>
    </form>
  );
}

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUpAction, null);
  return (
    <form action={formAction} className="auth-form">
      <label className="auth-field">Nome completo
        <input name="name" type="text" autoComplete="name" required minLength={2} maxLength={120} placeholder="Seu nome" />
      </label>
      <label className="auth-field">E-mail
        <input name="email" type="email" autoComplete="email" required maxLength={256} placeholder="voce@exemplo.com" />
      </label>
      <label className="auth-field">Crie uma senha
        <input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} placeholder="Mínimo de 12 caracteres" />
      </label>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="auth-button" type="submit" disabled={pending}>{pending ? "Criando conta..." : "Criar conta"}</button>
      <p className="auth-note">Enviaremos um código de seis dígitos para confirmar o endereço de e-mail.</p>
    </form>
  );
}

export function VerifyEmailForm() {
  const [state, formAction, pending] = useActionState(verifyEmailAction, null);
  return (
    <form action={formAction} className="auth-form">
      <label className="auth-field">E-mail cadastrado
        <input name="email" type="email" autoComplete="email" required maxLength={256} placeholder="voce@exemplo.com" />
      </label>
      <label className="auth-field">Código de verificação
        <input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} pattern="[0-9]{6}" placeholder="000000" />
      </label>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="auth-button" type="submit" disabled={pending}>{pending ? "Verificando..." : "Confirmar e-mail"}</button>
    </form>
  );
}
