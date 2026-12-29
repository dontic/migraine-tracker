import { Component, Suspense, lazy } from "react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { BrainModelProps } from "./BrainModel";

// three.js is large, so it is only downloaded when a model is shown.
const BrainModel = lazy(() => import("./BrainModel"));

class ModelErrorBoundary extends Component<
  { children: ReactNode; fallback: string },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-muted-foreground">
        {this.props.fallback}
      </p>
    );
  }
}

interface BrainModelViewProps extends BrainModelProps {
  className?: string;
  /** Shown without WebGL or when the model fails to load. */
  errorMessage: string;
}

export function BrainModelView({
  className,
  errorMessage,
  ...modelProps
}: BrainModelViewProps) {
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-lg bg-muted",
        className
      )}
    >
      <p className="absolute inset-0 flex items-center justify-center text-muted-foreground">
        Loading model…
      </p>
      <div className="absolute inset-0 bg-muted empty:hidden">
        <ModelErrorBoundary fallback={errorMessage}>
          <Suspense fallback={null}>
            <BrainModel {...modelProps} />
          </Suspense>
        </ModelErrorBoundary>
      </div>
    </div>
  );
}
