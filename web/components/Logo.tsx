import { Fish } from './Fish';

/** The name with a tuna for its accent: Tónos. */
export function Logo() {
  return (
    <span className="logo">
      T
      <span className="logo-o">
        o<Fish />
      </span>
      nos
    </span>
  );
}
