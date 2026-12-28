/** A small tuna, swimming right. In Greek, tonos is the accent on a word, and also a tuna. */
export function Fish({ className = 'fish' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 28" aria-hidden="true" focusable="false">
      <g className="tail">
        <path d="M14 14 1.500 2.500c2.800 7.500 2.800 15.500 0 23z" fill="var(--back)" />
      </g>
      <path d="M9 14C19 2.500 44 .5 62.500 14 44 27.500 19 25.500 9 14z" fill="var(--back)" />
      <path d="M12 15.500c12 1.500 34 2 49-.6C44 27.500 20 25.500 12 15.500z" fill="var(--belly)" />
      <path d="M31 4.200 36.500.300l2 4.200zM31 23.800l5.500 3.900 2-4.200z" fill="var(--fin)" />
      <circle cx="51.500" cy="11.300" r="2.500" fill="#fff" />
      <circle cx="52.100" cy="11.300" r="1.300" fill="#0c1e49" />
    </svg>
  );
}
