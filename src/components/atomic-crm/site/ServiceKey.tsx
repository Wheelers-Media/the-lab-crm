import { FAMILIES, type ServiceFamily } from "./serviceColors";

/** The colour key, so a colour is never the only way to read a row. */
export const ServiceKey = ({ className }: { className?: string }) => (
  <ul
    className={["lab-svc-key", className].filter(Boolean).join(" ")}
    aria-label="Colour key"
  >
    {FAMILIES.map((f) => (
      <li key={f.id} data-svc={f.id}>
        {f.label}
      </li>
    ))}
  </ul>
);

/** A coloured dot with the kind of work beside it. */
export const ServiceTag = ({ family }: { family: ServiceFamily | null }) => {
  const label = FAMILIES.find((f) => f.id === family)?.label;
  return label ? (
    <span className="lab-svc-tag" data-svc={family}>
      {label}
    </span>
  ) : null;
};
