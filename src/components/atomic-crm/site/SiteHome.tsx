import { useMemo } from "react";
import { Link } from "react-router";

import { HomeQuestions } from "../checks/HomeQuestions";
import { AttentionCard } from "../operations/AttentionCard";
import { bookingsToCheck, needsAttention } from "../operations/attentionModel";
import { monthlyTargets, targetForPeriod } from "../operations/goalsModel";
import { LoadError } from "../operations/LoadError";
import { periodBuckets } from "../operations/trendsModel";
import { useRunAutomations } from "../operations/useOperationsData";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { blocksIn, totalOf } from "./blocks";
import { EnterLab } from "./EnterLab";
import { FigurePage } from "./FigurePage";
import { Headline } from "./Headline";
import { homeSlides } from "./homeSlides";
import { MoneyLines } from "./MoneyLines";
import { NumberWall } from "./NumberWall";
import { Pulse } from "./Pulse";
import { JobRows, LatestOrders } from "./RecordRows";
import { SERVICES } from "./services";
import { Slideshow } from "./Slideshow";
import { useOpenIntake } from "./useOpenIntake";
import { useQuickCounts } from "./useQuickCounts";
import { type SiteData, useSiteData } from "./useSiteData";
import { WeekBoard } from "./WeekBoard";

/** The revenue goal scaled to the period, saved or suggested from last month. */
const useGoal = (data: SiteData): number => {
  const { targets } = useConfigurationContext();
  return useMemo(() => {
    const [lastMonth] = periodBuckets("month", data.shop.now, 2);
    const { revenue } = monthlyTargets(targets, {
      revenue: totalOf(blocksIn(data.blocks, lastMonth)),
      orders: 0,
      newCustomers: 0,
    });
    return targetForPeriod(revenue.value, data.period.value);
  }, [data.blocks, data.shop.now, data.period.value, targets]);
};

const Today = () => {
  const counts = useQuickCounts();
  const onIntake = useOpenIntake();
  return (
    <NumberWall
      label="Right now"
      numbers={[
        {
          label: "Orders",
          value: counts.orders,
          note: "in today",
          to: "/orders",
        },
        {
          label: "Calendar",
          value: counts.bookings,
          note: "booked today",
          to: "/calendar",
        },
        {
          label: "Intake",
          value: counts.intake,
          note: "waiting on a quote",
          to: "/deals",
          onClick: onIntake({ label: "Intake" }),
        },
        { label: "Tasks", value: counts.tasks, note: "due", to: "/tasks" },
        {
          label: "Carts",
          value: counts.carts,
          note: "left in two weeks",
          to: "/shopify_checkouts",
        },
      ]}
    />
  );
};

/**
 * The owner's home, laid out like a dashboard in order of what matters:
 * sales and the day's counts first, what's coming in and what needs an answer
 * next, then where the money comes from, the latest records and the slider.
 */
export const SiteHome = () => {
  useRunAutomations();
  const data = useSiteData();
  const { shop } = data;
  const goal = useGoal(data);
  const { attentionSnoozed } = useConfigurationContext();
  const slides = useMemo(
    () => homeSlides(data, attentionSnoozed),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.shop, data.period, attentionSnoozed],
  );
  const intake = useMemo(
    () => shop.deals.filter((d) => d.stage === "intake" && !d.archived_at),
    [shop.deals],
  );
  const attention = useMemo(
    () => ({
      items: needsAttention({
        deals: shop.deals,
        appointments: shop.appointments,
        checkouts: shop.checkouts,
        tasks: shop.tasks,
        now: shop.now,
      }),
      toCheck: bookingsToCheck(shop.appointments, shop.now),
    }),
    [shop.deals, shop.appointments, shop.checkouts, shop.tasks, shop.now],
  );

  const slider = (
    <div className="site-scope lab-slider">
      <div className="lab-page">
        {data.isPending ? (
          <section className="promo" aria-hidden="true" />
        ) : (
          <Slideshow slides={slides} />
        )}
      </div>
    </div>
  );

  return (
    <>
      <EnterLab />
      <FigurePage wide>
        {data.error ? (
          <LoadError onRetry={data.retry} />
        ) : (
          <div className="lab-dash">
            <div className="lab-dash-sales">
              <Headline
                title="Shop sales"
                data={data}
                blocks={data.blocks}
                goal={goal}
                split
              >
                <Link to="/overview">Goals and all charts</Link>
              </Headline>
            </div>
            <div className="lab-dash-now">
              <Today />
            </div>
            <div className="lab-dash-needs">
              <HomeQuestions />
              <AttentionCard
                items={attention.items}
                now={shop.now}
                toCheck={attention.toCheck}
                contactsById={shop.contactsById}
              />
            </div>
            <div className="lab-dash-coming">
              <WeekBoard data={data} />
            </div>
            <div className="lab-dash-money">
              <MoneyLines
                title="Where the money comes from"
                services={SERVICES}
                data={data}
              />
            </div>
            <div className="lab-dash-lists">
              <LatestOrders />
              <JobRows
                title="Intake"
                jobs={intake}
                isPending={data.isPending}
                empty="No new requests waiting."
              />
            </div>
            <div className="lab-dash-pulse">
              <Pulse blocks={data.blocks} now={shop.now} both />
            </div>
            <div className="lab-dash-slider">{slider}</div>
          </div>
        )}
      </FigurePage>
    </>
  );
};
