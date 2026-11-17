import { AppLoader } from "@/components/app-loader";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function EventLoading() {
  return (
    <>
      <SiteHeader />
      <main className="page-loading-main">
        <AppLoader
          className="app-loader--section"
          label="Loading event details"
        />
      </main>
      <SiteFooter />
    </>
  );
}
