// Małe ikony interfejsu (SVG obrysowe) zamiast znaków ⋯ × + − w przyciskach:
// znak tekstowy siedzi krzywo (raz za wysoko, raz za nisko) i na każdym telefonie wygląda inaczej.
const P = {
  dots: (
    <g fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.9" />
      <circle cx="12" cy="12" r="1.9" />
      <circle cx="19" cy="12" r="1.9" />
    </g>
  ),
  x: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
};
export default function Glyph({ name, size = 16 }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {P[name]}
    </svg>
  );
}
