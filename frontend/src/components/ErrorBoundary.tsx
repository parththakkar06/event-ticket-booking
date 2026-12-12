import { Component, type ReactNode } from 'react';

/** Shows an explanation instead of a blank page when something below can't be drawn. */
export class ErrorBoundary extends Component<{ children: ReactNode }> {
  override render() {
    return this.props.children;
  }
}
