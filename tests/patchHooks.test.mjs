import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyHostSpec,
  hasPluginHooks,
  HOST_PATCH_SPECS,
  stripPluginHooks,
} from "../scripts/patchHooks.mjs";

const FIXTURES = {
  "apps/web/src/components/chat/timelineRowContext.ts": `export interface TimelineRowSharedState {
  onWorktreeSetupWorkLocally: (() => void) | null;
  onOpenWorktreeSetupTerminal: ((terminalId: string) => void) | null;
  workGroupViewState: WorkGroupViewState;
}
`,
  "apps/web/src/components/chat/ChatHeader.tsx": `import { GuestShareIndicator } from "./GuestShareControls";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export function ChatHeader() {
  return (
    <div>
      {isServerThread ? <GuestShareIndicator threadRef={activeThreadRef} /> : null}
    </div>
  );
}
`,
  "apps/web/src/components/CommandPalette.tsx": `import { openGuestShareDialog } from "./chat/guestShareDialogState";

function OpenCommandPaletteDialog() {
  const gt = useGT();
  const messages = useMessages();

  if (activeThread !== null && canShareActiveThreadWithGuest) {
    actionItems.push({});
  }
}
`,
  "apps/web/src/components/chat/MessagesTimeline.tsx": `import { ExpandedImagePreview } from "./ExpandedImagePreview";

function ConversationTimeline() {
  const pendingApprovalsByRequestId = new Map();
  const sharedState = {
    onOpenWorktreeSetupTerminal: onOpenWorktreeSetupTerminal ?? null,
    workGroupViewState,
  };
  const listExtraData = {
    gapLoading: gapSeamsByRow.size > 0 && historyLoading,
  };
  return (
    <TooltipScrollDismissArea>
      <LegendList
        maintainScrollAtEnd={
          !liveFollowEnabled ||
          fullscreenAppRowId !== null
            ? false
            : true
        }
      />
    </TooltipScrollDismissArea>
  );
}

function TimelineRowContent({ row }) {
  return (
    <div
      data-message-role={row.kind === "message" ? row.message.role : undefined}
    >
      {row.kind === "message" ? <UserMessageRow row={row} /> : null}
      {row.kind === "event" ? <V2EventTimelineRow row={row} /> : null}
    </div>
  );
}
`,
};

describe("patchHooks", () => {
  for (const spec of HOST_PATCH_SPECS) {
    it(`applies cleanly, stays idempotent, and reverts byte-for-byte for ${spec.file}`, () => {
      const original = FIXTURES[spec.file];
      assert.ok(original, `Missing fixture for ${spec.file}`);
      assert.equal(hasPluginHooks(original), false);

      const appliedOnce = applyHostSpec(original, spec);
      assert.equal(hasPluginHooks(appliedOnce), true);
      assert.notEqual(appliedOnce, original);

      // Re-applying is strictly idempotent.
      const appliedTwice = applyHostSpec(appliedOnce, spec);
      assert.equal(appliedTwice, appliedOnce);

      // Stripping restores the original file byte-for-byte.
      const reverted = stripPluginHooks(appliedOnce);
      assert.equal(hasPluginHooks(reverted), false);
      assert.equal(reverted, original);
    });
  }
});
