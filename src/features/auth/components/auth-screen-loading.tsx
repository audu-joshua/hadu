import { AppLoader } from "@/components/app-loader";
import { HaduWordmark } from "@/components/hadu-wordmark";

export function AuthScreenLoading() {
  return (
    <main aria-busy="true" className="auth-shell">
      <section className="auth-main">
        <AppLoader
          className="app-loader--auth"
          label="Loading account form"
          size="large"
        />
      </section>
      <aside aria-hidden="true" className="auth-art">
        <div className="auth-art-wordmark">
          <HaduWordmark />
        </div>
        <p className="auth-art-caption">Discover. Connect. Create.</p>
      </aside>
    </main>
  );
}
