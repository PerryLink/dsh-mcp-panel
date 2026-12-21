import { a as number, c as string, i as literal, l as union, n as array, o as object, r as boolean, s as record, t as _null, u as unknown } from "./schemas-DDd43kl6.js";
//#region src/wire.ts
/**
* The console's wire vocabulary: the snapshot types served over the
* `mcpPanel` Remote namespace, their zod v4 validation schema (the strict
* codec both Typert faces carry), and the invocation descriptors shared
* verbatim by the host `./typert` manifest (`src/typert.host.ts`) and the
* client Remote contribution (`src/client/remote.ts`). One canonical source
* for both faces keeps the host and client codecs from ever drifting apart.
*
* Values that could be large or heterogeneous (trial results) cross the wire
* as single bounded JSON strings; every scalar here has an explicit shape.
*
* @module dsh-mcp-panel/wire
*/
/** Strict wire schema for one manager OAuth authorization attempt. */
const MCP_AUTHORIZATION_VIEW_SCHEMA = object({
	id: string(),
	phase: union([
		literal("starting"),
		literal("waiting-browser"),
		literal("exchanging"),
		literal("committing"),
		literal("authorized"),
		literal("cancelled"),
		literal("failed")
	]),
	authorizationUrl: string().nullable(),
	lastError: string().nullable()
});
/** Strict wire schema for {@link McpPanelSnapshot} (zod v4, both Typert faces). */
const MCP_PANEL_SNAPSHOT_SCHEMA = object({
	observed: boolean(),
	patchFile: string().nullable(),
	refreshIntervalMs: number().int(),
	sources: object({
		manager: union([
			literal("service"),
			literal("loader"),
			literal("absent")
		]),
		managerReadable: boolean(),
		managerServerCount: number().int(),
		loaderServerCount: number().int()
	}),
	servers: array(object({
		serverName: string(),
		source: union([
			literal("manager"),
			literal("loader"),
			literal("registry")
		]),
		managerEntrySource: union([
			literal("config"),
			literal("server-row"),
			literal("registered"),
			_null()
		]),
		entryId: string(),
		transport: union([
			literal("stdio"),
			literal("streamable-http"),
			literal("unknown")
		]),
		target: string(),
		enabled: boolean(),
		configured: boolean(),
		fiberPhase: union([
			literal("pending"),
			literal("loading"),
			literal("active"),
			literal("failed"),
			literal("unloading"),
			_null()
		]),
		configuredNote: string().nullable(),
		toolCount: number().int(),
		tools: array(object({
			name: string(),
			description: string(),
			inputSchema: record(string(), unknown()).nullable(),
			outputSchema: record(string(), unknown()).nullable().optional(),
			schemaChars: number().int()
		})),
		phase: union([
			literal("connecting"),
			literal("connected"),
			literal("waiting"),
			literal("waiting-credentials"),
			literal("waiting-authorization"),
			literal("failed"),
			literal("disabled"),
			literal("exhausted"),
			literal("disposed"),
			literal("unknown")
		]),
		failure: union([
			literal("gave-up"),
			literal("reconnect-disabled"),
			literal("unclosed-generation"),
			literal("load"),
			literal("cleanup"),
			_null()
		]),
		waitingReason: union([
			literal("missing"),
			literal("expired"),
			literal("binding"),
			literal("rejected"),
			literal("scope"),
			_null()
		]),
		authorization: MCP_AUTHORIZATION_VIEW_SCHEMA.nullable(),
		history: array(object({
			at: number().int(),
			phase: union([
				literal("connecting"),
				literal("connected"),
				literal("waiting"),
				literal("waiting-credentials"),
				literal("waiting-authorization"),
				literal("failed"),
				literal("disabled"),
				literal("exhausted"),
				literal("disposed"),
				literal("unknown")
			]),
			detail: string().nullable()
		})),
		advertisedTools: array(string()).optional(),
		attempt: number().int(),
		maxAttempts: number().int(),
		delayMs: number().int().nullable(),
		reconnectCount: number().int(),
		lastError: string().nullable(),
		connectedAt: number().int().nullable(),
		observedAt: number().int().nullable(),
		probeState: union([
			literal("reachable"),
			literal("unreachable"),
			_null()
		]),
		probeCheckedAt: number().int().nullable(),
		statusSource: union([
			literal("manager"),
			literal("upstream-event"),
			literal("derived")
		]),
		config: object({
			serverName: string(),
			transport: union([
				literal("stdio"),
				literal("streamable-http"),
				literal("unknown")
			]),
			command: string().nullable(),
			args: array(string()),
			cwd: string().nullable(),
			url: string().nullable(),
			envKeys: array(string()),
			headerKeys: array(string()),
			toolCallTimeoutMs: number().int().nullable(),
			failOnStartupError: boolean().nullable(),
			startupTimeoutMs: number().int().nullable(),
			closeTimeoutMs: number().int().nullable(),
			reconnectEnabled: boolean().nullable(),
			reconnectMaxAttempts: number().int().nullable(),
			reconnectInitialDelayMs: number().int().nullable(),
			reconnectMaxDelayMs: number().int().nullable(),
			toolLoading: union([
				literal("eager"),
				literal("on-demand"),
				_null()
			]),
			oauth: object({
				credentialKey: string(),
				clientId: string().nullable(),
				scope: string().nullable(),
				requestTimeoutMs: number().int().nullable(),
				authorizationTimeoutMs: number().int().nullable()
			}).nullable()
		}).nullable(),
		diagnostics: array(object({
			code: string(),
			text: string()
		})),
		exitCode: number().int().nullable(),
		stderrTail: string().nullable()
	})),
	probes: array(object({
		id: string(),
		serverName: string(),
		status: union([
			literal("running"),
			literal("stopping"),
			literal("completed"),
			literal("killed"),
			literal("failed"),
			literal("unknown")
		]),
		startedAt: number().int(),
		finishedAt: number().int().nullable(),
		detail: string().nullable()
	})),
	capabilities: object({
		resources: object({ available: boolean() }),
		prompts: object({ available: boolean() })
	}),
	trial: object({
		enabled: boolean(),
		timeoutMs: number().int(),
		maxResultChars: number().int()
	}),
	writeEnabled: boolean(),
	catalog: array(object({
		id: string(),
		name: string(),
		description: string(),
		transport: union([literal("stdio"), literal("streamable-http")]),
		command: string().optional(),
		args: array(string()).optional(),
		url: string().optional(),
		envKeys: array(string()).optional(),
		headerKeys: array(string()).optional(),
		tags: array(string()).optional()
	}))
});
/**
* Dual-shape strict Typert codec, compatible with BOTH published codec
* generations: every published harness line (through `0.1.6-alpha.1`) reads
* `codec.schema` (a zod v4 instance), while current master reads
* `codec.create()` (a schema factory). Carrying both fields keeps the same
* built bundle working on either loader; each loader ignores the field it
* does not read.
*
* @param typeSymbol - generated type identity for diagnostics.
* @param schema - the zod v4 schema that validates the boundary value.
*/
function strictCodec(typeSymbol, schema) {
	return {
		mode: "strict",
		typeSymbol,
		schema,
		create: () => schema
	};
}
/**
* The `mcpPanel/status` invocation descriptor, shared verbatim by the host
* `TYPERT` manifest (`src/typert.host.ts`) and the client
* `TypertRemoteContribution` (`src/client/remote.ts`). Hand-written in the
* exact shape the Typert generator emits; validated by the typert loader and
* the client registry at mount time.
*/
const MCP_PANEL_STATUS_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/status",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "status",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([]),
	result: Object.freeze(strictCodec("dsh-mcp-panel/types#McpPanelSnapshot", MCP_PANEL_SNAPSHOT_SCHEMA)),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link ProbeStarted}. */
