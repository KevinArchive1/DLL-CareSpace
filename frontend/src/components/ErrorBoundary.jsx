import { Component } from "react";
import ui from "../styles/ui.module.css";

/**
 * Catches a render error in any page. The rest of the site stays usable and
 * the visitor sees a short message with a way out.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    // Keep the details in the browser console for whoever fixes the page.
    console.error("Page render failed:", error, info);
  }

  handleReload = () => {
    this.setState({ failed: false });
    window.location.assign("/");
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={`${ui.container} ${ui.loading}`}>
        <div className={ui.card} role="alert">
          <h1>Something went wrong on this page.</h1>
          <p className={ui.muted}>
            The page hit an unexpected error. Your account and messages are safe.
          </p>
          <div>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary}`}
              onClick={this.handleReload}
            >
              Back to the home page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
