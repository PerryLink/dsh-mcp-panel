/** Server CRUD editor: form → patch fragment → copy or approval-gated write. */
import { type ReactNode } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import type { McpServerConfigView, PatchPreview, PatchWriteResult } from '../wire.js';
/** One editable key/value row of env or headers. */
export interface MapRow {
    /** Row identity for React keys. */
    readonly id: number;
    key: string;
    value: string;
}
/** Editor callbacks supplied by the tab. */
export interface ServerEditorActions {
    previewPatch: (opJson: string) => Promise<PatchPreview>;
    writePatch: (opJson: string, token: string) => Promise<PatchWriteResult>;
}
/** Editor props: an existing row's sanitized view, or null for add mode. */
export interface ServerEditorProps {
    t: PropsLocale<'settings.mcpPanel'>['t'];
    /** Sanitized config view to edit; null = add mode. */
    view: McpServerConfigView | null;
    /** Existing entry id (edit mode only). */
    entryId: string;
    /** Whether profile writes are enabled (kill switch). */
    writeEnabled: boolean;
    actions: ServerEditorActions;
    onClose: () => void;
    onWritten: () => void;
}
/** Allocate one row identity from the editor's shared monotonic sequence. */
export declare function nextMapRowId(): number;
/** Render the CRUD editor. */
export declare function ServerEditor({ t, view, entryId, writeEnabled, actions, onClose, onWritten }: ServerEditorProps): ReactNode;
/** Key/value row editor with add/remove; blank values on existing keys mean "keep". */
export declare function MapEditor({ label, rows, setRows, t }: {
    label: string;
    rows: MapRow[];
    setRows: (updater: (current: MapRow[]) => MapRow[]) => void;
    t: PropsLocale<'settings.mcpPanel'>['t'];
}): ReactNode;
//# sourceMappingURL=ServerEditor.d.ts.map