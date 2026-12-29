import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { BrainModelView } from "./BrainModelView";
import { HEADACHE_REGION_OPTIONS } from "./headacheRegions";

interface HeadacheRegionsSummaryProps {
  regions: string[];
  side?: string;
}

/** Read-only view of the regions saved with an episode. */
export function HeadacheRegionsSummary({
  regions,
  side
}: HeadacheRegionsSummaryProps) {
  const options = useMemo(
    () => HEADACHE_REGION_OPTIONS.filter((opt) => regions.includes(opt.value)),
    [regions]
  );
  const selected = useMemo(() => options.map((opt) => opt.value), [options]);
  const focus = useMemo(() => ({ regions: selected }), [selected]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <Badge key={opt.value} variant="secondary">
            {opt.label}
          </Badge>
        ))}
      </div>
      <BrainModelView
        className="h-56"
        selected={selected}
        side={side === "left" || side === "right" ? side : undefined}
        focus={focus}
        errorMessage="The 3D model could not be shown."
      />
    </div>
  );
}