const PROBE_STARTED_SCHEMA = object({
	jobId: string(),
	note: string()
});
/**
* The `mcpPanel/probe` invocation descriptor: start a one-shot probe from the
* settings panel (same background-job mechanics as the `mcp_probe` tool).
*/
const MCP_PANEL_PROBE_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/probe",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "probe",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "serverName",
		wire: "serverName",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#ProbeRequestServerName", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#ProbeStarted", PROBE_STARTED_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link RestartResult}. */
const RESTART_RESULT_SCHEMA = object({ serverName: string() });
/** The `mcpPanel/restart` invocation descriptor: rebuild one manager-owned server. */
const MCP_PANEL_RESTART_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/restart",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "restart",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "serverName",
		wire: "serverName",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#RestartRequestServerName", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#RestartResult", RESTART_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link ManagerPreview}. */
const MANAGER_PREVIEW_SCHEMA = object({
	preview: string(),
	namespace: string(),
	revision: number().int(),
	token: string(),
	tokenExpiresAt: number().int()
});
/** Strict wire schema for {@link ManagerWriteResult}. */
const MANAGER_WRITE_RESULT_SCHEMA = object({
	namespace: string(),
	approvalPath: union([literal("harness-approval"), literal("unattended-write")]),
	note: string()
});
/** The `mcpPanel/previewManager` invocation descriptor: review one manager config operation. */
const MCP_PANEL_MANAGER_PREVIEW_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/previewManager",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "previewManager",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "opJson",
		wire: "opJson",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#ManagerOpJson", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#ManagerPreview", MANAGER_PREVIEW_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** The `mcpPanel/writeManager` invocation descriptor: apply one reviewed manager config operation. */
