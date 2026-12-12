import { Component, type ReactNode } from 'react';
import { buttonStyles } from './buttonStyles';
import { MessagePage } from './MessagePage';

/** Shows an explanation instead of a blank page when something below can't be drawn. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <MessagePage
        title="Something went wrong"
        message="This page couldn’t be shown. Reloading usually helps."
      >
        <button
          type="button"
          className={buttonStyles.primary}
          onClick={() => window.location.reload()}
        >
          Reload the page
        </button>
      </MessagePage>
    );
  }
}
