export function AuvaultLogo({
  size = 'md',
  showText = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}) {
  const imgHeight = size === 'sm' ? 'h-8' : size === 'lg' ? 'h-10' : 'h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5">
      <img
        src="/auvault-logo.png"
        alt="Auvault logo"
        className={`${imgHeight} w-auto shrink-0 rounded-lg object-contain`}
      />
      {showText && (
        <span className={`${textSize} font-bold tracking-tight text-ink-primary`}>
          Au<span className="text-brand-primary">vault</span>
        </span>
      )}
    </div>
  );
}
