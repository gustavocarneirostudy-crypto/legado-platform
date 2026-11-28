import Link from "next/link";
import { VerifyEmailForm } from "../forms";

export default function VerifyEmailPage() {
  return (
    <>
      <div className="auth-heading">
        <span className="eyebrow">CONFIRMAÇÃO DE IDENTIDADE</span>
        <h1>Verifique seu e-mail</h1>
        <p>Digite o código de seis dígitos enviado ao endereço informado no cadastro.</p>
      </div>
      <VerifyEmailForm />
      <p className="auth-footer"><Link href="/auth/sign-in">Voltar para entrar</Link></p>
      <p className="auth-note">Se o código não chegar, confira a caixa de spam. O envio compartilhado do Neon é destinado a testes.</p>
    </>
  );
}
