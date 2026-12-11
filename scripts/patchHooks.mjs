/**
 * Resilient, idempotent surgical hook patcher for T3 Code's web frontend.
 *
 * Every injected snippet is wrapped in start/end markers so:
 *  - re-running `apply` cleanly upgrades existing hooks without duplicating lines,
 *  - running `remove` restores the host files byte-for-byte to upstream state,
 *  - upstream line shifts in unrelated parts of the files never break patching.
 */

export const PLUGIN_FILES = [
  "screenshotExportStore.ts",
  "screenshotExportStore.test.ts",
  "screenshotCapture.ts",
  "screenshotCapture.browser.test.tsx",
  "htmlRenderCapture.ts",
  "ThreadScreenshotCard.tsx",
  "ThreadScreenshotExport.tsx",
];

export const PLUGIN_DEST_REL_DIR = "apps/web/src/components/chat";

const TS_START = "// [t3code-bubble-screenshot:start]";
const TS_END = "// [t3code-bubble-screenshot:end]";
const JSX_START = "{/* [t3code-bubble-screenshot:start] */}";
const JSX_END = "{/* [t3code-bubble-screenshot:end] */}";

const MARKER_BLOCK_RE =
  /[ \t]*(?:\/\/ \[t3code-bubble-screenshot:start\]|\{\/\* \[t3code-bubble-screenshot:start\] \*\/\})\r?\n[\s\S]*?[ \t]*(?:\/\/ \[t3code-bubble-screenshot:end\]|\{\/\* \[t3code-bubble-screenshot:end\] \*\/\})\r?\n/g;

function wrapBlock(lines, kind, indent) {
  const start = kind === "jsx" ? JSX_START : TS_START;
  const end = kind === "jsx" ? JSX_END : TS_END;
  const body = lines.map((line) => (line.length > 0 ? `${indent}${line}` : "")).join("\n");
  return `${indent}${start}\n${body}\n${indent}${end}\n`;
}

function insertRelative(source, { anchor, position, kind, lines, description, file }) {
  const index = source.indexOf(anchor);
  if (index === -1) {
    throw new Error(
      `[${file}] Could not find anchor for "${description}". Upstream T3 Code may have changed this file.`,
    );
  }
  const secondIndex = source.indexOf(anchor, index + anchor.length);
  if (secondIndex !== -1) {
    throw new Error(
      `[${file}] Anchor for "${description}" matched multiple times; refusing ambiguous edit.`,
    );
  }

  // Derive indentation from the line containing the anchor.
  const lineStart = source.lastIndexOf("\n", index) + 1;
  const linePrefix = source.slice(lineStart, index);
  const indentMatch = /^[ \t]*/.exec(linePrefix);
  const indent = indentMatch ? indentMatch[0] : "";

  const block = wrapBlock(lines, kind, indent);

  if (position === "before-line") {
    return source.slice(0, lineStart) + block + source.slice(lineStart);
  }

  // position === "after-line"
  const afterAnchorEnd = index + anchor.length;
  const nextNewline = source.indexOf("\n", afterAnchorEnd);
  const insertAt = nextNewline === -1 ? source.length : nextNewline + 1;
  const needsLeadingNewline = nextNewline === -1 ? "\n" : "";
  return source.slice(0, insertAt) + needsLeadingNewline + block + source.slice(insertAt);
}

