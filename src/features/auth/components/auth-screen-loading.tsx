import { HaduWordmark } from "@/components/hadu-wordmark";

export function AuthScreenLoading() {
  return (
    <main aria-busy="true" className="auth-shell">
      <section className="auth-main">
        <div aria-hidden="true" className="auth-back-button">
          <svg fill="none" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </div>
        <div
          aria-label="Loading sign-in form"
          className="auth-content auth-loading"
          role="status"
        >
          <span className="auth-loading-bar auth-loading-tabs" />
          <span className="auth-loading-bar auth-loading-title" />
          <span className="auth-loading-bar auth-loading-copy" />
          <span className="auth-loading-bar auth-loading-input" />
          <span className="auth-loading-bar auth-loading-input" />
          <span className="auth-loading-bar auth-loading-submit" />
        </div>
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
