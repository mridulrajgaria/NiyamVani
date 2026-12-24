import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NiyamVaniApp } from "@/components/NiyamVaniApp";

export default function HomePage() {
  return (
    <ErrorBoundary>
      <NiyamVaniApp />
    </ErrorBoundary>
  );
}
