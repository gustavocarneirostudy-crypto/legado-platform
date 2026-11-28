export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        {children}
      </section>
    </main>
  );
}
