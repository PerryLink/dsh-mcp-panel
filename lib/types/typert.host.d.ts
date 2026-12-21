/**
 * The hand-written Typert HOST manifest for `dsh-mcp-panel`, exported as
 * `./typert` so the harness's typert-loader registers the `mcpPanel` status
 * and probe invocations automatically when this plugin mounts. Same shape as
 * a generator output (validated by the loader): package face, empty model and
 * schemas, and the canonical invocation list shared with the client Remote
 * contribution (`src/wire.ts`).
 *
 * @module dsh-mcp-panel/typert
 */
/** Host Typert manifest (validated by `@deepseek-ai/dsh-typert-loader`). */
export declare const TYPERT: Readonly<{
    package: "dsh-mcp-panel";
    face: "host";
    schemas: readonly never[];
    invocations: readonly (Readonly<{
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
    model: Readonly<{
        services: readonly never[];
        events: readonly never[];
        objects: readonly never[];
    }>;
}>;
//# sourceMappingURL=typert.host.d.ts.map