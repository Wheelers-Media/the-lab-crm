// The Money Map: the shop's floor plan drawn by sales. A service that brings
// in twice the money gets twice the floor.
import { useMemo } from "react";
import { Link } from "react-router";
import { useIsMobile } from "@/hooks/use-mobile";

import { Counter } from "./Counter";
import { money } from "../operations/format";
import { photoUrl, type SiteService } from "./services";
import { treemap } from "./treemap";
import type { SiteData } from "./useSiteData";

const ASPECT = 2.5;
const ASPECT_ON_A_PHONE = 0.72;
/** Percent of the map's width or height a tile needs to fit its figure. */
const MIN_WIDTH = 9;
const MIN_HEIGHT = 15;

export const MoneyMap = ({
  title,
  services,
  data,
}: {
  title: string;
  services: SiteService[];
  data: SiteData;
}) => {
  const aspect = useIsMobile() ? ASPECT_ON_A_PHONE : ASPECT;
  const rows = services.map((service) => ({
    service,
    amount: data.figures([service.id]).amount,
  }));
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const key = rows.map((r) => Math.round(r.amount)).join();
  const tiles = useMemo(
    () =>
      treemap(
        rows.map((r) => ({ id: r.service.id, value: r.amount })),
        aspect,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, aspect],
  );
  const byId = new Map(rows.map((r) => [r.service.id as string, r]));
  const onMap = new Set(tiles.map((t) => t.id));
  const tiny = new Set(
    tiles.filter((t) => t.w < MIN_WIDTH || t.h < MIN_HEIGHT).map((t) => t.id),
  );
  const listed = rows.filter(
    (r) => !onMap.has(r.service.id) || tiny.has(r.service.id),
  );

  return (
    <section className="lab-block">
      <div className="lab-block-head">
        <h2>{title}</h2>
        <p className="lab-read">
          <span>The bigger the space, the more it brought in.</span>
        </p>
      </div>
      {tiles.length ? (
        <ul className="lab-map" style={{ aspectRatio: aspect }}>
          {tiles.map((t) => {
            const { service, amount } = byId.get(t.id)!;
            const figure = money(amount);
            return (
              <li
                key={t.id}
                style={{
                  left: `${t.x}%`,
                  top: `${t.y}%`,
                  width: `${t.w}%`,
                  height: `${t.h}%`,
                }}
              >
                <Link
                  to={service.path}
                  title={`${service.name}: ${figure}`}
                  aria-label={`${service.name}, ${figure}`}
                  style={{
                    backgroundImage: `url(${photoUrl(service.photo)})`,
                  }}
                >
                  {tiny.has(t.id) ? null : (
                    <>
                      <span>{service.name}</span>
                      <b>
                        <Counter text={figure} />
                      </b>
                      <small>{Math.round((amount / total) * 100)}%</small>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="lab-empty">
          {data.isPending
            ? "Adding up the orders."
            : `Nothing sold ${data.period.phrase} yet.`}
        </p>
      )}
      {listed.length && !data.isPending ? (
        <ul className="lab-map-rest">
          {listed.map(({ service, amount }) => (
            <li key={service.id}>
              <Link to={service.path}>
                {service.name}
                <b>{service.soon ? "Soon" : money(amount)}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
