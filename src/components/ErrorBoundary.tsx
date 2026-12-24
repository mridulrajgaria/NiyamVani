"use client";

import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected display error occurred.",
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F6F6] p-6">
          <div className="max-w-md rounded-xl border border-[#FECACA] bg-white p-6 text-center shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-[#B91C1C]" />
            <h2 className="mt-3 font-serif text-[18px] font-semibold text-[#11181C]">
              Something went wrong
            </h2>
            <p className="mt-1.5 text-[13px] text-[#526063]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#0F3D3E] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-[#165253]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
