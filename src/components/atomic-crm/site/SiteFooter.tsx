import { useEffect, useState } from "react";
import { Link } from "react-router";

import { photoUrl } from "./services";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "./siteIcons";
import {
  ABOUT_LINKS,
  BOUTIQUE_LINKS,
  CONTACT_LINKS,
  PARTS_LINKS,
  type SiteLink,
} from "./siteNav";

const WIDE = "(min-width: 768px)";
const OUT = { target: "_blank", rel: "noopener noreferrer" };

const PAYMENTS = [
  ["amex.svg", "American Express"],
  ["apple_pay.svg", "Apple Pay"],
  ["diners-icon-md.png", "Diners Club"],
  ["discover.png", "Discover"],
  ["google_pay.svg", "Google Pay"],
  ["mastercard.svg", "Mastercard"],
  ["shop_pay.webp", "Shop Pay"],
  ["visa.svg", "Visa"],
];

/** Link groups fold to one row each on a phone, as on the website. */
const useOpenFromTablet = (): boolean => {
  const [open, setOpen] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const update = () => setOpen(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return open;
};

const Column = ({
  title,
  links,
  open,
}: {
  title: string;
  links: SiteLink[];
  open: boolean;
}) => (
  // Keyed so crossing the breakpoint resets what was folded by hand
  <details className="site-fcol" open={open} key={String(open)}>
    <summary>
      <h2 className="site-footer-h">{title}</h2>
    </summary>
    <ul>
      {links.map(({ to, label, soon }) => (
        <li key={to}>
          <Link to={to}>
            {label} {soon ? <span className="site-soon">Soon</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  </details>
);

/** The website's footer, with the CRM's pages behind the same groups. */
export const SiteFooter = () => {
  const open = useOpenFromTablet();
  return (
    <div className="site-scope">
      <footer className="site-footer">
        <div className="site-wrap site-footer-grid">
          <div className="site-footer-brand">
            <Link className="site-footer-logo" to="/" aria-label="THE LAB home">
              <img
                src={photoUrl("LAB-LOGO-sm.png")}
                alt="THE LAB"
                width="72"
                height="36"
                loading="lazy"
              />
            </Link>
            <address>
              10219 95 Ave
              <br />
              Fort St. John, BC V1J 5J5
              <br />
              The black and orange tin building
            </address>
            <p>
              <a href="tel:+12502619502">(250) 261-9502</a>
            </p>
            <p>Mon&ndash;Fri 8 a.m.&ndash;5 p.m.</p>
            <div className="site-social">
              <a
                href="https://www.facebook.com/TheLABfsj"
                aria-label="THE LAB on Facebook"
                {...OUT}
              >
                <FacebookIcon />
              </a>
              <a
                href="https://www.instagram.com/thelabfsj/"
                aria-label="THE LAB on Instagram"
                {...OUT}
              >
                <InstagramIcon />
              </a>
              <a
                href="https://www.tiktok.com/@wheeler7eric"
                aria-label="THE LAB on TikTok"
                {...OUT}
              >
                <TikTokIcon />
              </a>
            </div>
          </div>
          <Column title="The Boutique" links={BOUTIQUE_LINKS} open={open} />
          <Column
            title="The Performance Shop"
            links={PARTS_LINKS}
            open={open}
          />
          <Column
            title="Information"
            links={[...CONTACT_LINKS, ...ABOUT_LINKS]}
            open={open}
          />
        </div>
        <div className="site-wrap site-pay">
          <p>Secure checkout</p>
          {PAYMENTS.map(([file, name]) => (
            <img
              key={file}
              src={photoUrl(`payment-icons/${file}`)}
              alt={name}
              width="38"
              height="24"
              loading="lazy"
            />
          ))}
        </div>
        <div className="site-wrap site-legal">
          <p>
            Certain products are for Off-Road and Sanctioned Racing Use Only.
            The purchaser assumes all legal liability for Clean Air Act
            compliance. Luxx Automotive Boutique Inc. does not advise on or
            authorize the illegal bypass of emissions testing.
          </p>
          <p>
            &copy; {new Date().getFullYear()} Luxx Automotive Boutique Inc. All
            rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
};
