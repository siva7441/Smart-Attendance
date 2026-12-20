import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Smart Attendance failed to render.", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" style={{ maxWidth: 480, margin: "15vh auto", padding: 24, textAlign: "center" }}>
          <h1>Smart Attendance could not open</h1>
          <p>Please refresh the page. If the problem continues, check the browser console.</p>
          <button type="button" onClick={() => window.location.reload()}>Refresh</button>
        </main>
      );
    }

    return this.props.children;
  }
}