export const HOST_PATCH_SPECS = [
  {
    file: "apps/web/src/components/chat/timelineRowContext.ts",
    edits: [
      {
        description: "add optional screenshot selection fields to TimelineRowSharedState",
        anchor: "workGroupViewState: WorkGroupViewState;",
        position: "after-line",
        kind: "ts",
        lines: [
          "screenshotSelectionActive?: boolean;",
          "screenshotSelectedRowIds?: ReadonlySet<string>;",
          "onToggleScreenshotRow?: (rowId: string, shiftKey: boolean) => void;",
        ],
      },
    ],
  },
  {
    file: "apps/web/src/components/chat/ChatHeader.tsx",
    edits: [
      {
        description: "import ScreenshotExportHeaderButton",
        anchor: 'import { GuestShareIndicator } from "./GuestShareControls";',
        position: "after-line",
        kind: "ts",
        lines: ['import { ScreenshotExportHeaderButton } from "./ThreadScreenshotExport";'],
      },
      {
        description: "render ScreenshotExportHeaderButton beside GuestShareIndicator",
        anchor: "{isServerThread ? <GuestShareIndicator threadRef={activeThreadRef} /> : null}",
        position: "before-line",
        kind: "jsx",
        lines: [
          "{isServerThread ? <ScreenshotExportHeaderButton threadRef={activeThreadRef} /> : null}",
        ],
      },
    ],
  },
  {
    file: "apps/web/src/components/CommandPalette.tsx",
    edits: [
      {
        description: "import screenshot export command helper and locale hook",
        anchor: 'import { openGuestShareDialog } from "./chat/guestShareDialogState";',
        position: "after-line",
        kind: "ts",
        lines: [
          "import {",
          "  buildScreenshotExportCommandItem,",
          "  useScreenshotExportLocale,",
          '} from "./chat/ThreadScreenshotExport";',
        ],
      },
      {
        description: "read active locale inside OpenCommandPaletteDialog",
        anchor: "const messages = useMessages();",
        position: "after-line",
        kind: "ts",
        lines: ["const screenshotExportLocale = useScreenshotExportLocale();"],
      },
      {
        description: "register Export long screenshot command action",
        anchor: "if (activeThread !== null && canShareActiveThreadWithGuest) {",
        position: "before-line",
        kind: "ts",
        lines: [
          "if (activeThread !== null) {",
          "  actionItems.push(",
          "    buildScreenshotExportCommandItem({",
          "      threadRef: scopeThreadRef(activeThread.environmentId, activeThread.id),",
          "      locale: screenshotExportLocale,",
          "      iconClassName: ITEM_ICON_CLASS,",
          "    }),",
          "  );",
          "}",
        ],
      },
    ],
  },
  {
    file: "apps/web/src/components/chat/MessagesTimeline.tsx",
    edits: [
      {
        description: "import screenshot timeline selection components",
        anchor: 'import { ExpandedImagePreview } from "./ExpandedImagePreview";',
        position: "after-line",
        kind: "ts",
        lines: [
          "import {",
          "  ScreenshotSelectableRow,",
          "  ThreadScreenshotExportLayer,",
          "  useScreenshotTimelineSelection,",
          '} from "./ThreadScreenshotExport";',
        ],
      },
      {
        description: "subscribe to bubble screenshot selection state",
        anchor: "const pendingApprovalsByRequestId = new Map(",
        position: "before-line",
        kind: "ts",
        lines: [
          "const screenshotSelection = useScreenshotTimelineSelection(routeThreadKey, rows);",
        ],
      },
      {
        description: "expose screenshot selection callbacks in TimelineRowSharedState",
        anchor: "onOpenWorktreeSetupTerminal: onOpenWorktreeSetupTerminal ?? null,\n    workGroupViewState,",
        position: "after-line",
        kind: "ts",
        lines: ["...screenshotSelection.rowContext,"],
      },
      {
        description: "pass screenshot selection key into LegendList extraData",
        anchor: "gapLoading: gapSeamsByRow.size > 0 && historyLoading,",
        position: "after-line",
        kind: "ts",
        lines: ["screenshotSelectionKey: screenshotSelection.extraDataKey,"],
      },
      {
        description: "pause live scroll-to-end while selecting bubbles",
        anchor: "!liveFollowEnabled ||",
        position: "after-line",
        kind: "ts",
        lines: ["screenshotSelection.active ||"],
      },
      {
        description: "mount floating selection bar and preview modal",
        anchor: "</TooltipScrollDismissArea>",
        position: "before-line",
        kind: "jsx",
        lines: [
          "{screenshotSelection.active ? (",
          "  <ThreadScreenshotExportLayer",
          "    routeThreadKey={routeThreadKey}",
          "    rows={rows}",
          "    selectableRowIds={screenshotSelection.selectableRowIds}",
          "    environmentId={activeThreadEnvironmentId}",
          "    threadRef={citationThreadRef}",
          "    markdownCwd={markdownCwd}",
          "    resolvedTheme={resolvedTheme}",
          "    timestampFormat={timestampFormat}",
          "    skills={skills}",
          "    bottomInset={contentInsetEndAdjustment}",
          "  />",
          ") : null}",
        ],
      },
      {
        description: "open ScreenshotSelectableRow wrapper inside TimelineRowContent",
        anchor:
          'data-message-role={row.kind === "message" ? row.message.role : undefined}\n    >',
        position: "after-line",
        kind: "jsx",
        lines: ["<ScreenshotSelectableRow row={row}>"],
      },
      {
        description: "close ScreenshotSelectableRow wrapper inside TimelineRowContent",
        anchor: '{row.kind === "event" ? <V2EventTimelineRow row={row} /> : null}',
        position: "after-line",
        kind: "jsx",
        lines: ["</ScreenshotSelectableRow>"],
      },
    ],
  },
];

export function stripPluginHooks(source) {
  return source.replace(MARKER_BLOCK_RE, "");
}

export function hasPluginHooks(source) {
  return source.includes(TS_START) || source.includes(JSX_START);
}

export function applyHostSpec(source, spec) {
  let next = stripPluginHooks(source);
  for (const edit of spec.edits) {
    next = insertRelative(next, { ...edit, file: spec.file });
  }
  return next;
}
