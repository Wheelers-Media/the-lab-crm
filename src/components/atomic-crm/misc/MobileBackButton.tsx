import { useResourceContext, useCreatePath } from "ra-core";
import { useNavigate } from "react-router";
import { ChevronLeft } from "lucide-react";

/**
 * The iOS back button: a chevron and the name of the page it returns to,
 * in the tint colour. Goes back in history like UIKit, so the list returns
 * to where you were; opened from a link with no history, it goes to `to`.
 */
export const MobileBackButton = (props: {
  resource?: string;
  to?: string;
  /** The previous page's name ("Customers"). Leave out for a bare chevron. */
  label?: string;
}) => {
  const resource = useResourceContext(props);
  const navigate = useNavigate();
  const createPath = useCreatePath();
  const { to, label } = props;
  const finalTo =
    to ??
    createPath({
      resource,
      type: "list",
    });

  return (
    <button
      type="button"
      className="ios-bar-button ios-back"
      onClick={(e) => {
        e.preventDefault();
        const idx = (window.history.state as { idx?: number } | null)?.idx;
        if (idx && idx > 0) navigate(-1);
        else navigate(finalTo);
      }}
    >
      <ChevronLeft className="size-7 -mr-0.5" strokeWidth={2.25} />
      {label ? (
        <span className="ios-back-label">{label}</span>
      ) : (
        <span className="sr-only">Back</span>
      )}
      {label ? <span className="sr-only">, back</span> : null}
    </button>
  );
};
