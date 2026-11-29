import { SubpageHeader } from "@/components/SubpageHeader";
import { EditProfileForm } from "@/components/profile/EditProfileForm";
import { SettingsGroup, SettingsRow } from "@/components/profile/SettingsList";
import { requireStage } from "@/server/auth";
import { getEditableProfile, getProfileSummary } from "@/server/profile";
import { updateProfileAction } from "../actions";

/**
 * /profile/edit — everything about you, in one place.
 *
 * The form edits the identity fields a match sees (name, age, gender, work,
 * ideal Sunday). Below it, what we match you on: each row there is an answer
 * with its own editor, so those rows link out rather than being form fields.
 * The profile tab itself keeps only generic settings.
 */
export const instant = false;

export default async function EditProfilePage() {
  await requireStage("app");
  const [profile, summary] = await Promise.all([
    getEditableProfile(),
    getProfileSummary(),
  ]);
  if (!profile || !summary) return null;

  const { lookingIn, budget, isVerified } = summary;

  return (
    <div className="relative min-h-full bg-canvas">
      <SubpageHeader backHref="/profile" backLabel="Back to profile" title="Edit profile" />
      <div className="flex flex-col gap-6 px-gutter pt-2 pb-8">
        <EditProfileForm initial={profile} action={updateProfileAction} />

        <SettingsGroup label="// What we match you on">
          <SettingsRow
            label="Looking in"
            value={lookingIn.length > 0 ? lookingIn.join(", ") : null}
            href="/profile/answers/locality"
          />
          <SettingsRow label="Budget" value={budget} href="/profile/answers/budget" />
          <SettingsRow label="Your answers" href="/profile/answers" />
          <SettingsRow label="Get verified" value={isVerified ? "Verified" : null} soon={!isVerified} />
        </SettingsGroup>
      </div>
    </div>
  );
}
