import { AppLoader } from "@/components/app-loader";

export default function Loading() {
  return (
    <main>
      <AppLoader
        className="app-loader--screen"
        label="Loading page"
        size="medium"
      />
    </main>
  );
}
