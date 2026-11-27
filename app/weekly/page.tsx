import { PageHeader } from "@/components/ui";
import { WeeklyExplorer } from "@/components/WeeklyExplorer";
import { getData } from "@/lib/queries";
import { AREAS, REGIONS } from "@/lib/regions";
import { toLite } from "@/lib/view";

export const dynamic = "force-dynamic";
export default async function Weekly() {
  const { scored } = await getData();
  return (
    <div>
      <PageHeader title="Weekly Activity" subtitle="Day-of-week and time-of-day patterns for every area and venue category: morning 6–11, lunch 11–2, afternoon 2–5, evening 5–9, night 9–1." />
      <WeeklyExplorer venues={scored.map(toLite)} regions={REGIONS} areas={AREAS} />
    </div>
  );
}
