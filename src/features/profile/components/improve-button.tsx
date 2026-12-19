import { Sparkle } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import type { Experience, Profile } from "@/features/onboarding";
import { http } from "@/lib/api";
import { toast } from "@/shared/lib/toast";
import { Button } from "@/shared/ui";

type Improved = { summary: string; highlights: string[] };
type Ask =
  | {
      part: "summary";
      headline: string;
      summary: string;
      skills: Profile["skills"];
      experience: Experience[];
    }
  | { part: "highlights"; experience: [Experience] };

/** Rewrites a piece of the profile with AI, from what's already there. Nothing is saved until the form is. */
export function ImproveButton({
  ask,
  disabled,
  onImproved,
}: {
  ask: () => Ask;
  disabled?: boolean;
  onImproved: (x: Improved) => void;
}) {
  const improve = useMutation({
    mutationFn: (body: Ask) =>
      http.post<Improved>("/writing-improvements", body),
  });
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      leading={<Sparkle />}
      disabled={disabled}
      loading={improve.isPending}
      onClick={() =>
        improve.mutate(ask(), {
          onSuccess: onImproved,
          onError: (e) =>
            toast.error("Couldn’t improve it", { body: e.message }),
        })
      }
    >
      Improve with AI
    </Button>
  );
}