const MCP_PANEL_MANAGER_WRITE_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/writeManager",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "writeManager",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([
		Object.freeze({
			name: "opJson",
			wire: "opJson",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#ManagerOpJson", string())
		}),
		Object.freeze({
			name: "token",
			wire: "token",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#ManagerToken", string())
		}),
		Object.freeze({
			name: "revision",
			wire: "revision",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#ManagerRevision", number().int())
		}),
		Object.freeze({
			name: "sessionId",
			wire: "sessionId",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#ManagerSessionId", string()),
			acceptsUndefined: true
		})
	]),
	result: strictCodec("dsh-mcp-panel/types#ManagerWriteResult", MANAGER_WRITE_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link CredentialStoreResult}. */
const CREDENTIAL_STORE_RESULT_SCHEMA = object({ ref: string() });
/** The `mcpPanel/storeCredential` invocation descriptor. */
const MCP_PANEL_CREDENTIAL_STORE_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/storeCredential",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "storeCredential",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "ref",
		wire: "ref",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#CredentialRef", string())
	}), Object.freeze({
		name: "value",
		wire: "value",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#CredentialValue", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#CredentialStoreResult", CREDENTIAL_STORE_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link ServerActionResult}. */
const SERVER_ACTION_RESULT_SCHEMA = object({ serverName: string() });
/** The `mcpPanel/startAuthorization` invocation descriptor. */
const MCP_PANEL_AUTH_START_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/startAuthorization",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "startAuthorization",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "serverName",
		wire: "serverName",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#AuthServerName", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#AuthorizationStartResult", MCP_AUTHORIZATION_VIEW_SCHEMA.nullable()),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** The `mcpPanel/cancelAuthorization` invocation descriptor. */
const MCP_PANEL_AUTH_CANCEL_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/cancelAuthorization",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "cancelAuthorization",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "serverName",
		wire: "serverName",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#AuthCancelServerName", string())
	}), Object.freeze({
		name: "attemptId",
		wire: "attemptId",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#AuthAttemptId", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#AuthCancelResult", SERVER_ACTION_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** The `mcpPanel/signOut` invocation descriptor. */
const MCP_PANEL_AUTH_SIGNOUT_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/signOut",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "signOut",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "serverName",
		wire: "serverName",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#AuthSignOutServerName", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#AuthSignOutResult", SERVER_ACTION_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link PatchPreview}. */
const PATCH_PREVIEW_SCHEMA = object({
	fragment: string(),
	file: string().nullable(),
	ops: number().int(),
	token: string(),
	tokenExpiresAt: number().int()
});
/** The `mcpPanel/previewPatch` invocation descriptor: render one CRUD op. */
const MCP_PANEL_PREVIEW_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/previewPatch",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "previewPatch",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "opJson",
		wire: "opJson",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#PatchOpJson", string())
	})]),
	result: strictCodec("dsh-mcp-panel/types#PatchPreview", PATCH_PREVIEW_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link PatchWriteResult}. */
