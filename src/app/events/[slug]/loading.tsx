import { AppLoader } from "@/components/app-loader";

export default function EventLoading() {
  return (
    <main className="event-detail">
      <AppLoader
        className="app-loader--section"
        label="Loading event details"
      />
    </main>
  );
}
