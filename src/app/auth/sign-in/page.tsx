import Link from "next/link";
import { SignInForm } from "../forms";

export default function SignInPage() {
  return (
    <>
      <div className="auth-heading">
        <span className="eyebrow">ACESSO SEGURO</span>
        <h1>Entre na sua conta</h1>
        <p>Acesse seu espaço de registros sucessórios e acompanhe suas informações.</p>
      </div>
      <SignInForm />
      <p className="auth-footer">Ainda não tem conta? <Link href="/auth/sign-up">Criar cadastro</Link></p>
      <p className="auth-footer">Recebeu uma comunicação sucessória? <Link href="/beneficiary">Acessar o portal do beneficiário</Link></p>
      <p className="auth-footer">Foi cadastrado como testemunha? <Link href="/witness">Acessar o portal da testemunha</Link></p>
      <p className="auth-note">Ambiente inicial do LEGADO. Dados de demonstração são fictícios.</p>
    </>
  );
}
