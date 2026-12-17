import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** Keeps a failure of one part of the page from taking all of it away. */
export class ErrorBoundary extends Component<
  { readonly children: ReactNode },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <FailureNotice /> : this.props.children;
  }
}

function FailureNotice() {
  const [translate] = useTranslation();
  return (
    <p
      role="alert"
      className="mx-auto scrim w-fit max-w-2xl rounded-xl px-4 py-3 text-sm"
    >
      {translate("notices.failed")}
    </p>
  );
}
