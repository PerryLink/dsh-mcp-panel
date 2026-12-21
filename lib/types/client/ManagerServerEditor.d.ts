/** Manager-native server editor: manager config.servers through official Settings. */
import { type ReactNode } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import type { CredentialStoreResult, ManagerPreview, ManagerWriteResult, McpServerConfigView } from '../wire.js';
/** Manager editor RPCs, supplied by the tab's injected face. */
export interface ManagerServerEditorActions {
    previewManager: (opJson: string) => Promise<ManagerPreview>;
    writeManager: (opJson: string, token: string, revision: number) => Promise<ManagerWriteResult>;
    storeCredential: (ref: string, value: string) => Promise<CredentialStoreResult>;
}
/** Manager editor props. */
export interface ManagerServerEditorProps {
    t: PropsLocale<'settings.mcpPanel'>['t'];
    /** Add a new manager entry or edit an existing config.servers entry. */
    mode: 'add' | 'edit';
    /** Sanitized manager entry view; null for add. */
    view: McpServerConfigView | null;
    /** Whether Settings-backed manager writes are enabled. */
    writeEnabled: boolean;
    actions: ManagerServerEditorActions;
    onClose: () => void;
    onWritten: () => void;
}
/** Render one manager-native server editor. */
export declare function ManagerServerEditor({ t, mode, view, writeEnabled, actions, onClose, onWritten, }: ManagerServerEditorProps): ReactNode;
//# sourceMappingURL=ManagerServerEditor.d.ts.map