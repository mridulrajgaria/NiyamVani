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
        <div className="flex min-h-screen items-center justify-center bg-[#F6F3EB] p-6">
          <div className="max-w-md rounded-[14px] border border-[#E8E4D9] bg-[#FFFEFA] p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#B54D44]" />
            <h2 className="mt-3 font-serif text-[20px] font-medium text-[#29352E]">
              Something went wrong
            </h2>
            <p className="mt-1.5 text-[13px] text-[#68746B]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-[#214B3B] px-4 py-2 text-[12.5px] font-medium text-[#FFFEFA] hover:bg-[#193D31]"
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
