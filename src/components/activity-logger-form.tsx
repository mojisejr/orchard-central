"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

type ActivityType = "spraying" | "fertilizing" | "watering" | "monitoring" | "pruning" | "other";
type Mode = "recipe" | "manual";
type WateringSource = "irrigation" | "rain";
type NextActionType = "none" | "reminder" | "follow_up" | "harvest_forecast";
type NextActionMode = "semantic" | "manual";

const PLOTS = [
  { value: "suan_ban", label: "สวนบ้าน" },
  { value: "suan_lang", label: "สวนล่าง" },
  { value: "praeng_phun", label: "แปลงพันธุ์ไม้" },
  { value: "suan_makham", label: "สวนมะขาม" },
] as const;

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
  const [wateringSource, setWateringSource] = useState<WateringSource>("irrigation");
  const [enableNextAction, setEnableNextAction] = useState(false);
  const [nextActionType, setNextActionType] = useState<NextActionType>("reminder");
  const [nextActionMode, setNextActionMode] = useState<NextActionMode>("semantic");
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const showModeSwitch = activityType === "spraying";
  const showRecipeSelector = activityType === "spraying" && mode === "recipe";
  const showManualChemicals = activityType === "spraying" && mode === "manual";
  const showVolume = activityType === "spraying" || activityType === "fertilizing";
  const showFertilizerType = activityType === "fertilizing";
  const showDuration = activityType === "watering";

  const volumeUnit = activityType === "fertilizing" ? "kg" : "L";
  const volumeDefaultValue = activityType === "fertilizing" ? 200 : defaultVolume;

  const selectedMethod = useMemo(() => {
    if (activityType === "spraying") {
      return "spray";
    }

    if (activityType === "fertilizing") {
      return "soil";
    }

    if (activityType === "watering") {
      return wateringSource;
    }

    if (activityType === "monitoring") {
      return "observe";
    }

    if (activityType === "pruning") {
      return "prune";
    }

    return "other";
  }, [activityType, wateringSource]);

  return (
    <form
      action={action}
      onSubmitCapture={() => {
        setHasSubmitted(true);
      }}
      className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
    >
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

      <select
        name="plotName"
        required
        className="rounded-lg border bg-surface px-3 py-2 text-sm"
        defaultValue="suan_ban"
        aria-label="plot"
      >
        {PLOTS.map((plot) => (
          <option key={plot.value} value={plot.value}>
            {plot.label}
          </option>
        ))}
      </select>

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
        <div className="rounded-lg border bg-surface px-3 py-2 text-sm">
          <label className="mb-1 block text-xs text-text-subtle">
            {activityType === "fertilizing" ? "ปริมาณปุ๋ย (kg)" : "ปริมาณน้ำ (L)"}
          </label>
          <input
            name="actualVolumeLiters"
            required
            type="number"
            min={1}
            step={1}
            className="w-full bg-transparent outline-none"
            defaultValue={volumeDefaultValue}
            aria-label="amount"
            placeholder={activityType === "fertilizing" ? "Weight (kg)" : "Volume (L)"}
          />
          <p className="mt-1 text-xs text-text-subtle">หน่วย: {volumeUnit}</p>
        </div>
      )}

      {showFertilizerType && (
        <input
          name="fertilizerType"
          className="rounded-lg border bg-surface px-3 py-2 text-sm"
          placeholder="เช่น 15-0-0"
        />
      )}

      {showDuration && (
        <>
          <select
            name="wateringSource"
            value={wateringSource}
            onChange={(event) => setWateringSource(event.target.value as WateringSource)}
            className="rounded-lg border bg-surface px-3 py-2 text-sm"
            aria-label="watering source"
          >
            <option value="irrigation">ให้น้ำจากแหล่งน้ำ</option>
            <option value="rain">ฝนตก</option>
          </select>
          <input
            name="durationMinutes"
            required
            type="number"
            min={1}
            step={1}
            className="rounded-lg border bg-surface px-3 py-2 text-sm"
            placeholder="Duration (minutes)"
          />
        </>
      )}

      {!showDuration && <input type="hidden" name="wateringSource" value="irrigation" />}

      <input type="hidden" name="method" value={selectedMethod} />

      <input name="note" className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2" placeholder="หมายเหตุงานรอบนี้" />

      <div className="sm:col-span-2 rounded-lg border bg-surface p-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={enableNextAction}
            onChange={(event) => {
              setEnableNextAction(event.target.checked);
            }}
          />
          🔔 ตั้งเตือน / ติดตามผล
        </label>

        {enableNextAction ? (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              name="nextActionType"
              value={nextActionType}
              onChange={(event) => setNextActionType(event.target.value as NextActionType)}
              className="rounded-lg border bg-surface px-3 py-2 text-sm"
              aria-label="next action type"
            >
              <option value="reminder">เตือนความจำ</option>
              <option value="follow_up">ติดตามผล</option>
              <option value="harvest_forecast">กำหนดเก็บเกี่ยว</option>
            </select>

            <select
              value={nextActionMode}
              onChange={(event) => setNextActionMode(event.target.value as NextActionMode)}
              className="rounded-lg border bg-surface px-3 py-2 text-sm"
              aria-label="next action mode"
            >
              <option value="semantic">กำหนดแบบจำนวนวัน</option>
              <option value="manual">ระบุวันที่เอง</option>
            </select>

            {nextActionMode === "semantic" ? (
              <>
                <input
                  key="target-days-semantic"
                  name="targetDays"
                  type="number"
                  min={1}
                  step={1}
                  className="rounded-lg border bg-surface px-3 py-2 text-sm"
                  placeholder="อีกกี่วัน (Days to Target)"
                  required
                />
                <input
                  key="warning-days-semantic"
                  name="warningDays"
                  type="number"
                  min={0}
                  step={1}
                  className="rounded-lg border bg-surface px-3 py-2 text-sm"
                  placeholder="เตือนก่อนกี่วัน (Warning Days)"
                />
                <input key="custom-date-semantic" type="hidden" name="customDate" value="" />
              </>
            ) : (
              <>
                <input
                  key="custom-date-manual"
                  name="customDate"
                  type="date"
                  className="rounded-lg border bg-surface px-3 py-2 text-sm"
                  required
                />
                <input key="target-days-manual" type="hidden" name="targetDays" value="" />
                <input key="warning-days-manual" type="hidden" name="warningDays" value="0" />
              </>
            )}

            <input
              name="nextActionMessage"
              className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2"
              placeholder="ข้อความเตือน เช่น ตรวจแผลใบอีกครั้ง"
            />
          </div>
        ) : (
          <>
            <input type="hidden" name="nextActionType" value="none" />
            <input type="hidden" name="targetDays" value="" />
            <input type="hidden" name="warningDays" value="0" />
            <input type="hidden" name="customDate" value="" />
            <input type="hidden" name="nextActionMessage" value="" />
          </>
        )}
      </div>

      <SubmitButton />
      <FormStatusFeedback hasSubmitted={hasSubmitted} />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-1 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:col-span-2"
    >
      {pending ? "กำลังบันทึก..." : "บันทึกกิจกรรม"}
    </button>
  );
}

function FormStatusFeedback({ hasSubmitted }: { hasSubmitted: boolean }) {
  const { pending } = useFormStatus();

  if (pending || !hasSubmitted) {
    return null;
  }

  return <p className="text-sm text-status-success sm:col-span-2">Logged ✅</p>;
}
