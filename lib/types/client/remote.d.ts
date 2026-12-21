/**
 * The client-side Remote face of the `mcpPanel` namespace: the hand-written
 * `TypertRemoteContribution` mounted through `ctx.remote.$mount`, plus the
 * declaration merging that types `ctx.remote.mcpPanel`. The descriptor list
 * is shared with the host `./typert` manifest (`../wire.ts`), so the two
 * faces can never drift.
 *
 * @module dsh-mcp-panel/client/remote
 */
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol';
import type { McpPanelSnapshot, McpTrialResultWire, ManagerPreview, ManagerWriteResult, CredentialStoreResult, McpAuthorizationView, PatchOpenResult, PatchPreview, PatchWriteResult, ProbeStarted, RestartResult, ServerActionResult } from '../wire.js';
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface TypertRemoteNamespace$mcpPanel {
        /** Read the current console snapshot. */
        status: () => Promise<RemoteResult<McpPanelSnapshot>>;
        /** Start a one-shot connectivity probe of one streamable-http server. */
        probe: (serverName: string) => Promise<RemoteResult<ProbeStarted>>;
        /** Rebuild one manager-owned server with a fresh reconnect budget. */
        restart: (serverName: string) => Promise<RemoteResult<RestartResult>>;
        /** Review one manager `config.servers` operation (no write). */
        previewManager: (opJson: string) => Promise<RemoteResult<ManagerPreview>>;
        /** Apply one reviewed manager operation through Settings. */
        writeManager: (opJson: string, token: string, revision: number, sessionId?: string) => Promise<RemoteResult<ManagerWriteResult>>;
        /** Start explicit manager OAuth authorization. */
        startAuthorization: (serverName: string) => Promise<RemoteResult<McpAuthorizationView | null>>;
        /** Cancel one in-flight manager authorization attempt. */
        cancelAuthorization: (serverName: string, attemptId: string) => Promise<RemoteResult<ServerActionResult>>;
        /** Sign out of a manager OAuth server. */
        signOut: (serverName: string) => Promise<RemoteResult<ServerActionResult>>;
        /** Store one credential for manager env/header templates. */
        storeCredential: (ref: string, value: string) => Promise<RemoteResult<CredentialStoreResult>>;
        /** Render one CRUD operation as its patch fragment (no write). */
        previewPatch: (opJson: string) => Promise<RemoteResult<PatchPreview>>;
        /** Token-bound, consent-gated append of one CRUD operation to the profile patch layer. */
        writePatch: (opJson: string, token: string, sessionId?: string) => Promise<RemoteResult<PatchWriteResult>>;
        /** Open the MCP config file (profile layer, else the global layer) in the platform opener. */
        openPatchFile: () => Promise<RemoteResult<PatchOpenResult>>;
        /** Trial-call one tool through the official pipeline. */
        callTool: (requestJson: string, sessionId?: string) => Promise<RemoteResult<McpTrialResultWire>>;
    }
    interface TypertRemoteMap {
        'mcpPanel/status': () => Promise<RemoteResult<McpPanelSnapshot>>;
        'mcpPanel/probe': (serverName: string) => Promise<RemoteResult<ProbeStarted>>;
        'mcpPanel/restart': (serverName: string) => Promise<RemoteResult<RestartResult>>;
        'mcpPanel/previewManager': (opJson: string) => Promise<RemoteResult<ManagerPreview>>;
        'mcpPanel/writeManager': (opJson: string, token: string, revision: number, sessionId?: string) => Promise<RemoteResult<ManagerWriteResult>>;
        'mcpPanel/startAuthorization': (serverName: string) => Promise<RemoteResult<McpAuthorizationView | null>>;
        'mcpPanel/cancelAuthorization': (serverName: string, attemptId: string) => Promise<RemoteResult<ServerActionResult>>;
        'mcpPanel/signOut': (serverName: string) => Promise<RemoteResult<ServerActionResult>>;
        'mcpPanel/storeCredential': (ref: string, value: string) => Promise<RemoteResult<CredentialStoreResult>>;
        'mcpPanel/previewPatch': (opJson: string) => Promise<RemoteResult<PatchPreview>>;
        'mcpPanel/writePatch': (opJson: string, token: string, sessionId?: string) => Promise<RemoteResult<PatchWriteResult>>;
        'mcpPanel/openPatchFile': () => Promise<RemoteResult<PatchOpenResult>>;
        'mcpPanel/callTool': (requestJson: string, sessionId?: string) => Promise<RemoteResult<McpTrialResultWire>>;
    }
    interface TypertRemoteNamespaceMap {
        mcpPanel: TypertRemoteNamespace$mcpPanel;
    }
}
/** The client Remote contribution for the `mcpPanel` namespace. */
export declare const MCP_PANEL_REMOTE: Readonly<{
    package: string;
    descriptors: readonly (Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/status';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'status';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly never[];
        readonly result: Readonly<{
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        }>;
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/probe';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'probe';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/restart';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'restart';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/previewManager';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'previewManager';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/writeManager';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'writeManager';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/storeCredential';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'storeCredential';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/startAuthorization';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'startAuthorization';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/cancelAuthorization';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'cancelAuthorization';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/signOut';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'signOut';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/previewPatch';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'previewPatch';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/writePatch';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'writePatch';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/openPatchFile';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'openPatchFile';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly never[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }> | Readonly<{
        readonly id: 'dsh-mcp-panel#mcpPanel/callTool';
        readonly service: 'mcpPanel';
        readonly namespace: 'mcpPanel';
        readonly method: 'callTool';
        readonly invocation: Readonly<{
            kind: "direct";
        }>;
        readonly parameters: readonly Readonly<{
            name: string;
            wire: string;
            source: "json";
            codec: {
                readonly mode: 'strict';
                readonly typeSymbol: string;
                readonly schema: import("zod").ZodType;
                readonly create: () => import("zod").ZodType;
            };
        }>[];
        readonly result: {
            readonly mode: 'strict';
            readonly typeSymbol: string;
            readonly schema: import("zod").ZodType;
            readonly create: () => import("zod").ZodType;
        };
        readonly sourceLocation: Readonly<{
            file: "src/wire.ts";
            line: 1;
            column: 1;
        }>;
    }>)[];
}>;
//# sourceMappingURL=remote.d.ts.map