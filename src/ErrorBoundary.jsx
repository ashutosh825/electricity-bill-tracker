import React from 'react';

export default class ChunkErrorBoundary extends React.Component {
 constructor(props) {
  super(props);
  this.state = { hasError: false };
 }

 static getDerivedStateFromError() {
  return { hasError: true };
 }

 render() {
  if (this.state.hasError) {
   return (
    <section className="panel chunk-error-panel" role="alert">
     <h2>Could not load this section</h2>
     <p className="muted">A network interruption or updated release prevented this view from loading. Your saved data is safe.</p>
     <div className="chunk-error-actions">
      <button type="button" onClick={() => this.setState({ hasError: false })}>Retry</button>
      <button type="button" className="outline" onClick={() => window.location.reload()}>Reload page</button>
     </div>
    </section>
   );
  }
  return this.props.children;
 }
}
