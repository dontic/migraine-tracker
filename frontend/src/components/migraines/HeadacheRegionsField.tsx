import { useState } from "react";
import type { ComponentProps } from "react";
import { BrainIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BrainModelView } from "./BrainModelView";
import { HEADACHE_REGION_OPTIONS } from "./headacheRegions";
import type { HeadacheRegion } from "./headacheRegions";
import type { RegionFocus } from "./BrainModel";

interface HeadacheRegionsFieldProps extends Omit<
  ComponentProps<typeof Button>,
  "value" | "onChange"
> {
  value: string[];
  onChange: (value: string[]) => void;
}

export function HeadacheRegionsField({
  value,
  onChange,
  className,
  ...buttonProps
}: HeadacheRegionsFieldProps) {
  const [hovered, setHovered] = useState<HeadacheRegion | null>(null);
  const [focus, setFocus] = useState<RegionFocus | null>(null);

  const selectedOptions = HEADACHE_REGION_OPTIONS.filter((opt) =>
    value.includes(opt.value)
  );
  const selected = selectedOptions.map((opt) => opt.value);

  function toggle(region: HeadacheRegion) {
    onChange(
      value.includes(region)
        ? value.filter((v) => v !== region)
        : [...value, region]
    );
  }

  function handleOpenChange() {
    setHovered(null);
    setFocus(null);
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-auto min-h-9 w-full justify-start whitespace-normal py-1.5 font-normal",
            className
          )}
          {...buttonProps}
        >
          <BrainIcon className="size-4 text-muted-foreground" />
          {selectedOptions.length > 0 ? (
            <span className="flex flex-wrap gap-1">
              {selectedOptions.map((opt) => (
                <Badge key={opt.value} variant="secondary">
                  {opt.label}
                </Badge>
              ))}
            </span>
          ) : (
            <span className="text-muted-foreground">Select regions…</span>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[95dvh] flex-col gap-3 overflow-y-auto p-4 sm:max-w-lg sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle>Where does it hurt?</DialogTitle>
          <DialogDescription>
            Tap a region to select it. Drag to rotate.
          </DialogDescription>
        </DialogHeader>

        <BrainModelView
          className="h-[clamp(11rem,50dvh,24rem)]"
          selected={selected}
          hovered={hovered}
          focus={focus}
          onToggle={toggle}
          onHover={setHovered}
          errorMessage="The 3D model could not be shown. Use the buttons below instead."
        />

        <div
          role="group"
          aria-label="Headache regions"
          className="flex flex-wrap gap-2"
        >
          {HEADACHE_REGION_OPTIONS.map((opt) => {
            const isSelected = selected.includes(opt.value);
            return (
              <Button
                key={opt.value}
                type="button"
                variant={isSelected ? "default" : "outline"}
                aria-pressed={isSelected}
                className={cn(
                  "h-10 sm:h-8",
                  hovered === opt.value && "ring-2 ring-ring"
                )}
                onClick={() => {
                  if (!isSelected) setFocus({ regions: [opt.value] });
                  toggle(opt.value);
                }}
              >
                {opt.label}
              </Button>
            );
          })}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            className="h-10 sm:h-8"
            disabled={value.length === 0}
            onClick={() => onChange([])}
          >
            Clear
          </Button>
          <DialogClose asChild>
            <Button type="button" className="h-10 sm:h-8">
              Done
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
