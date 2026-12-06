import { ChevronRight, Search } from "lucide-react";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

/**
 * iOS building blocks for the phone app, styled in src/index.css
 * ("iOS layer"): inset grouped sections, rows, icon tiles, the filled search
 * field and capsule filters. Use them instead of ad-hoc cards so every page
 * reads like one iPhone app.
 */

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** A titled block of rows: small caps header, the rounded group, a footnote. */
export const IosSection = ({
  title,
  action,
  footer,
  children,
  icons,
  avatars,
  className,
  "aria-label": ariaLabel,
}: {
  title?: ReactNode;
  /** A tinted link or button on the header's trailing side ("See all"). */
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Rows start with an icon tile: separators line up with the text. */
  icons?: boolean;
  /** Rows start with an avatar: separators line up with the text. */
  avatars?: boolean;
  className?: string;
  "aria-label"?: string;
}) => (
  <section className={cn("ios-section", className)} aria-label={ariaLabel}>
    {title || action ? (
      <h2 className="ios-section-header">
        <span>{title}</span>
        {action}
      </h2>
    ) : null}
    <IosGroup icons={icons} avatars={avatars}>
      {children}
    </IosGroup>
    {footer ? <p className="ios-section-footer">{footer}</p> : null}
  </section>
);

export const IosGroup = ({
  children,
  icons,
  avatars,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  icons?: boolean;
  avatars?: boolean;
  className?: string;
  as?: "div" | "ul";
}) => (
  <Tag
    className={cn("ios-group", className)}
    data-icons={icons ? "true" : undefined}
    data-avatars={avatars ? "true" : undefined}
  >
    {children}
  </Tag>
);

/** The square tile in front of a row, Settings-style. */
export const IosIconTile = ({
  Icon,
  tint,
}: {
  Icon: Icon;
  /** Blue when it marks the page you are on; grey otherwise. */
  tint?: boolean;
}) => (
  <span className="ios-icon-tile" data-tint={tint ? "true" : undefined}>
    <Icon aria-hidden="true" />
  </span>
);

interface IosRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right-aligned grey value ("$1,240", "3 jobs"). */
  value?: ReactNode;
  leading?: ReactNode;
  Icon?: Icon;
  iconTint?: boolean;
  /** Anything after the value: a switch, a badge. */
  trailing?: ReactNode;
  /** Router link. Rows with `to` or `href` get a chevron. */
  to?: string;
  /** Plain link (tel:, mailto:, sms:, maps). Gets no chevron. */
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  /** Blue text, for an action row ("Add a vehicle"). */
  tint?: boolean;
  current?: boolean;
  className?: string;
}

/** One row of a grouped list: a link, a button or plain text. */
export const IosRow = ({
  title,
  subtitle,
  value,
  leading,
  Icon,
  iconTint,
  trailing,
  to,
  href,
  onClick,
  chevron,
  destructive,
  tint,
  current,
  className,
}: IosRowProps) => {
  const showChevron = chevron ?? (to != null || (onClick != null && !tint));
  const inner = (
    <>
      {Icon ? <IosIconTile Icon={Icon} tint={iconTint} /> : leading}
      <span className="ios-row-body">
        <span className="ios-row-title">{title}</span>
        {subtitle ? <span className="ios-row-subtitle">{subtitle}</span> : null}
      </span>
      {value != null ? <span className="ios-row-value">{value}</span> : null}
      {trailing}
      {showChevron ? (
        <ChevronRight
          className="ios-row-chevron size-5"
          strokeWidth={2.25}
          aria-hidden="true"
        />
      ) : null}
    </>
  );
  const shared = {
    className: cn("ios-row", className),
    "data-destructive": destructive ? "true" : undefined,
    "data-tint": tint ? "true" : undefined,
    "aria-current": current ? ("page" as const) : undefined,
  };
  if (to != null) {
    return (
      <Link to={to} {...shared}>
        {inner}
      </Link>
    );
  }
  if (href != null) {
    return (
      <a href={href} {...shared}>
        {inner}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} {...shared}>
        {inner}
      </button>
    );
  }
  return <div {...shared}>{inner}</div>;
};

/** The filled iOS search field. Controlled or uncontrolled, like an input. */
export const IosSearchField = ({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className={cn("ios-search", className)}>
    <Search aria-hidden="true" strokeWidth={2.25} />
    <input
      type="search"
      enterKeyHint="search"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      aria-label={props["aria-label"] ?? props.placeholder}
      {...props}
    />
  </label>
);

/** A capsule filter. Pressed is LAB Blue with white text. */
export const IosChip = ({
  pressed,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) => (
  <button
    type="button"
    aria-pressed={pressed}
    className={cn("ios-chip", className)}
    {...props}
  >
    {children}
  </button>
);
