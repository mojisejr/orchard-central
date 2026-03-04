"use client";

import { useMemo, useState } from "react";

type ActivityType = "spraying" | "fertilizing" | "watering" | "monitoring" | "pruning" | "other";
type Mode = "recipe" | "manual";

type RecipeOption = {
  id: string;
  name: string;
  recipeType: string | null;
};

type ActivityLoggerFormProps = {
  action: (formData: FormData) => Promise<void>;
  recipes: RecipeOption[];
  defaultVolume: number;
};

export function ActivityLoggerForm({ action, recipes, defaultVolume }: ActivityLoggerFormProps) {
  const [activityType, setActivityType] = useState<ActivityType>("spraying");
  const [mode, setMode] = useState<Mode>("recipe");

  const showModeSwitch = activityType === "spraying";
  const showRecipeSelector = activityType === "spraying" && mode === "recipe";
  const showManualChemicals = activityType === "spraying" && mode === "manual";
  const showVolume = activityType === "spraying" || activityType === "fertilizing" || activityType === "watering";
  const showFertilizerType = activityType === "fertilizing";
  const showDuration = activityType === "watering";
  const showBranchesRemoved = activityType === "pruning";

  const selectedMethod = useMemo(() => {
    if (activityType === "spraying") {
      return "spray";
    }

    if (activityType === "fertilizing") {
      return "foliar";
    }

    if (activityType === "watering") {
      return "water";
    }

    if (activityType === "monitoring") {
      return "observe";
    }

    if (activityType === "pruning") {
      return "prune";
    }

    return "other";
  }, [activityType]);

  return (
    <form action={action} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <select
        name="activityType"
        value={activityType}
        onChange={(event) => {
          const nextType = event.target.value as ActivityType;
          setActivityType(nextType);

          if (nextType !== "spraying") {
            setMode("manual");
          } else {
            setMode("recipe");
          }
        }}
        className="rounded-lg border bg-surface px-3 py-2 text-sm"
        aria-label="activity type"
      >
        <option value="spraying">spraying</option>
        <option value="fertilizing">fertilizing</option>
        <option value="watering">watering</option>
        <option value="monitoring">monitoring</option>
        <option value="pruning">pruning</option>
        <option value="other">other</option>
      </select>

      <input
        name="plotName"
        required
        className="rounded-lg border bg-surface px-3 py-2 text-sm"
        defaultValue="suan_ban"
        aria-label="plot"
      />

      {showModeSwitch && (
        <div className="sm:col-span-2 grid grid-cols-2 gap-2 rounded-lg border p-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="mode" value="recipe" checked={mode === "recipe"} onChange={() => setMode("recipe")} />
            ใช้สูตรจากระบบ
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="mode" value="manual" checked={mode === "manual"} onChange={() => setMode("manual")} />
            บันทึกอิสระ
          </label>
        </div>
      )}

      {!showModeSwitch && <input type="hidden" name="mode" value="manual" />}

      {showRecipeSelector && (
        <select name="formulaId" className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2" aria-label="formula">
          {recipes.length === 0 ? (
            <option value="">ยังไม่มีสูตร</option>
          ) : (
            recipes.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name} ({recipe.recipeType ?? "mixed"})
              </option>
            ))
          )}
        </select>
      )}

      {!showRecipeSelector && <input type="hidden" name="formulaId" value="" />}

      {showManualChemicals && (
        <textarea
          name="manualChemicals"
          rows={3}
          className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2"
          placeholder={"manual chemicals ต่อบรรทัด: ชื่อ|ปริมาณ|หน่วย\nแมนโคเซบ|50|ml"}
        />
      )}

      {showVolume && (
        <input
          name="actualVolumeLiters"
          required
          type="number"
          min={1}
          step={1}
          className="rounded-lg border bg-surface px-3 py-2 text-sm"
          defaultValue={defaultVolume}
          aria-label="volume"
        />
      )}

      {showFertilizerType && (
        <input
          name="fertilizerType"
          className="rounded-lg border bg-surface px-3 py-2 text-sm"
          placeholder="เช่น 15-0-0"
        />
      )}

      {showDuration && (
        <input
          name="durationMinutes"
          type="number"
          min={1}
          step={1}
          className="rounded-lg border bg-surface px-3 py-2 text-sm"
          placeholder="Duration (minutes)"
        />
      )}

      {showBranchesRemoved && (
        <input
          name="branchesRemoved"
          type="number"
          min={1}
          step={1}
          className="rounded-lg border bg-surface px-3 py-2 text-sm"
          placeholder="จำนวนกิ่งที่ตัด"
        />
      )}

      <input type="hidden" name="method" value={selectedMethod} />

      <input name="note" className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2" placeholder="หมายเหตุงานรอบนี้" />

      <button
        type="submit"
        className="mt-1 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:col-span-2"
      >
        บันทึกกิจกรรม
      </button>
    </form>
  );
}
