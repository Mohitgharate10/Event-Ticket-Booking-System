interface AlertBannerProps {
  variant: 'success' | 'error';
  message: string;
}

export default function AlertBanner({ variant, message }: AlertBannerProps) {
  const styles =
    variant === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-rose-200 bg-rose-50 text-rose-700';

  return (
    <div
      role={variant === 'success' ? 'status' : 'alert'}
      className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles}`}
    >
      {message}
    </div>
  );
}