const PATCH_WRITE_RESULT_SCHEMA = object({
	file: string(),
	backupPath: string(),
	approvalPath: union([literal("harness-approval"), literal("unattended-write")]),
	bytes: number().int(),
	ops: number().int(),
	note: string()
});
/**
* The `mcpPanel/writePatch` invocation descriptor: token-bound, consent-gated
* append. The token parameter is required; the server never trusts a
* caller-declared confirmation flag.
*/
const MCP_PANEL_WRITE_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/writePatch",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "writePatch",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([
		Object.freeze({
			name: "opJson",
			wire: "opJson",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#PatchOpJson", string())
		}),
		Object.freeze({
			name: "token",
			wire: "token",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#PatchWriteToken", string())
		}),
		Object.freeze({
			name: "sessionId",
			wire: "sessionId",
			source: "json",
			codec: strictCodec("dsh-mcp-panel/types#PatchWriteSessionId", string()),
			acceptsUndefined: true
		})
	]),
	result: strictCodec("dsh-mcp-panel/types#PatchWriteResult", PATCH_WRITE_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link PatchOpenResult}. */
const PATCH_OPEN_RESULT_SCHEMA = object({ file: string() });
/** The `mcpPanel/openPatchFile` invocation descriptor: open the MCP config file. */
const MCP_PANEL_OPEN_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/openPatchFile",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "openPatchFile",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([]),
	result: strictCodec("dsh-mcp-panel/types#PatchOpenResult", PATCH_OPEN_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/** Strict wire schema for {@link McpTrialResultWire}. */
const MCP_TRIAL_RESULT_SCHEMA = object({
	callId: string(),
	isError: boolean(),
	truncated: boolean(),
	durationMs: number().int(),
	resultJson: string()
});
/** The `mcpPanel/callTool` invocation descriptor: official-pipeline trial call. */
const MCP_PANEL_CALLTOOL_DESCRIPTOR = Object.freeze({
	id: "dsh-mcp-panel#mcpPanel/callTool",
	service: "mcpPanel",
	namespace: "mcpPanel",
	method: "callTool",
	invocation: Object.freeze({ kind: "direct" }),
	parameters: Object.freeze([Object.freeze({
		name: "requestJson",
		wire: "requestJson",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#TrialRequestJson", string())
	}), Object.freeze({
		name: "sessionId",
		wire: "sessionId",
		source: "json",
		codec: strictCodec("dsh-mcp-panel/types#TrialSessionId", string()),
		acceptsUndefined: true
	})]),
	result: strictCodec("dsh-mcp-panel/types#McpTrialResultWire", MCP_TRIAL_RESULT_SCHEMA),
	sourceLocation: Object.freeze({
		file: "src/wire.ts",
		line: 1,
		column: 1
	})
});
/**
* The canonical invocation list both Typert faces register — the host
* manifest and the client contribution share these exact descriptor objects,
* so the two wire codecs can never drift apart.
*/
const MCP_PANEL_INVOCATIONS = Object.freeze([
	MCP_PANEL_STATUS_DESCRIPTOR,
	MCP_PANEL_PROBE_DESCRIPTOR,
	MCP_PANEL_RESTART_DESCRIPTOR,
	MCP_PANEL_MANAGER_PREVIEW_DESCRIPTOR,
	MCP_PANEL_MANAGER_WRITE_DESCRIPTOR,
	MCP_PANEL_AUTH_START_DESCRIPTOR,
	MCP_PANEL_AUTH_CANCEL_DESCRIPTOR,
	MCP_PANEL_AUTH_SIGNOUT_DESCRIPTOR,
	MCP_PANEL_CREDENTIAL_STORE_DESCRIPTOR,
	MCP_PANEL_PREVIEW_DESCRIPTOR,
	MCP_PANEL_WRITE_DESCRIPTOR,
	MCP_PANEL_OPEN_DESCRIPTOR,
	MCP_PANEL_CALLTOOL_DESCRIPTOR
]);
//#endregion
//#region src/typert.host.ts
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
const TYPERT = Object.freeze({
	package: "dsh-mcp-panel",
	face: "host",
	schemas: Object.freeze([]),
	invocations: MCP_PANEL_INVOCATIONS,
	model: Object.freeze({
		services: Object.freeze([]),
		events: Object.freeze([]),
		objects: Object.freeze([])
	})
});
//#endregion
export { TYPERT };
