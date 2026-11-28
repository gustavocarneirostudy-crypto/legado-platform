import Link from "next/link";
import { SignUpForm } from "../forms";

export default function SignUpPage() {
  return (
    <>
      <div className="auth-heading">
        <span className="eyebrow">NOVO CADASTRO</span>
        <h1>Crie sua conta</h1>
        <p>Comece seu registro digital. Você precisará confirmar seu endereço de e-mail.</p>
      </div>
      <SignUpForm />
      <p className="auth-footer">Já possui uma conta? <Link href="/auth/sign-in">Entrar</Link></p>
      <p className="auth-note">Não envie documentos ou dados patrimoniais reais nesta versão de demonstração.</p>
    </>
  );
}
