export function ButtonSpinner({ label = "Loading" }: { label?: string }) {
  return (
    <span aria-label={label} className="button-spinner" role="status" />
  );
}
