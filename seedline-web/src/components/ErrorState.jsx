export function ErrorState({ message, onRetry, bare }) {
  return (
    <div className={`${bare ? '' : 'card '}state`} role="alert">
      <h2>Something went wrong</h2>
      <p className="muted">{message}</p>
      {onRetry && <button type="button" className="btn btn-primary" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function EmptyState({ title, text, action, bare }) {
  return (
    <div className={`${bare ? '' : 'card '}state`}>
      <h2>{title}</h2>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}
