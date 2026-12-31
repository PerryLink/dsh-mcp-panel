import { c as string } from "./schemas-DDd43kl6.js";
import z from "@deepseek-ai/schemastery";
import { execFile, spawn } from "node:child_process";
import { scrubbedParentEnv } from "@deepseek-ai/dsh-subprocess";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { RemoteError, TypertRemoteService, principalOf } from "@deepseek-ai/dsh-typert-protocol";
import { copyFile, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
//#region src/catalog.ts
/** Schema discriminator of the catalog document (version 1). */
const CATALOG_SCHEMA = "dsh-mcp-panel/catalog@v1";
/** The `serverName` contract the official client enforces (`[A-Za-z0-9_-]{1,32}`). */
const CATALOG_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/u;
/**
* The built-in recommended directory. Generic public MCP servers only — no
* credentials, no private endpoints. `envKeys` name the variables a user must
* supply (e.g. a GitHub token), never the values.
*/
const DEFAULT_CATALOG = Object.freeze([
	{
		id: "filesystem",
		name: "Filesystem",
		description: "Read and write files through a local filesystem MCP server.",
		transport: "stdio",
		command: "npx",
		args: ["-y", "@modelcontextprotocol/server-filesystem"],
		tags: ["files", "official"]
	},
	{
		id: "git",
		name: "Git",
		description: "Git repository operations (status, diff, log, branches).",
		transport: "stdio",
		command: "uvx",
		args: ["mcp-server-git"],
		tags: ["git", "vcs"]
	},
	{
		id: "github",
		name: "GitHub",
		description: "GitHub issues, PRs, repos, and search.",
		transport: "stdio",
		command: "npx",
		args: ["-y", "@modelcontextprotocol/server-github"],
		envKeys: ["GITHUB_PERSONAL_ACCESS_TOKEN"],
		tags: ["github", "official"]
	},
	{
		id: "fetch",
		name: "Fetch",
		description: "Fetch and convert web pages to Markdown.",
		transport: "stdio",
		command: "uvx",
		args: ["mcp-server-fetch"],
		tags: ["web", "official"]
	},
	{
		id: "playwright",
		name: "Playwright",
		description: "Browser automation and page interaction.",
		transport: "stdio",
		command: "npx",
		args: ["-y", "@playwright/mcp@latest"],
		tags: ["browser"]
	},
	{
		id: "sequential-thinking",
		name: "Sequential Thinking",
		description: "Structured, step-by-step reasoning.",
		transport: "stdio",
		command: "npx",
		args: ["-y", "@modelcontextprotocol/server-sequential-thinking"],
		tags: ["reasoning", "official"]
	},
	{
		id: "memory",
		name: "Memory",
		description: "A knowledge-graph memory store.",
		transport: "stdio",
		command: "npx",
		args: ["-y", "@modelcontextprotocol/server-memory"],
		tags: ["memory", "official"]
	}
]);
/**
* Merge the built-in directory with a user overlay: entries keyed by `id`;
* the user's entry REPLACES a built-in one with the same id, and appends when
* the id is new. Returns entries in first-seen order (built-in order first,
* then appended user entries).
* @param builtin - the shipped directory.
* @param user - the user overlay (append/override).
* @returns the merged directory.
*/
function mergeCatalog(builtin, user) {
	const order = [];
	const byId = /* @__PURE__ */ new Map();
	for (const entry of builtin) {
		if (!byId.has(entry.id)) order.push(entry.id);
		byId.set(entry.id, entry);
	}
	for (const entry of user) {
		if (!byId.has(entry.id)) order.push(entry.id);
		byId.set(entry.id, entry);
	}
	return order.map((id) => byId.get(id));
}
/**
* Validate a raw catalog entry (untrusted JSON from config). A legal entry has
* a slug id, a name, a description, a legal transport, and the transport's
* required field (`command` for stdio, `url` for streamable-http).
* @param value - the raw entry.
* @param index - its position in the overlay, for error messages.
* @returns issues (empty when valid).
*/
function catalogIssues(value, index) {
	const issues = [];
	const field = (name) => `catalog[${index}].${name}`;
	if (typeof value !== "object" || value === null || Array.isArray(value)) return [{
		field: `catalog[${index}]`,
		text: "catalog entry must be a JSON object"
	}];
	const entry = value;
	if (typeof entry["id"] !== "string" || !CATALOG_ID_PATTERN.test(entry["id"])) issues.push({
		field: field("id"),
		text: `id must match ${CATALOG_ID_PATTERN.source} and double as the serverName`
	});
	if (typeof entry["name"] !== "string" || entry["name"].trim() === "") issues.push({
		field: field("name"),
		text: "name must be a non-empty string"
	});
	if (typeof entry["description"] !== "string" || entry["description"].trim() === "") issues.push({
		field: field("description"),
		text: "description must be a non-empty string"
	});
	if (entry["transport"] !== "stdio" && entry["transport"] !== "streamable-http") issues.push({
		field: field("transport"),
		text: "transport must be \"stdio\" or \"streamable-http\""
	});
	if (entry["transport"] === "stdio" && (typeof entry["command"] !== "string" || entry["command"].trim() === "")) issues.push({
		field: field("command"),
		text: "stdio entries require a command"
	});
	if (entry["transport"] === "streamable-http") {
		const url = entry["url"];
		if (typeof url !== "string" || url === "") issues.push({
			field: field("url"),
			text: "streamable-http entries require a url"
		});
		else try {
			new URL(url);
		} catch {
			issues.push({
				field: field("url"),
				text: "url must be an absolute URL"
			});
		}
	}
	const checkKeys = (candidate, name) => {
		if (candidate === void 0) return;
		if (!Array.isArray(candidate) || candidate.some((key) => typeof key !== "string" || key.trim() === "")) issues.push({
			field: field(name),
			text: `${name} must be an array of non-empty strings`
		});
	};
	checkKeys(entry["args"], "args");
	checkKeys(entry["envKeys"], "envKeys");
	checkKeys(entry["headerKeys"], "headerKeys");
	checkKeys(entry["tags"], "tags");
	return issues;
}
/** Validate a whole overlay; returns the issues of every malformed entry. */
function catalogOverlayIssues(value) {
	if (value === void 0) return [];
	if (!Array.isArray(value)) return [{
		field: "catalog",
		text: "catalogEntries must be an array of entries"
	}];
	return value.flatMap((entry, index) => catalogIssues(entry, index));
}
/**
* Normalize one validated catalog entry into an editor `add` config input.
* The entry `id` becomes the `serverName`; env/header VALUES are never
* synthesized — only the recommended variable names are surfaced.
* @param entry - the catalog entry.
* @returns the config input ready for a one-click `add` patch.
*/
function catalogToConfigInput(entry) {
	return {
		serverName: entry.id,
		transport: entry.transport,
		...entry.transport === "stdio" && entry.command !== void 0 ? { command: entry.command } : {},
		...entry.transport === "stdio" && entry.args !== void 0 && entry.args.length > 0 ? { args: [...entry.args] } : {},
		...entry.transport === "streamable-http" && entry.url !== void 0 ? { url: entry.url } : {}
	};
}
//#endregion
//#region src/config.ts
/**
* Plugin configuration and its explicit resolve step. `resolveConfig` re-judges
* every default and bound so programmatic construction that bypasses
* Schemastery normalization still fails loud instead of running with hidden
* defaults (the explicit-resolve contract).
*
* @module dsh-mcp-panel/config
*/
/** Default per-probe timeout in milliseconds. */
const DEFAULT_PROBE_TIMEOUT_MS = 1e4;
/** Ceiling for a single probe timeout: a probe is a one-shot HTTP call. */
const MAX_PROBE_TIMEOUT_MS = 3e5;
/** Ceiling on the suggested panel refresh interval (1 hour). */
const MAX_REFRESH_INTERVAL_MS = 36e5;
/** Default panel-side deadline for one trial tool call (ms). */
const DEFAULT_TRIAL_TIMEOUT_MS = 12e4;
/** Ceiling for one trial call: the tool may block on a remote server. */
const MAX_TRIAL_TIMEOUT_MS = 6e5;
/** Default cap on the trial result payload (chars of the JSON projection). */
const DEFAULT_TRIAL_MAX_RESULT_CHARS = 6e4;
/** Ceiling on the trial result payload. */
const MAX_TRIAL_RESULT_CHARS = 5e5;
/** Schemastery schema for loader-validated configuration. */
const Config = z.object({
	probeEnabled: z.boolean().default(true),
	probeTimeoutMs: z.number().min(1).max(MAX_PROBE_TIMEOUT_MS).default(DEFAULT_PROBE_TIMEOUT_MS),
	maxProbes: z.number().min(1).max(100).default(10),
	refreshIntervalMs: z.number().min(0).max(MAX_REFRESH_INTERVAL_MS).default(0),
	outputLanguage: z.union([
		"en",
		"zh",
		"es",
		"pt",
		"hi"
	]).default("en"),
	passiveProbeEnabled: z.boolean().default(false),
	passiveProbeIntervalMs: z.number().min(1e3).max(MAX_REFRESH_INTERVAL_MS).default(6e4),
	trialEnabled: z.boolean().default(true),
	trialTimeoutMs: z.number().min(1).max(MAX_TRIAL_TIMEOUT_MS).default(DEFAULT_TRIAL_TIMEOUT_MS),
	trialMaxResultChars: z.number().min(1e3).max(MAX_TRIAL_RESULT_CHARS).default(DEFAULT_TRIAL_MAX_RESULT_CHARS),
	writeEnabled: z.boolean().default(false),
	allowUnattendedWrites: z.boolean().default(false),
	writeVerifyEnabled: z.boolean().default(true),
	writeVerifyTimeoutMs: z.number().min(100).max(3e4).default(3e3),
	backupCount: z.number().min(1).max(50).default(5),
	catalogEntries: z.array(z.any()).default([])
});
/**
* Resolve raw config to the runtime policy, re-validating defaults and bounds.
*
* @param config - raw loader config; `undefined` for a bare row.
* @returns the frozen resolved config.
*/
function resolveConfig(config) {
	const probeEnabled = config?.probeEnabled ?? true;
	if (typeof probeEnabled !== "boolean") throw new TypeError("dsh-mcp-panel: config.probeEnabled must be a boolean");
	const probeTimeoutMs = config?.probeTimeoutMs ?? 1e4;
	if (!Number.isFinite(probeTimeoutMs) || probeTimeoutMs < 1 || probeTimeoutMs > 3e5) throw new Error(`dsh-mcp-panel: config.probeTimeoutMs must be a finite number between 1 and ${MAX_PROBE_TIMEOUT_MS}`);
	const maxProbes = config?.maxProbes ?? 10;
	if (!Number.isInteger(maxProbes) || maxProbes < 1 || maxProbes > 100) throw new Error("dsh-mcp-panel: config.maxProbes must be an integer between 1 and 100");
	const refreshIntervalMs = config?.refreshIntervalMs ?? 0;
	if (!Number.isFinite(refreshIntervalMs) || refreshIntervalMs < 0 || refreshIntervalMs > 36e5) throw new Error(`dsh-mcp-panel: config.refreshIntervalMs must be a finite number between 0 and ${MAX_REFRESH_INTERVAL_MS}`);
	const outputLanguage = config?.outputLanguage ?? "en";
	if (outputLanguage !== "en" && outputLanguage !== "zh" && outputLanguage !== "es" && outputLanguage !== "pt" && outputLanguage !== "hi") throw new Error(`dsh-mcp-panel: config.outputLanguage must be one of "en", "zh", "es", "pt", "hi", got ${JSON.stringify(outputLanguage)}`);
	const passiveProbeEnabled = config?.passiveProbeEnabled ?? false;
	if (typeof passiveProbeEnabled !== "boolean") throw new TypeError("dsh-mcp-panel: config.passiveProbeEnabled must be a boolean");
	const passiveProbeIntervalMs = config?.passiveProbeIntervalMs ?? 6e4;
	if (!Number.isFinite(passiveProbeIntervalMs) || passiveProbeIntervalMs < 1e3 || passiveProbeIntervalMs > 36e5) throw new Error(`dsh-mcp-panel: config.passiveProbeIntervalMs must be a finite number between 1000 and ${MAX_REFRESH_INTERVAL_MS}`);
	const trialEnabled = config?.trialEnabled ?? true;
	if (typeof trialEnabled !== "boolean") throw new TypeError("dsh-mcp-panel: config.trialEnabled must be a boolean");
	const trialTimeoutMs = config?.trialTimeoutMs ?? 12e4;
	if (!Number.isFinite(trialTimeoutMs) || trialTimeoutMs < 1 || trialTimeoutMs > 6e5) throw new Error(`dsh-mcp-panel: config.trialTimeoutMs must be a finite number between 1 and ${MAX_TRIAL_TIMEOUT_MS}`);
	const trialMaxResultChars = config?.trialMaxResultChars ?? 6e4;
	if (!Number.isInteger(trialMaxResultChars) || trialMaxResultChars < 1e3 || trialMaxResultChars > 5e5) throw new Error(`dsh-mcp-panel: config.trialMaxResultChars must be an integer between 1000 and ${MAX_TRIAL_RESULT_CHARS}`);
	const writeEnabled = config?.writeEnabled ?? false;
	if (typeof writeEnabled !== "boolean") throw new TypeError("dsh-mcp-panel: config.writeEnabled must be a boolean");
	const allowUnattendedWrites = config?.allowUnattendedWrites ?? false;
	if (typeof allowUnattendedWrites !== "boolean") throw new TypeError("dsh-mcp-panel: config.allowUnattendedWrites must be a boolean");
	const writeVerifyEnabled = config?.writeVerifyEnabled ?? true;
	if (typeof writeVerifyEnabled !== "boolean") throw new TypeError("dsh-mcp-panel: config.writeVerifyEnabled must be a boolean");
	const writeVerifyTimeoutMs = config?.writeVerifyTimeoutMs ?? 3e3;
	if (!Number.isInteger(writeVerifyTimeoutMs) || writeVerifyTimeoutMs < 100 || writeVerifyTimeoutMs > 3e4) throw new Error("dsh-mcp-panel: config.writeVerifyTimeoutMs must be an integer between 100 and 30000");
	const backupCount = config?.backupCount ?? 5;
	if (!Number.isInteger(backupCount) || backupCount < 1 || backupCount > 50) throw new Error(`dsh-mcp-panel: config.backupCount must be an integer between 1 and 50`);
	const catalogOverlay = config?.catalogEntries ?? [];
	const catalogIssues = catalogOverlayIssues(catalogOverlay);
	if (catalogIssues.length > 0) throw new Error(`dsh-mcp-panel: config.catalogEntries invalid — ${catalogIssues.map((issue) => `${issue.field}: ${issue.text}`).join(" ")}`);
	return Object.freeze({
		probeEnabled,
		probeTimeoutMs,
		maxProbes,
		refreshIntervalMs,
		outputLanguage,
		passiveProbeEnabled,
		passiveProbeIntervalMs,
		trialEnabled,
		trialTimeoutMs,
		trialMaxResultChars,
		writeEnabled,
		allowUnattendedWrites,
		writeVerifyEnabled,
		writeVerifyTimeoutMs,
		backupCount,
		catalogEntries: catalogOverlay
	});
}
//#endregion
//#region src/command.ts
/** Placeholder for fields the panel cannot observe yet. */
const UNKNOWN = "—";
/** English output dictionary (default). */
const EN_MESSAGES = {
	enabled: "enabled",
	disabled: "disabled",
	unconfigured: "unconfigured",
	managed: "mcp-manager",
	status: "status",
	reconnects: "reconnects",
	lastError: "last error",
	retryIn: "retry in",
	cordisFiberFailed: "cordis fiber: failed",
	tools: "tools",
	serversHeader: (count) => `MCP servers (${count}):`,
	noServers: "No MCP servers configured (no @deepseek-ai/dsh-mcp-manager servers and no @deepseek-ai/dsh-mcp-client rows in this profile).",
	noteNoSeam: "Note: connection status/reconnect counts are not observable yet — @deepseek-ai/dsh-mcp-client exposes no status seam.",
	noteProposal: "Upstream proposal: docs/upstream-proposal.md (deepseek-harness). Row facts above are derived from config and the tool registry.",
	noTools: (server) => `No tools registered for "${server}" (server down, sync failed, or reconnect budget exhausted).`,
	toolsHeader: (server, count) => `Tools of "${server}" (${count}, model-visible public names):`,
	noDescription: "(no description)",
	patchIntro: (action, server, entryId, patchFile) => `To ${action} "${server}" (entry ${entryId}), add this line to the profile patch layer${patchFile === null ? "" : ` (${patchFile})`}:`,
	patchNoRuntimeToggle: "@deepseek-ai/dsh-mcp-client has no runtime toggle; the Loader applies the patch on reload.",
	patchReloadPath: "The web surface hot-reloads cordis.patch.yml edits; other surfaces restart. This command never edits your config.",
	noPatchForLeftover: (server) => `"${server}" is not a configured server — its tools come from another plugin's mcp__ namespace, so there is no row to disable or enable.`,
	noPatchForManager: (server) => `"${server}" is owned by @deepseek-ai/dsh-mcp-manager, so this command has no profile patch for it — edit it in the host MCP settings.`,
	usage: "Usage: /mcp | /mcp <server> | /mcp <server> tools | /mcp <server> call <tool> [json-arguments] | /mcp <server> health | /mcp <server> disable | /mcp <server> enable | /mcp <server> probe | /mcp <server> restart",
	hint: "[server] [tools|call|health|disable|enable|probe|restart]",
	probeStarted: (server, jobId) => `Probe started for "${server}" (background job ${jobId}). Read the result in the MCP panel: Plugins → MCP.`,
	unknownServer: (server, known) => `Unknown MCP server "${server}" (configured: ${known === "" ? "none" : known})`,
	healthHeader: (server) => `Health of "${server}":`,
	healthNone: "No specific suggestions — the observable facts show no known failure pattern.",
	healthPending: "exit code / stderr tail: pending upstream support (the official client does not expose process diagnostics yet).",
	suggestions: "Suggestions:",
	callUsage: "Usage: /mcp <server> call <tool> [json-arguments]",
	callResult: (tool, callId, ms, outcome) => `Trial call ${tool} through the official tool pipeline (${callId}, ${ms}ms): ${outcome}.`,
	restartDone: (server) => `Restarted "${server}" through @deepseek-ai/dsh-mcp-manager.`
};
/** Every output dictionary indexed by the configured language. */
const MESSAGES = {
	en: EN_MESSAGES,
	zh: {
		enabled: "已启用",
		disabled: "已停用",
		unconfigured: "未配置",
		managed: "mcp-manager",
		status: "状态",
		reconnects: "重连",
		lastError: "最近错误",
		retryIn: "重试等待",
		cordisFiberFailed: "cordis fiber: 失败",
		tools: "工具",
		serversHeader: (count) => `MCP 服务器（${count} 个）：`,
		noServers: "此 profile 未配置 MCP 服务器（既没有 @deepseek-ai/dsh-mcp-manager 服务器，也没有 @deepseek-ai/dsh-mcp-client 行）。",
		noteNoSeam: "说明：连接状态/重连计数尚不可观测——@deepseek-ai/dsh-mcp-client 未暴露状态 seam。",
		noteProposal: "上游提案：docs/upstream-proposal.md（deepseek-harness）。以上行数据来自配置与工具注册表。",
		noTools: (server) => `"${server}" 未注册任何工具（服务器宕机、同步失败或重连预算耗尽）。`,
		toolsHeader: (server, count) => `"${server}" 的工具（${count} 个，模型可见公开名）：`,
		noDescription: "（无描述）",
		patchIntro: (action, server, entryId, patchFile) => {
			return `要${action === "disable" ? "停用" : "启用"} "${server}"（条目 ${entryId}），把下面这行加到 profile patch 层${patchFile === null ? "" : `（${patchFile}）`}：`;
		},
		patchNoRuntimeToggle: "@deepseek-ai/dsh-mcp-client 没有运行时开关；Loader 在重载时应用该 patch。",
		patchReloadPath: "web 面板会热重载 cordis.patch.yml 的修改；其他面板重启生效。本命令绝不修改你的配置。",
		noPatchForLeftover: (server) => `"${server}" 不是已配置的服务器——其工具来自其他插件的 mcp__ 命名空间，没有可停用/启用的条目。`,
		noPatchForManager: (server) => `"${server}" 由 @deepseek-ai/dsh-mcp-manager 管理，本命令无法为它生成 profile patch——请在宿主的 MCP 设置中修改。`,
		usage: "用法：/mcp | /mcp <server> | /mcp <server> tools | /mcp <server> call <tool> [json-参数] | /mcp <server> health | /mcp <server> disable | /mcp <server> enable | /mcp <server> probe | /mcp <server> restart",
		hint: "[server] [tools|call|health|disable|enable|probe|restart]",
		probeStarted: (server, jobId) => `已对 "${server}" 启动探测（后台任务 ${jobId}）。结果仅面板可见：插件 → MCP。`,
		unknownServer: (server, known) => `未知 MCP 服务器 "${server}"（已配置：${known === "" ? "无" : known}）`,
		healthHeader: (server) => `"${server}" 健康检查：`,
		healthNone: "没有具体建议——可观测事实中未发现已知故障模式。",
		healthPending: "进程退出码 / stderr 尾部：待官方支持（官方 client 尚未暴露进程诊断）。",
		suggestions: "建议：",
		callUsage: "用法：/mcp <server> call <tool> [json-参数]",
		callResult: (tool, callId, ms, outcome) => `试用调用 ${tool}（官方工具管线，${callId}，${ms}ms）：${outcome}。`,
		restartDone: (server) => `已通过 @deepseek-ai/dsh-mcp-manager 重启 "${server}"。`
	},
	es: {
		enabled: "habilitado",
		disabled: "deshabilitado",
		unconfigured: "sin configurar",
		managed: "mcp-manager",
		status: "estado",
		reconnects: "reconexiones",
		lastError: "último error",
		retryIn: "reintento en",
		cordisFiberFailed: "cordis fiber: falló",
		tools: "herramientas",
		serversHeader: (count) => `Servidores MCP (${count}):`,
		noServers: "No hay servidores MCP configurados (ni servidores de @deepseek-ai/dsh-mcp-manager ni filas de @deepseek-ai/dsh-mcp-client en este perfil).",
		noteNoSeam: "Nota: el estado de conexión y los conteos de reconexión aún no son observables — @deepseek-ai/dsh-mcp-client no expone una costura de estado.",
		noteProposal: "Propuesta upstream: docs/upstream-proposal.md (deepseek-harness). Los datos de arriba derivan de la configuración y del registro de herramientas.",
		noTools: (server) => `Sin herramientas registradas para "${server}" (servidor caído, sincronización fallida o presupuesto de reconexión agotado).`,
		toolsHeader: (server, count) => `Herramientas de "${server}" (${count}, nombres públicos visibles al modelo):`,
		noDescription: "(sin descripción)",
		patchIntro: (action, server, entryId, patchFile) => {
			return `Para ${action === "disable" ? "deshabilitar" : "habilitar"} "${server}" (entrada ${entryId}), añade esta línea a la capa de parches del perfil${patchFile === null ? "" : ` (${patchFile})`}:`;
		},
		patchNoRuntimeToggle: "@deepseek-ai/dsh-mcp-client no tiene conmutador en tiempo de ejecución; el Loader aplica el parche al recargar.",
		patchReloadPath: "La superficie web recarga en caliente los cambios de cordis.patch.yml; otras superficies se reinician. Este comando nunca edita tu configuración.",
		noPatchForLeftover: (server) => `"${server}" no es un servidor configurado — sus herramientas provienen del espacio mcp__ de otro plugin, así que no hay fila que deshabilitar o habilitar.`,
		noPatchForManager: (server) => `"${server}" pertenece a @deepseek-ai/dsh-mcp-manager, así que este comando no puede generar un parche de perfil para él — edítalo en los ajustes MCP del host.`,
		usage: "Uso: /mcp | /mcp <server> | /mcp <server> tools | /mcp <server> call <tool> [json-argumentos] | /mcp <server> health | /mcp <server> disable | /mcp <server> enable | /mcp <server> probe | /mcp <server> restart",
		hint: "[server] [tools|call|health|disable|enable|probe|restart]",
		probeStarted: (server, jobId) => `Sonda iniciada para "${server}" (tarea en segundo plano ${jobId}). Lee el resultado en el panel MCP: Plugins → MCP.`,
		unknownServer: (server, known) => `Servidor MCP desconocido "${server}" (configurados: ${known === "" ? "ninguno" : known})`,
		healthHeader: (server) => `Salud de "${server}":`,
		healthNone: "Sin sugerencias específicas: los hechos observables no muestran ningún patrón de fallo conocido.",
		healthPending: "código de salida / final de stderr: pendiente de soporte upstream (el cliente oficial aún no expone diagnósticos de proceso).",
		suggestions: "Sugerencias:",
		callUsage: "Uso: /mcp <server> call <tool> [json-argumentos]",
		callResult: (tool, callId, ms, outcome) => `Llamada de prueba ${tool} por el pipeline oficial de herramientas (${callId}, ${ms}ms): ${outcome}.`,
		restartDone: (server) => `"${server}" se reinició mediante @deepseek-ai/dsh-mcp-manager.`
	},
	pt: {
		enabled: "habilitado",
		disabled: "desabilitado",
		unconfigured: "não configurado",
		managed: "mcp-manager",
		status: "status",
		reconnects: "reconexões",
		lastError: "último erro",
		retryIn: "nova tentativa em",
		cordisFiberFailed: "cordis fiber: falhou",
		tools: "ferramentas",
		serversHeader: (count) => `Servidores MCP (${count}):`,
		noServers: "Nenhum servidor MCP configurado (nenhum servidor do @deepseek-ai/dsh-mcp-manager e nenhuma linha do @deepseek-ai/dsh-mcp-client neste perfil).",
		noteNoSeam: "Nota: o status de conexão e as contagens de reconexão ainda não são observáveis — @deepseek-ai/dsh-mcp-client não expõe uma costura de status.",
		noteProposal: "Proposta upstream: docs/upstream-proposal.md (deepseek-harness). Os fatos acima derivam da configuração e do registro de ferramentas.",
		noTools: (server) => `Nenhuma ferramenta registrada para "${server}" (servidor fora do ar, sincronização falhou ou orçamento de reconexão esgotado).`,
		toolsHeader: (server, count) => `Ferramentas de "${server}" (${count}, nomes públicos visíveis ao modelo):`,
		noDescription: "(sem descrição)",
		patchIntro: (action, server, entryId, patchFile) => {
			return `Para ${action === "disable" ? "desabilitar" : "habilitar"} "${server}" (entrada ${entryId}), adicione esta linha à camada de patches do perfil${patchFile === null ? "" : ` (${patchFile})`}:`;
		},
		patchNoRuntimeToggle: "@deepseek-ai/dsh-mcp-client não tem alternância em tempo de execução; o Loader aplica o patch ao recarregar.",
		patchReloadPath: "A superfície web recarrega em quente as edições de cordis.patch.yml; outras superfícies reiniciam. Este comando nunca edita sua configuração.",
		noPatchForLeftover: (server) => `"${server}" não é um servidor configurado — suas ferramentas vêm do namespace mcp__ de outro plugin, então não há linha para desabilitar ou habilitar.`,
		noPatchForManager: (server) => `"${server}" pertence ao @deepseek-ai/dsh-mcp-manager, então este comando não gera patch de perfil para ele — edite-o nas configurações MCP do host.`,
		usage: "Uso: /mcp | /mcp <server> | /mcp <server> tools | /mcp <server> call <tool> [json-argumentos] | /mcp <server> health | /mcp <server> disable | /mcp <server> enable | /mcp <server> probe | /mcp <server> restart",
		hint: "[server] [tools|call|health|disable|enable|probe|restart]",
		probeStarted: (server, jobId) => `Sonda iniciada para "${server}" (tarefa em segundo plano ${jobId}). Leia o resultado no painel MCP: Plugins → MCP.`,
		unknownServer: (server, known) => `Servidor MCP desconhecido "${server}" (configurados: ${known === "" ? "nenhum" : known})`,
		healthHeader: (server) => `Saúde de "${server}":`,
		healthNone: "Sem sugestões específicas — os fatos observáveis não mostram nenhum padrão de falha conhecido.",
		healthPending: "código de saída / fim do stderr: aguardando suporte upstream (o cliente oficial ainda não expõe diagnósticos de processo).",
		suggestions: "Sugestões:",
		callUsage: "Uso: /mcp <server> call <tool> [json-argumentos]",
		callResult: (tool, callId, ms, outcome) => `Chamada de teste ${tool} pelo pipeline oficial de ferramentas (${callId}, ${ms}ms): ${outcome}.`,
		restartDone: (server) => `"${server}" foi reiniciado via @deepseek-ai/dsh-mcp-manager.`
	},
	hi: {
		enabled: "सक्षम",
		disabled: "अक्षम",
		unconfigured: "अकॉन्फ़िगर",
		managed: "mcp-manager",
		status: "स्थिति",
		reconnects: "रीकनेक्ट",
		lastError: "अंतिम त्रुटि",
		retryIn: "पुनः प्रयास",
		cordisFiberFailed: "cordis fiber: विफल",
		tools: "टूल",
		serversHeader: (count) => `MCP सर्वर (${count}):`,
		noServers: "कोई MCP सर्वर कॉन्फ़िगर नहीं (इस प्रोफ़ाइल में न @deepseek-ai/dsh-mcp-manager सर्वर, न @deepseek-ai/dsh-mcp-client पंक्तियाँ)।",
		noteNoSeam: "नोट: कनेक्शन स्थिति/रीकनेक्ट गणना अभी देखने योग्य नहीं — @deepseek-ai/dsh-mcp-client कोई स्थिति सीम उजागर नहीं करता।",
		noteProposal: "अपस्ट्रीम प्रस्ताव: docs/upstream-proposal.md (deepseek-harness)। ऊपर के तथ्य कॉन्फ़िगरेशन और टूल रजिस्ट्री से प्राप्त हैं।",
		noTools: (server) => `"${server}" के लिए कोई टूल पंजीकृत नहीं (सर्वर डाउन, सिंक विफल या रीकनेक्ट बजट समाप्त)।`,
		toolsHeader: (server, count) => `"${server}" के टूल (${count}, मॉडल-दृश्य सार्वजनिक नाम):`,
		noDescription: "(कोई विवरण नहीं)",
		patchIntro: (action, server, entryId, patchFile) => {
			return `"${server}" (एंट्री ${entryId}) को ${action === "disable" ? "अक्षम" : "सक्षम"} करने के लिए प्रोफ़ाइल पैच परत${patchFile === null ? "" : ` (${patchFile})`} में यह पंक्ति जोड़ें:`;
		},
		patchNoRuntimeToggle: "@deepseek-ai/dsh-mcp-client के पास रनटाइम टॉगल नहीं है; Loader रीलोड पर पैच लागू करता है।",
		patchReloadPath: "वेब सतह cordis.patch.yml के बदलाव हॉट-रीलोड करती है; अन्य सतहें रीस्टार्ट करें। यह कमांड आपका कॉन्फ़िगरेशन कभी नहीं बदलती।",
		noPatchForLeftover: (server) => `"${server}" कॉन्फ़िगर किया गया सर्वर नहीं है — इसके टूल दूसरे प्लगइन के mcp__ नेमस्पेस से आते हैं, इसलिए अक्षम/सक्षम करने के लिए कोई पंक्ति नहीं है।`,
		noPatchForManager: (server) => `"${server}" @deepseek-ai/dsh-mcp-manager के स्वामित्व में है, इसलिए यह कमांड इसके लिए profile patch नहीं बना सकता — इसे host की MCP settings में बदलें।`,
		usage: "उपयोग: /mcp | /mcp <server> | /mcp <server> tools | /mcp <server> call <tool> [json-तर्क] | /mcp <server> health | /mcp <server> disable | /mcp <server> enable | /mcp <server> probe | /mcp <server> restart",
		hint: "[server] [tools|call|health|disable|enable|probe|restart]",
		probeStarted: (server, jobId) => `"${server}" के लिए प्रोब शुरू (बैकग्राउंड जॉब ${jobId})। परिणाम MCP पैनल में पढ़ें: प्लगइन्स → MCP।`,
		unknownServer: (server, known) => `अज्ञात MCP सर्वर "${server}" (कॉन्फ़िगर: ${known === "" ? "कोई नहीं" : known})`,
		healthHeader: (server) => `"${server}" की सेहत:`,
		healthNone: "कोई विशेष सुझाव नहीं — देखने योग्य तथ्यों में कोई ज्ञात विफलता पैटर्न नहीं है।",
		healthPending: "एग्ज़िट कोड / stderr का अंत: अपस्ट्रीम समर्थन की प्रतीक्षा में (आधिकारिक क्लाइंट अभी प्रोसेस डायग्नोस्टिक्स उजागर नहीं करता)।",
		suggestions: "सुझाव:",
		callUsage: "उपयोग: /mcp <server> call <tool> [json-तर्क]",
		callResult: (tool, callId, ms, outcome) => `आधिकारिक टूल पाइपलाइन से परीक्षण कॉल ${tool} (${callId}, ${ms}ms): ${outcome}।`,
		restartDone: (server) => `"${server}" को @deepseek-ai/dsh-mcp-manager के माध्यम से पुनः आरंभ किया गया।`
	}
};
/** One-line count of the reconnection attempts observed this process. */
function reconnectText(view) {
	return view.reconnectCount < 0 ? UNKNOWN : String(view.reconnectCount);
}
/** One-line recent-error summary. */
function lastErrorText(view) {
	return view.lastError ?? UNKNOWN;
}
/** Human status phrase with its provenance. */
function statusText(view) {
	return `${view.phase === "unknown" ? "unknown" : view.phase} (source: ${view.statusSource})`;
}
/**
* Render one server row: `name [entryId] transport target | N tools | …`.
*
* @param view - the assembled server view.
* @param messages - the output dictionary.
* @returns the single display line.
*/
function renderServer(view, messages = EN_MESSAGES) {
	const state = view.source === "registry" ? messages.unconfigured : view.enabled ? messages.enabled : messages.disabled;
	const origin = view.source === "manager" ? messages.managed : view.entryId;
	const details = [
		`${messages.status}: ${statusText(view)}`,
		`${messages.reconnects}: ${reconnectText(view)}`,
		`${messages.lastError}: ${lastErrorText(view)}`
	];
	if (view.fiberPhase === "failed") details.push(messages.cordisFiberFailed);
	if (view.delayMs !== null) details.push(`${messages.retryIn} ${view.delayMs}ms`);
	return `- ${view.serverName} [${origin}] ${view.transport} ${view.target} | ${view.toolCount} ${messages.tools} | ${state} | ${details.join(" | ")}`;
}
/**
* Render the no-argument listing.
*
* @param snapshot - the current snapshot.
* @param messages - the output dictionary.
* @returns the full listing text.
*/
function renderList(snapshot, messages = EN_MESSAGES) {
	if (snapshot.servers.length === 0) return messages.noServers;
	const lines = [messages.serversHeader(snapshot.servers.length)];
	for (const view of snapshot.servers) lines.push(renderServer(view, messages));
	if (!snapshot.observed) lines.push(messages.noteNoSeam, messages.noteProposal);
	return lines.join("\n");
}
/**
* Render the tool list for one server.
*
* @param view - the assembled server view.
* @param messages - the output dictionary.
* @returns the tool listing text.
*/
function renderTools(view, messages = EN_MESSAGES) {
	if (view.tools.length === 0) return messages.noTools(view.serverName);
	const lines = [messages.toolsHeader(view.serverName, view.tools.length)];
	for (const tool of view.tools) {
		const description = tool.description.trim() === "" ? messages.noDescription : tool.description;
		lines.push(`- ${tool.name} — ${description}`);
	}
	return lines.join("\n");
}
/**
* Render the controlled enable/disable patch suggestion. Reads only; the user
* applies the line themselves. The web surface hot-reloads the profile patch
* layer; other surfaces apply it on restart.
*
* @param view - the assembled server view.
* @param action - which direction the suggestion flips.
* @param patchFile - absolute profile patch-layer path, or null when unknown.
* @param messages - the output dictionary.
* @returns the suggestion text.
*/
function renderPatchSuggestion(view, action, patchFile, messages = EN_MESSAGES) {
	const disabled = action === "disable";
	const patch = [
		`- id: ${view.entryId}`,
		`  name: '@deepseek-ai/dsh-mcp-client'`,
		`  disabled: ${disabled}`
	].join("\n");
	return [
		messages.patchIntro(action, view.serverName, view.entryId, patchFile),
		"",
		patch,
		"",
		messages.patchNoRuntimeToggle,
		messages.patchReloadPath
	].join("\n");
}
/**
* Parse the free-form command input. For `call`, the tool name and the raw
* JSON-argument remainder are captured verbatim (arguments may contain
* whitespace), so the official pipeline receives exactly what the user wrote.
*
* @param rawInput - text after `/mcp`, including leading whitespace.
* @returns the parsed intent; malformed input becomes `usage`.
*/
function parseMcpArgs(rawInput) {
	const trimmed = rawInput.trim();
	const tokens = trimmed.split(/\s+/u).filter((token) => token !== "");
	if (tokens.length === 0) return { kind: "list" };
	const server = tokens[0];
	const action = tokens[1];
	if (action === void 0) return {
		kind: "server",
		server: server ?? "",
		action: "detail"
	};
	if (tokens.length !== 2) {
		if (action === "call") {
			const match = /^(\S+)\s+call\s+(\S+)\s*(.*)$/su.exec(trimmed);
			if (match === null || match[2] === void 0) return { kind: "usage" };
			return {
				kind: "server",
				server: match[1] ?? "",
				action: "call",
				tool: match[2],
				argsJson: (match[3] ?? "").trim()
			};
		}
		return { kind: "usage" };
	}
	if (action === "tools" || action === "disable" || action === "enable" || action === "probe" || action === "health" || action === "restart") return {
		kind: "server",
		server: server ?? "",
		action
	};
	return { kind: "usage" };
}
/** Character cap on the model-readable rendering of one trial result. */
const TRIAL_RENDER_CAP = 4e3;
/** Pretty JSON for the command output; unparseable (truncated) text renders raw. */
function prettyJson(json) {
	try {
		return JSON.stringify(JSON.parse(json), null, 2);
	} catch {
		return json;
	}
}
/** Render one trial result for model-readable command output (capped). */
function renderTrialCall(tool, result, messages = EN_MESSAGES) {
	const outcome = result.isError ? "error" : "ok";
	const header = messages.callResult(tool, result.callId, result.durationMs, outcome);
	const body = prettyJson(result.resultJson);
	return `${header}\n${body.length > TRIAL_RENDER_CAP ? `${body.slice(0, TRIAL_RENDER_CAP)}… [truncated for display]` : body}`;
}
/** Render the health diagnostics block for one server. */
function renderHealth(view, messages = EN_MESSAGES) {
	const lines = [
		messages.healthHeader(view.serverName),
		renderServer(view, messages),
		""
	];
	if (view.exitCode !== null) lines.push(`exit code: ${view.exitCode}`);
	if (view.stderrTail !== null) lines.push(`stderr tail: ${view.stderrTail}`);
	if (view.exitCode === null && view.stderrTail === null) lines.push(messages.healthPending);
	if (view.diagnostics.length === 0) lines.push(messages.healthNone);
	else {
		lines.push(messages.suggestions);
		for (const diagnostic of view.diagnostics) lines.push(`- ${diagnostic.text} (${diagnostic.code})`);
	}
	return lines.join("\n");
}
/**
* Build the `/mcp` command definition over one service instance.
*
* @param service - the panel service supplying snapshots and console actions.
* @param language - output language for the rendered text.
* @returns the registration-ready definition.
*/
function mcpCommand(service, language = "en") {
	const messages = MESSAGES[language] ?? EN_MESSAGES;
	return {
		name: "mcp",
		description: "Show MCP server status, tools, health diagnostics, and enable/disable patch suggestions; trial-call a tool through the official pipeline",
		input: { hint: messages.hint },
		handler: ({ rawInput, agent }) => {
			const parsed = parseMcpArgs(rawInput);
			if (parsed.kind === "usage") return {
				kind: "error",
				text: messages.usage
			};
			const snapshot = service.status();
			if (parsed.kind === "list") return {
				kind: "success",
				text: renderList(snapshot, messages)
			};
			const view = snapshot.servers.find((candidate) => candidate.serverName === parsed.server);
			if (view === void 0) {
				const known = snapshot.servers.map((candidate) => candidate.serverName).join(", ");
				return {
					kind: "error",
					text: messages.unknownServer(parsed.server, known)
				};
			}
			switch (parsed.action) {
				case "tools": return {
					kind: "success",
					text: renderTools(view, messages)
				};
				case "health": return {
					kind: "success",
					text: renderHealth(view, messages)
				};
				case "call": {
					const request = {
						serverName: parsed.server,
						toolName: parsed.tool,
						argsJson: parsed.argsJson
					};
					return service.callTool(JSON.stringify(request), String(agent.id)).then((result) => {
						return {
							kind: "success",
							text: renderTrialCall(parsed.tool, result, messages)
						};
					}, (error) => ({
						kind: "error",
						text: error instanceof Error ? error.message : String(error)
					}));
				}
				case "disable":
				case "enable":
					if (view.source === "manager") return {
						kind: "error",
						text: messages.noPatchForManager(parsed.server)
					};
					if (view.source === "registry" || view.entryId === "") return {
						kind: "error",
						text: messages.noPatchForLeftover(parsed.server)
					};
					return {
						kind: "success",
						text: renderPatchSuggestion(view, parsed.action, snapshot.patchFile, messages)
					};
				case "probe": try {
					const started = service.probe(parsed.server);
					return {
						kind: "success",
						text: messages.probeStarted(parsed.server, started.jobId)
					};
				} catch (error) {
					return {
						kind: "error",
						text: error instanceof Error ? error.message : String(error)
					};
				}
				case "restart": return service.restart(parsed.server).then(() => ({
					kind: "success",
					text: messages.restartDone(parsed.server)
				}), (error) => ({
					kind: "error",
					text: error instanceof Error ? error.message : String(error)
				}));
				default: return {
					kind: "success",
					text: renderServer(view, messages)
				};
			}
		}
	};
}
/** Query/field keys whose values are credentials regardless of their name casing. */
const CREDENTIAL_KEY = /^(?:access[_-]?token|api[_-]?key|apikey|auth|authorization|client[_-]?secret|key|password|passwd|pwd|secret|sig|signature|token)$/iu;
/** Credential keys for the unparseable-URL fallback and embedded-text scans. */
const CREDENTIAL_KEY_SOURCE = "(?:access[_-]?token|api[_-]?key|apikey|auth(?:orization)?|client[_-]?secret|key|passw(?:or)?d|passwd|pwd|secret|sig(?:nature)?|token)";
/** Whole userinfo before `@` (unparseable URLs only — parsed URLs redact just the password). */
const USERINFO = /([a-z][a-z0-9+.-]*:\/\/)([^/@\s]+)@/giu;
/** `?key=value` / `&key=value` credential pairs inside arbitrary text. */
const QUERY_CREDENTIAL = new RegExp(`([?&](?:[^=&#\\s]*${CREDENTIAL_KEY_SOURCE}[^=&#\\s]*)=)[^&#\\s]*`, "giu");
/** `#key=value` credential pairs in URL fragments and arbitrary text. */
const FRAGMENT_CREDENTIAL = new RegExp(`(#[^=&#\\s]*${CREDENTIAL_KEY_SOURCE}[^=&#\\s]*=)[^&#\\s]*`, "giu");
/** `Authorization: <value>`-style header lines in arbitrary text (quoted value first). */
const HEADER_CREDENTIAL_QUOTED = new RegExp(`(\\b${CREDENTIAL_KEY_SOURCE}\\s*[:=]\\s*["'])[^"']*(["'])`, "giu");
/** `Authorization: <value>`-style header lines with unquoted values. */
const HEADER_CREDENTIAL_BARE = new RegExp(`(\\b${CREDENTIAL_KEY_SOURCE}\\s*[:=]\\s*)[^\\s,;)\\]}]+`, "giu");
/** Environment-variable-shaped credentials (`GITHUB_TOKEN=…`) in spawn errors. */
const ENV_VAR_CREDENTIAL = /\b[A-Za-z0-9_]*(?:TOKEN|API[_-]?KEY|SECRET|PASSWORD|PASSWD)[A-Za-z0-9_]*\s*=\s*[^\s,;)\]}]+/gu;
/** Bearer tokens, including the `Bearer ` keyword and the token itself. */
const BEARER = /(bearer)\s+[A-Za-z0-9._~+/=-]+/giu;
/** Bare bearer-shaped tokens without a leading `Bearer ` keyword. */
const BARE_BEARER = /\b[A-Za-z0-9_-]*bearer-[A-Za-z0-9._~+/-]{6,}/giu;
/** Basic auth tokens, including the `Basic ` keyword and base64 payload. */
const BASIC = /(basic)\s+[A-Za-z0-9+/=]{8,}/giu;
/** Well-known secret token prefixes (OpenAI/DeepSeek, GitHub, Slack, AWS). */
const SECRET_TOKEN = /\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9_]{12,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/gu;
/** Quoted JSON-ish `"token": "value"` pairs in arbitrary text. */
const QUOTED_CREDENTIAL = new RegExp(`(["'](?:access[_-]?token|api[_-]?key|client[_-]?secret|secret|token)["']\\s*[:=]\\s*["'])[^"']*(["'])`, "giu");
/** Raw JWT bodies, wherever they appear. */
const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/gu;
/**
* Redact a URL for display: userinfo password (and token-shaped usernames),
* credential query values, and credential fragment pairs. Query keys are read
* through `URLSearchParams`, so percent-encoded key names are decoded before
* matching. Unparseable inputs fall back to pattern redaction (whole userinfo,
* credential query pairs, credential fragment pairs) instead of throwing.
*
* @param url - candidate URL text.
* @returns display-safe URL text.
*/
function sanitizeUrl(url) {
	let parsed;
	try {
		parsed = new URL(url);
	} catch {
		return url.replace(USERINFO, "$1***@").replace(QUERY_CREDENTIAL, `$1***`).replace(FRAGMENT_CREDENTIAL, `$1***`).replace(SECRET_TOKEN, "***");
	}
	if (parsed.username !== "" || parsed.password !== "") {
		parsed.username = "";
		parsed.password = "";
	}
	for (const key of parsed.searchParams.keys()) if (CREDENTIAL_KEY.test(key)) parsed.searchParams.set(key, "***");
	if (parsed.hash !== "") parsed.hash = parsed.hash.replace(FRAGMENT_CREDENTIAL, `$1***`);
	return parsed.toString();
}
/**
* Redact credential-shaped fragments from free text: header lines, bearer/basic
* tokens, URL userinfo, known secret tokens, raw JWTs, embedded query pairs,
* and quoted token values.
*
* @param text - candidate display text.
* @returns display-safe text.
*/
function sanitizeText(text) {
	return text.replace(BEARER, `$1 ***`).replace(BARE_BEARER, "***").replace(BASIC, `$1 ***`).replace(USERINFO, "$1***@").replace(HEADER_CREDENTIAL_QUOTED, `$1***$2`).replace(HEADER_CREDENTIAL_BARE, `$1***`).replace(ENV_VAR_CREDENTIAL, (value) => {
		const equals = value.indexOf("=");
		return equals < 0 ? value : `${value.slice(0, equals)}=***`;
	}).replace(QUOTED_CREDENTIAL, `$1***$2`).replace(QUERY_CREDENTIAL, `$1***`).replace(FRAGMENT_CREDENTIAL, `$1***`).replace(SECRET_TOKEN, "***").replace(JWT, "***");
}
/**
* Stringify an arbitrary thrown value safely and redact it for display.
* Never throws: unrenderable values degrade to a fixed marker.
*
* @param error - thrown value from a connection attempt, probe, or sync.
* @returns display-safe error text.
*/
function sanitizeError(error) {
	let text;
	try {
		text = typeof error === "string" ? error : String(error);
	} catch {
		text = "<unrenderable error>";
	}
	return sanitizeText(text);
}
//#endregion
//#region src/probe.ts
/**
* The optional `mcp_probe` tool: a one-shot connectivity probe of one
* configured MCP server (streamable-http or stdio transport), executed as an
* UNOWNED background job. Probe results are panel-only — the tool returns
* just the job id and a pointer to the settings tab, the job carries no
* owner (so no completion notice is injected into the model), and the panel
* reads the sanitized snapshot back through `mcpPanel/status`.
*
* The stdio probe spawns the configured `command`/`args` with the same
* `scrubbedParentEnv` base the mcp-client bridge uses (credential-shaped and
* `DSH_*` names never leak into the child implicitly) plus the row's explicit
* `env`/`cwd`, and completes one MCP `initialize` handshake over stdin/stdout.
*
* @module dsh-mcp-panel/probe
*/
/**
* Kill a stdio probe child and, on Windows, its whole process tree.
* `child.kill()` only signals the direct child; MCP servers frequently wrap
* `npx`/`cmd`, leaving the real server and its descendants alive.
* @param child - spawned probe child.
*/
function killProcessTree(child) {
	try {
		if (process.platform === "win32" && child?.pid !== void 0) {
			execFile("taskkill", [
				"/pid",
				String(child.pid),
				"/T",
				"/F"
			], {
				windowsHide: true,
				timeout: 1e4
			}, () => {});
			return;
		}
		child?.kill();
	} catch {}
}
/** Producer kind; also the job-id prefix. */
const PROBE_KIND = "mcp-probe";
/** JSON-RPC MCP initialize protocol version (aligned to MCP 2026-07-28 Streamable HTTP). */
const MCP_PROTOCOL_VERSION = "2026-07-28";
const INITIALIZE_PROTOCOL_VERSION = MCP_PROTOCOL_VERSION;
/** Deprecated MCP transports superseded by Streamable HTTP. */
const DEPRECATED_MCP_TRANSPORTS = ["sse", "http+sse"];
/** Returns true when a configured transport uses the deprecated HTTP+SSE transport. */
function isDeprecatedMcpTransport(transport) {
	const normalized = transport.trim().toLowerCase();
	return normalized === "sse" || normalized === "http+sse";
}
/** MCP clientInfo facts; protocol constants, not configuration. Exported so the
* version-consistency tripwire (`tests/version.spec.ts`) can assert the
* advertised version tracks the package version. */
const PROBE_CLIENT_INFO = {
	name: "dsh-mcp-panel",
	version: "0.8.1"
};
/** Display cap for server-reported name/version fields in probe details. */
const DISPLAY_LIMIT = 80;
/** Bound one display string so hostile server metadata cannot blow up layouts. */
function boundedDisplay(value) {
	return value.length <= DISPLAY_LIMIT ? value : `${value.slice(0, 79)}…`;
}
/**
* Read at most maxBytes of a JSON response body. Uses the streaming body when
* the Response exposes one (real fetch); test doubles that only expose
* `json()` keep their existing path. Returns undefined when the body is too
* large or is not JSON.
*/
async function readBoundedJson(response, maxBytes) {
	const body = response.body;
	if (body === void 0 || body === null) return await response.json();
	const reader = body.getReader();
	const chunks = [];
	let total = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (value === void 0) continue;
			total += value.byteLength;
			if (total > maxBytes) {
				await reader.cancel().catch(() => {});
				return;
			}
			chunks.push(value);
		}
	} catch {
		await reader.cancel().catch(() => {});
		return;
	}
	if (chunks.length === 0) return void 0;
	const merged = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		merged.set(chunk, offset);
		offset += chunk.byteLength;
	}
	const text = new TextDecoder().decode(merged);
	if (text.trim() === "") return void 0;
	return JSON.parse(text);
}
/**
* POST one MCP `initialize` request and describe the outcome in one sanitized
* line. Never sends or echoes credentials: the configured headers are used
* for the request itself (exactly as the bridge would) and never rendered.
*
* @param url - endpoint URL (already parsed by the caller).
* @param headers - the configured request headers; used, never displayed.
* @param timeoutMs - probe deadline.
* @param signal - caller-owned abort (job kill or timeout).
* @returns the settled probe outcome.
*/
async function probeEndpoint(url, headers, timeoutMs, signal) {
	const started = Date.now();
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json, text/event-stream",
				"MCP-Protocol-Version": INITIALIZE_PROTOCOL_VERSION,
				...headers
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: INITIALIZE_PROTOCOL_VERSION,
					capabilities: {},
					clientInfo: PROBE_CLIENT_INFO
				}
			}),
			signal
		});
		const ms = Date.now() - started;
		if (!response.ok) return {
			status: "failed",
			detail: `HTTP ${response.status} ${response.statusText} (${ms}ms)`
		};
		let serverInfo = {};
		try {
			serverInfo = (await readBoundedJson(response, 262144))?.result?.serverInfo ?? {};
		} catch {}
		const name = typeof serverInfo.name === "string" && serverInfo.name !== "" ? boundedDisplay(sanitizeText(serverInfo.name)) : "unnamed";
		const version = typeof serverInfo.version === "string" && serverInfo.version !== "" ? boundedDisplay(sanitizeText(serverInfo.version)) : "unknown version";
		return {
			status: "completed",
			detail: `HTTP ${response.status}, MCP initialize ok (server ${name} ${version}) in ${ms}ms`
		};
	} catch (error) {
		if (signal.aborted) return {
			status: "failed",
			detail: `timeout after ${timeoutMs}ms or cancelled`
		};
		return {
			status: "failed",
			detail: sanitizeError(error)
		};
	}
}
/**
* Complete one MCP `initialize` handshake over a spawned stdio server's
* stdin/stdout and describe the outcome in one sanitized line. The child runs
* under the same `scrubbedParentEnv` base the mcp-client bridge uses —
* credential-shaped and `DSH_*` parent names never reach it implicitly — plus
* the row's explicit `env` (merged after the scrub) and optional `cwd`. The
* child's stderr is consumed and never rendered; the configured `command`/
* `args` are launch facts, not display content, but any error is sanitized
* before it lands in the outcome detail.
*
* @param target - resolved stdio launch spec.
* @param timeoutMs - probe deadline.
* @param signal - caller-owned abort (job kill or timeout).
* @returns the settled probe outcome.
*/
function probeStdio(target, timeoutMs, signal) {
	const started = Date.now();
	return new Promise((resolve) => {
		let settled = false;
		let child;
		let buffer = "";
		let timer;
		const finish = (outcome) => {
			if (settled) return;
			settled = true;
			if (timer !== void 0) clearTimeout(timer);
			killProcessTree(child);
			resolve(outcome);
		};
		timer = setTimeout(() => {
			if (!settled) finish({
				status: "failed",
				detail: `timeout after ${timeoutMs}ms or cancelled`
			});
		}, timeoutMs);
		timer.unref?.();
		try {
			child = spawn(target.command, [...target.args], {
				stdio: [
					"pipe",
					"pipe",
					"pipe"
				],
				env: {
					...scrubbedParentEnv(),
					...target.env
				},
				...target.cwd !== void 0 && target.cwd !== "" ? { cwd: target.cwd } : {},
				windowsHide: true
			});
		} catch (error) {
			finish({
				status: "failed",
				detail: sanitizeError(error)
			});
			return;
		}
		child.on("error", (error) => finish({
			status: "failed",
			detail: sanitizeError(error)
		}));
		child.on("exit", (code, signalName) => {
			if (!settled) finish({
				status: "failed",
				detail: `process exited before initialize response (code ${code ?? "null"}${signalName ? `, signal ${signalName}` : ""})`
			});
		});
		child.stdout?.on("data", (chunk) => {
			buffer += chunk.toString("utf8");
			let index;
			while ((index = buffer.indexOf("\n")) !== -1) {
				const line = buffer.slice(0, index).trim();
				buffer = buffer.slice(index + 1);
				if (line === "") continue;
				let message;
				try {
					message = JSON.parse(line);
				} catch {
					continue;
				}
				if (message !== null && typeof message === "object" && message.id === 1 && message.result !== void 0) {
					const serverInfo = message.result.serverInfo ?? {};
					const name = typeof serverInfo.name === "string" && serverInfo.name !== "" ? boundedDisplay(sanitizeText(serverInfo.name)) : "unnamed";
					const version = typeof serverInfo.version === "string" && serverInfo.version !== "" ? boundedDisplay(sanitizeText(serverInfo.version)) : "unknown version";
					finish({
						status: "completed",
						detail: `MCP initialize ok over stdio (server ${name} ${version}) in ${Date.now() - started}ms`
					});
					return;
				}
			}
		});
		child.stderr?.on("data", () => {});
		signal.addEventListener("abort", () => {
			if (!settled) finish({
				status: "failed",
				detail: `timeout after ${timeoutMs}ms or cancelled`
			});
		}, { once: true });
		try {
			child.stdin?.write(`${JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: INITIALIZE_PROTOCOL_VERSION,
					capabilities: {},
					clientInfo: PROBE_CLIENT_INFO
				}
			})}\n`);
		} catch {}
	});
}
/**
* Create the background-job hooks for one probe: cancel aborts the fetch (or
* the spawned child), the outcome settles `done` with sanitized detail only.
*
* @param target - resolved probe spec (http endpoint or stdio launch).
* @param timeoutMs - probe deadline.
* @returns the registry hooks.
*/
function probeJob(target, timeoutMs) {
	const controller = new AbortController();
	const timer = setTimeout(() => {
		controller.abort();
	}, timeoutMs);
	timer.unref?.();
	return {
		cancel: () => {
			controller.abort();
		},
		done: (target.kind === "stdio" ? probeStdio(target, timeoutMs, controller.signal) : probeEndpoint(target.url, target.headers, timeoutMs, controller.signal)).then((outcome) => ({ ...outcome })).finally(() => {
			clearTimeout(timer);
		})
	};
}
/**
* Build the `mcp_probe` tool definition.
*
* @param service - panel service (server lookup + snapshot for panel display).
* @param jobs - background-job registry the probe runs on.
* @param timeoutMs - per-probe deadline.
* @returns the registration-ready definition.
*/
function mcpProbeTool(service, jobs, timeoutMs) {
	return defineTool({
		name: "mcp_probe",
		description: "Run a one-shot connectivity probe of a configured MCP server (streamable-http or stdio) as a background job. Results appear in the MCP settings panel only — they are not injected into model context.",
		parameters: { server: {
			type: "string",
			required: true,
			description: "serverName of a configured MCP server (see /mcp for the list); streamable-http and stdio transports are both supported."
		} },
		isConcurrencySafe: () => true,
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: {
					jobId: {
						type: "string",
						required: true
					},
					note: {
						type: "string",
						required: true
					}
				}
			},
			render: (_args, value) => [{
				type: "text",
				text: `Probe started (background job ${value.jobId}). Read the result in the MCP panel: Plugins → MCP.`
			}]
		},
		async execute(args) {
			const hooks = service.probeJobHooks(args.server, timeoutMs);
			return {
				jobId: jobs.start({
					kind: PROBE_KIND,
					label: `mcp_probe ${args.server}`,
					run: () => hooks
				}),
				note: "Probe results are panel-only: Plugins → MCP."
			};
		}
	});
}
//#endregion
//#region src/diagnostics.ts
/** Error-text patterns → suggestion code (first match wins). */
const PATTERNS = [
	{
		pattern: /ENOENT|not recognized as (?:an internal|a cmdlet)|command not found|No such file or directory/iu,
		code: "command-not-found",
		text: "The configured command was not found — install the package or fix the executable path in the server config."
	},
	{
		pattern: /spawn|child process|process exited/iu,
		code: "command-spawn-failed",
		text: "The server process failed to start or exited — check the command line, its arguments, and the server's own logs."
	},
	{
		pattern: /ECONNREFUSED|connection refused/iu,
		code: "connection-refused",
		text: "The server refused the connection — start the server or check the host/port in the URL."
	},
	{
		pattern: /ECONNRESET|EPIPE|socket hang up|connection reset/iu,
		code: "connection-dropped",
		text: "The connection dropped mid-session — the server may have crashed or restarted."
	},
	{
		pattern: /ETIMEDOUT|timed? ?out|timeout|AbortError/iu,
		code: "timeout",
		text: "A request timed out — the server may be overloaded, or the URL may be wrong. Check toolCallTimeoutMs if calls are slow."
	},
	{
		pattern: /ENOTFOUND|EAI_AGAIN|getaddrinfo|name resolution/iu,
		code: "dns",
		text: "The server hostname did not resolve — check the DNS name in the URL and the network."
	},
	{
		pattern: /\b401\b|unauthorized/iu,
		code: "auth-401",
		text: "The server rejected the credentials (HTTP 401) — check the Authorization header or token."
	},
	{
		pattern: /\b403\b|forbidden/iu,
		code: "auth-403",
		text: "The server denied access (HTTP 403) — the credential is valid but lacks permission."
	},
	{
		pattern: /\b404\b|not found/iu,
		code: "path-404",
		text: "The endpoint path returned 404 — check the URL path (e.g. /mcp)."
	},
	{
		pattern: /\b429\b|rate limit/iu,
		code: "rate-limit",
		text: "The server rate-limited the client — wait, or reduce the reconnect/request rate."
	},
	{
		pattern: /EACCES|EPERM|permission denied|not permitted/iu,
		code: "permission",
		text: "A permission error occurred — check file permissions, PATH access, and whether the command is executable."
	}
];
/**
* Derive health suggestions from observable facts. Missing facts produce an
* empty list, never a fabricated diagnosis; when a passive probe shows the
* endpoint unreachable that fact is stated directly.
*
* @param facts - the observable facts (see {@link McpHealthFacts}).
* @returns derived suggestions in deterministic order.
*/
function diagnoseServer(facts) {
	const suggestions = [];
	if (facts.lastError !== null && facts.lastError !== "") {
		for (const { pattern, code, text } of PATTERNS) if (pattern.test(facts.lastError)) {
			suggestions.push({
				code,
				text
			});
			break;
		}
	}
	const seen = new Set(suggestions.map((suggestion) => suggestion.code));
	const push = (code, text) => {
		if (seen.has(code)) return;
		seen.add(code);
		suggestions.push({
			code,
			text
		});
	};
	if (facts.failure === "reconnect-disabled") push("reconnect-disabled", "The connection was lost and automatic reconnect is disabled — fix the cause, then restart the server.");
	else if (facts.failure === "cleanup") push("cleanup-failed", "Cleanup of the old connection did not complete — restart the Host before trying again.");
	else if (facts.failure === "unclosed-generation") push("generation-unclosed", "Transport closure or local cleanup was not confirmed — restart the Host before trying again.");
	if (facts.waitingReason !== null) {
		const waiting = {
			missing: {
				code: "oauth-missing",
				text: "This server has no saved OAuth grant — authorize it in the MCP account flow."
			},
			expired: {
				code: "oauth-expired",
				text: "The saved OAuth grant expired and cannot refresh — authorize the server again."
			},
			binding: {
				code: "oauth-binding",
				text: "The saved OAuth grant no longer matches the server URL or OAuth settings — authorize it again."
			},
			rejected: {
				code: "oauth-rejected",
				text: "The authorization server or MCP server rejected the token — authorize it again."
			},
			scope: {
				code: "oauth-scope",
				text: "The server requires a scope the saved grant lacks — authorize it again with the requested scope."
			}
		};
		push(waiting[facts.waitingReason].code, waiting[facts.waitingReason].text);
	} else if (facts.phase === "waiting-authorization") push("oauth-missing", "This OAuth server is waiting for explicit authorization.");
	if (facts.phase === "waiting-credentials") push("waiting-credentials", "A configured credential reference is missing — add the credential, then the server retries automatically.");
	if (facts.phase === "exhausted" || facts.attempt >= 0 && facts.maxAttempts > 0 && facts.attempt >= facts.maxAttempts) suggestions.push({
		code: "reconnect-exhausted",
		text: "The reconnect budget is exhausted and the client has given up — fix the root cause, then restart the server or reload the row."
	});
	else if (facts.phase === "waiting") push("reconnect-waiting", "The client is waiting in reconnect backoff — it will retry automatically; fix the root cause to stop the cycle.");
	if (facts.fiberPhase === "failed") push("entry-failed", "The cordis row failed to mount — read the loader diagnostics, then fix the row and reload.");
	if (facts.probeState === "unreachable") push("connection-refused", "The last connectivity probe could not reach the endpoint — the server may be down or the URL wrong.");
	return suggestions;
}
/** Marker shown for a `!!js` config value, which the panel never evaluates. */
const JS_EXPRESSION_MARKER = "<expression>";
/** Read a plain JSON value from raw config; `!!js` nodes and wrong types become the fallback. */
function plainField(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
	const value = config[key];
	if (value === void 0 || value === null) return void 0;
	if (typeof value === "object" && "__jsExpr" in value) return void 0;
	return value;
}
/** Read a string config field; absent, non-string, or `!!js` becomes the fallback. */
function stringField$1(config, key, fallback) {
	const value = plainField(config, key);
	return typeof value === "string" ? value : fallback;
}
/** Render one argument for the display command line. */
function renderArg(arg) {
	if (typeof arg === "string") return /^[\w./:@%+=,_-]+$/u.test(arg) ? arg : JSON.stringify(arg);
	if (typeof arg === "object" && arg !== null && "__jsExpr" in arg) return JS_EXPRESSION_MARKER;
	try {
		return JSON.stringify(arg);
	} catch {
		return JS_EXPRESSION_MARKER;
	}
}
/** Transport and display target derived from one raw mcp-client config. */
function deriveTarget(config) {
	const transport = stringField$1(config, "transport", "");
	if (transport === "stdio") {
		const command = stringField$1(config, "command", "");
		if (command === "") return {
			transport: "unknown",
			target: "(unconfigured)"
		};
		const argsValue = plainField(config, "args");
		const args = Array.isArray(argsValue) ? argsValue.map(renderArg) : [];
		return {
			transport: "stdio",
			target: args.length === 0 ? command : `${command} ${args.join(" ")}`
		};
	}
	if (transport === "streamable-http") {
		const url = stringField$1(config, "url", "");
		if (url === "") return {
			transport: "unknown",
			target: "(unconfigured)"
		};
		return {
			transport: "streamable-http",
			target: sanitizeUrl(url)
		};
	}
	return {
		transport: "unknown",
		target: "(unconfigured)"
	};
}
/** Read the server namespace from raw config; absent becomes a stable fallback. */
function serverNameOf(config, fallback) {
	const name = stringField$1(config, "serverName", "");
	return name === "" ? fallback : name;
}
/**
* Derive the config-declared policy facts in one display line. Reads only
* boolean and number fields (never strings from raw config), so nothing
* user-supplied or secret can leak; `null` = nothing noteworthy configured.
*/
function configuredNote(config) {
	const parts = [];
	const reconnectValue = plainField(config, "reconnect");
	if (typeof reconnectValue === "object" && reconnectValue !== null && !Array.isArray(reconnectValue)) {
		const enabled = plainField(reconnectValue, "enabled");
		const maxAttempts = plainField(reconnectValue, "maxAttempts");
		if (typeof enabled === "boolean" && !enabled) parts.push("reconnect off");
		else if (typeof maxAttempts === "number" && Number.isFinite(maxAttempts)) parts.push(`reconnect max ${maxAttempts}`);
	}
	if (plainField(config, "failOnStartupError") === true) parts.push("fail on startup error");
	const toolTimeout = plainField(config, "toolCallTimeoutMs");
	if (typeof toolTimeout === "number" && Number.isFinite(toolTimeout)) parts.push(`tool timeout ${Math.round(toolTimeout / 1e3)}s`);
	if (plainField(config, "toolLoading") === "on-demand") parts.push("tools on demand");
	return parts.length === 0 ? null : parts.join("; ");
}
/** Upstream phase projected onto the wire vocabulary (unknown when unobserved). */
function connectionPhase(status) {
	if (status === void 0) return "unknown";
	return status.phase;
}
/**
* Assemble the sanitized editing view of one row's config. Secret VALUES
* never appear — env/header maps surface as key lists only, and the URL is
* credential-redacted for display. Editing semantics re-merge raw values
* host-side (`src/patch.ts`), so a redacted value never round-trips.
*
* @param config - the row's raw serialized config (never displayed).
* @param fallbackName - stable namespace fallback for a malformed row.
* @returns the display-only config view.
*/
function configViewOf(config, fallbackName) {
	const transport = stringField$1(config, "transport", "");
	const normalized = transport === "stdio" || transport === "streamable-http" ? transport : "unknown";
	const argsValue = plainField(config, "args");
	const args = Array.isArray(argsValue) ? argsValue.filter((entry) => typeof entry === "string") : [];
	const keysOf = (key) => {
		const value = plainField(config, key);
		if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
		return Object.keys(value);
	};
	const urlRaw = stringField$1(config, "url", "");
	const timeout = plainField(config, "toolCallTimeoutMs");
	const failFast = plainField(config, "failOnStartupError");
	const startup = plainField(config, "startupTimeoutMs");
	const close = plainField(config, "closeTimeoutMs");
	const reconnectValue = plainField(config, "reconnect");
	let reconnectEnabled = null;
	let reconnectMaxAttempts = null;
	let reconnectInitialDelayMs = null;
	let reconnectMaxDelayMs = null;
	if (typeof reconnectValue === "object" && reconnectValue !== null && !Array.isArray(reconnectValue)) {
		const enabled = plainField(reconnectValue, "enabled");
		const maxAttempts = plainField(reconnectValue, "maxAttempts");
		const initialDelay = plainField(reconnectValue, "initialDelayMs");
		const maxDelay = plainField(reconnectValue, "maxDelayMs");
		if (typeof enabled === "boolean") reconnectEnabled = enabled;
		if (typeof maxAttempts === "number" && Number.isFinite(maxAttempts)) reconnectMaxAttempts = maxAttempts;
		if (typeof initialDelay === "number" && Number.isFinite(initialDelay)) reconnectInitialDelayMs = initialDelay;
		if (typeof maxDelay === "number" && Number.isFinite(maxDelay)) reconnectMaxDelayMs = maxDelay;
	}
	const oauthValue = plainField(config, "oauth");
	let oauth = null;
	if (typeof oauthValue === "object" && oauthValue !== null && !Array.isArray(oauthValue)) {
		const credentialKey = plainField(oauthValue, "credentialKey");
		if (typeof credentialKey === "string" && credentialKey !== "") {
			const clientId = plainField(oauthValue, "clientId");
			const scope = plainField(oauthValue, "scope");
			const requestTimeout = plainField(oauthValue, "requestTimeoutMs");
			const authorizationTimeout = plainField(oauthValue, "authorizationTimeoutMs");
			oauth = {
				credentialKey,
				clientId: typeof clientId === "string" && clientId !== "" ? clientId : null,
				scope: typeof scope === "string" && scope !== "" ? scope : null,
				requestTimeoutMs: typeof requestTimeout === "number" && Number.isFinite(requestTimeout) ? requestTimeout : null,
				authorizationTimeoutMs: typeof authorizationTimeout === "number" && Number.isFinite(authorizationTimeout) ? authorizationTimeout : null
			};
		}
	}
	return {
		serverName: serverNameOf(config, fallbackName),
		transport: normalized,
		command: normalized === "stdio" ? stringField$1(config, "command", "") || null : null,
		args,
		cwd: normalized === "stdio" ? stringField$1(config, "cwd", "") || null : null,
		url: normalized === "streamable-http" && urlRaw !== "" ? sanitizeUrl(urlRaw) : null,
		envKeys: keysOf("env"),
		headerKeys: keysOf("headers"),
		toolCallTimeoutMs: typeof timeout === "number" && Number.isFinite(timeout) ? timeout : null,
		failOnStartupError: typeof failFast === "boolean" ? failFast : null,
		startupTimeoutMs: typeof startup === "number" && Number.isFinite(startup) ? startup : null,
		closeTimeoutMs: typeof close === "number" && Number.isFinite(close) ? close : null,
		reconnectEnabled,
		reconnectMaxAttempts,
		reconnectInitialDelayMs,
		reconnectMaxDelayMs,
		toolLoading: plainField(config, "toolLoading") === "eager" || plainField(config, "toolLoading") === "on-demand" ? plainField(config, "toolLoading") : null,
		oauth
	};
}
/**
* Assemble one server view from loader, registry, manager, and upstream facts.
* Missing data degrades to `unknown`/`-1`/`null` — never fabricated.
*
* @param row - the mcp-client loader row, or `undefined` for manager/leftover namespaces.
* @param serverName - the effective namespace.
* @param group - the tool group for this namespace (possibly empty).
* @param facts - upstream observations and reconnect totals.
* @param manager - the manager-owned row for this namespace, when one exists.
* @returns the display-ready view.
*/
function aggregateServerView(row, serverName, group, facts, manager) {
	if (manager !== void 0) return aggregateManagerView(manager, group, facts);
	const status = facts.statuses.get(serverName);
	const { transport, target } = row === void 0 ? {
		transport: "unknown",
		target: "(unconfigured)"
	} : deriveTarget(row.config);
	const lastError = status?.error === void 0 ? null : sanitizeError(status.error);
	const attempt = status?.attempt ?? -1;
	const maxAttempts = status?.maxAttempts ?? -1;
	const reconnect = facts.reconnects.get(serverName) ?? -1;
	const connectedAt = status?.connectedAt ?? null;
	const delayMs = status?.delayMs ?? null;
	const observedAt = facts.observedAt.get(serverName) ?? null;
	const probe = facts.probeStates.get(serverName);
	const phase = connectionPhase(status);
	const exitCode = status?.exitCode ?? null;
	const stderrTail = status?.stderrTail === void 0 ? null : sanitizeError(status.stderrTail);
	return {
		serverName,
		source: row === void 0 ? "registry" : "loader",
		managerEntrySource: null,
		entryId: row?.entryId ?? "",
		transport,
		target,
		enabled: row?.disabled === false,
		configured: row !== void 0,
		fiberPhase: row?.fiberPhase ?? null,
		configuredNote: row === void 0 ? null : configuredNote(row.config),
		toolCount: group?.tools.length ?? 0,
		tools: group?.tools ?? [],
		phase,
		failure: null,
		waitingReason: null,
		authorization: null,
		history: facts.history?.get(serverName) ?? [],
		advertisedTools: facts.probeToolNames?.get(serverName) ?? [],
		attempt,
		maxAttempts,
		delayMs,
		reconnectCount: reconnect,
		lastError,
		connectedAt,
		observedAt,
		probeState: probe?.state ?? null,
		probeCheckedAt: probe?.checkedAt ?? null,
		statusSource: status === void 0 ? "derived" : "upstream-event",
		config: row === void 0 ? null : configViewOf(row.config, `entry:${row.entryId}`),
		diagnostics: diagnoseServer({
			lastError,
			phase,
			failure: null,
			waitingReason: null,
			attempt,
			maxAttempts,
			fiberPhase: row?.fiberPhase ?? null,
			transport,
			probeState: probe?.state ?? null,
			enabled: row?.disabled === false
		}),
		exitCode,
		stderrTail
	};
}
/**
* Assemble one manager-owned server view. The manager is the authoritative
* source for connection state, so the view reads `statusSource: 'manager'` and
* never mixes in derived guesses. Config facts come from the entry the manager
* resolved; the entry itself stays host-side (only the sanitized config view
* would cross the wire, and manager rows are listed read-only). A manager row
* has no Loader entry id: editing stays with the host's own MCP settings.
*
* @param manager - the manager-owned server row.
* @param group - the tool group for this namespace (possibly empty).
* @param facts - probe and upstream-observation facts.
* @returns the display-ready view.
*/
function aggregateManagerView(manager, group, facts) {
	const status = manager.status;
	const entry = manager.entry;
	const derived = manager.entrySource === "registered" || entry === void 0 ? {
		transport: "unknown",
		target: "(manager registration)"
	} : deriveTarget(entry);
	const lastError = status?.lastError === null || status?.lastError === void 0 ? null : sanitizeError(status.lastError);
	const phase = status?.phase ?? "unknown";
	const attempt = status?.attempt ?? -1;
	const maxAttempts = status?.maxAttempts ?? -1;
	const probe = facts.probeStates.get(manager.name);
	const enabled = status?.enabled ?? entryEnabledOf(entry) ?? true;
	const fiberPhase = status?.mountFailed === true ? "failed" : null;
	const authorization = manager.authorization === null ? null : {
		...manager.authorization,
		lastError: manager.authorization.lastError === null ? null : sanitizeError(manager.authorization.lastError)
	};
	const liveTools = group?.tools.length ?? 0;
	const toolCount = liveTools > 0 ? liveTools : status?.toolCount ?? 0;
	return {
		serverName: manager.name,
		source: "manager",
		managerEntrySource: manager.entrySource,
		entryId: "",
		transport: derived.transport,
		target: derived.target,
		enabled,
		configured: manager.configured,
		fiberPhase,
		configuredNote: entry === void 0 ? null : configuredNote(entry),
		toolCount,
		tools: group?.tools ?? [],
		phase,
		failure: status?.failure ?? null,
		waitingReason: status?.waitingReason ?? null,
		authorization,
		history: facts.history?.get(manager.name) ?? [],
		advertisedTools: facts.probeToolNames?.get(manager.name) ?? [],
		attempt,
		maxAttempts,
		delayMs: status?.delayMs ?? null,
		reconnectCount: facts.reconnects.get(manager.name) ?? -1,
		lastError,
		connectedAt: status?.connectedAt ?? null,
		observedAt: facts.observedAt.get(manager.name) ?? null,
		probeState: probe?.state ?? null,
		probeCheckedAt: probe?.checkedAt ?? null,
		statusSource: status === null ? "derived" : "manager",
		config: entry === void 0 ? null : configViewOf(entry, manager.name),
		diagnostics: diagnoseServer({
			lastError,
			phase,
			failure: status?.failure ?? null,
			waitingReason: status?.waitingReason ?? null,
			attempt,
			maxAttempts,
			fiberPhase,
			transport: derived.transport,
			probeState: probe?.state ?? null,
			enabled
		}),
		exitCode: null,
		stderrTail: null
	};
}
/** Read the durable `enabled` intent of one raw manager entry. */
function entryEnabledOf(entry) {
	const raw = plainField(entry, "enabled");
	return typeof raw === "boolean" ? raw : null;
}
/**
* Assemble the complete snapshot from loader rows, tool groups, upstream
* facts, and probe rows. Tolerates missing fields anywhere in the inputs.
*
* @param input - the snapshot inputs (see {@link McpAggregateInput}).
* @returns the wire snapshot.
*/
function aggregateSnapshot(input) {
	const { rows, groups, facts, probes, patchFile, refreshIntervalMs, capabilities, trial, writeEnabled, catalog } = input;
	const manager = input.manager ?? {
		mode: "absent",
		readable: false,
		servers: []
	};
	const managerByName = new Map(manager.servers.map((row) => [row.name, row]));
	const rowsByName = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const name = serverNameOf(row.config, `entry:${row.entryId}`);
		if (managerByName.has(name)) continue;
		const existing = rowsByName.get(name);
		if (existing === void 0 || !row.disabled && existing.disabled) rowsByName.set(name, row);
	}
	const groupsByName = new Map(groups.map((group) => [group.serverName, group]));
	const servers = [.../* @__PURE__ */ new Set([
		...managerByName.keys(),
		...rowsByName.keys(),
		...groupsByName.keys()
	])].map((name) => aggregateServerView(rowsByName.get(name), name, groupsByName.get(name), facts, managerByName.get(name))).sort((left, right) => left.serverName < right.serverName ? -1 : 1);
	return {
		observed: facts.statuses.size > 0 || manager.mode === "service" && manager.readable && manager.servers.length > 0,
		sources: {
			manager: manager.mode,
			managerReadable: manager.readable,
			managerServerCount: manager.servers.length,
			loaderServerCount: rows.length
		},
		patchFile,
		refreshIntervalMs,
		servers,
		probes,
		capabilities,
		trial,
		writeEnabled,
		catalog
	};
}
//#endregion
//#region src/grouping.ts
/** The `mcp__` namespace prefix every bridged MCP tool name starts with. */
const MCP_TOOL_PREFIX = "mcp__";
/** Return a plain JSON-schema object, or null for absent/hostile input. */
function inputSchemaOf(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
/** Count the characters of one tool definition's model-visible surface. */
function schemaCharsOf(name, description, inputSchema) {
	let schema = "";
	if (inputSchema !== null) try {
		schema = JSON.stringify(inputSchema);
	} catch {
		schema = "";
	}
	return name.length + description.length + schema.length;
}
/** Return the nested output schema of a tool definition, or null. */
function outputSchemaOf(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
	return inputSchemaOf(value["schema"]);
}
/**
* Split one registered tool schema list into per-server groups.
*
* @param schemas - the registered tool schemas (`ctx.tools.getAll()`, or the
*   adapted `ctx.tools.schemas()` fallback on the 0.2.2 host line), or any subset.
* @param configuredNames - server namespaces from the loader's mcp-client rows.
* @returns one group per configured namespace (even with zero tools) plus one
*   group per unmatched `mcp__` namespace, sorted by server name.
*/
function groupMcpTools(schemas, configuredNames) {
	const groups = /* @__PURE__ */ new Map();
	const configured = new Set(configuredNames);
	for (const serverName of configuredNames) if (!groups.has(serverName)) groups.set(serverName, {
		serverName,
		configured: true,
		tools: []
	});
	for (const schema of schemas) {
		const name = typeof schema.name === "string" ? schema.name : "";
		if (!name.startsWith("mcp__")) continue;
		const server = matchConfigured(name, configured);
		const key = server ?? leftoverSegment(name);
		if (key === "") continue;
		const description = typeof schema.description === "string" ? schema.description : "";
		const inputSchema = inputSchemaOf(schema.parameters);
		const outputSchema = outputSchemaOf(schema.output);
		const group = groups.get(key) ?? {
			serverName: key,
			configured: server !== void 0,
			tools: []
		};
		group.tools.push({
			name,
			description,
			inputSchema,
			outputSchema,
			schemaChars: schemaCharsOf(name, description, inputSchema)
		});
		groups.set(key, group);
	}
	return [...groups.values()].map((group) => ({
		...group,
		tools: [...group.tools].sort((left, right) => left.name < right.name ? -1 : 1)
	})).sort((left, right) => left.serverName < right.serverName ? -1 : 1);
}
/** Match `mcp__<server>__<raw>` against the configured namespaces. */
function matchConfigured(name, configured) {
	for (const serverName of configured) if (name.startsWith(`mcp__${serverName}__`)) return serverName;
}
/** Best-effort namespace segment for a foreign `mcp__`-prefixed registration. */
function leftoverSegment(name) {
	const separator = name.indexOf("__", 5);
	return separator < 0 ? name.slice(5) : name.slice(5, separator);
}
/**
* Count the tools registered under one configured server namespace.
*
* @param schemas - the registered tool schemas (`ctx.tools.getAll()`, or the
*   adapted `ctx.tools.schemas()` fallback on the 0.2.2 host line).
* @param serverName - the configured namespace.
* @returns the number of matching registrations.
*/
function countServerTools(schemas, serverName) {
	const prefix = `${MCP_TOOL_PREFIX}${serverName}__`;
	let count = 0;
	for (const schema of schemas) if (schema.name.startsWith(prefix)) count += 1;
	return count;
}
//#endregion
//#region src/patch.ts
/**
* Profile-patch fragment generation for the MCP server CRUD console.
*
* The console NEVER rewrites the profile's patch file: every edit is rendered
* as one append-only loader patch OPERATION in the harness's actual patch
* dialect — `insert` for add, and an id-targeted override (`- id:` + `name:` +
* `disabled:`/`config:`) for edit/disable/enable. The loader dialect has no
* `set` and no remove, so disabling a row IS the canonical removal (issue #27:
* the previous `- set:` emission was silently skipped upstream). Appending
* keeps user comments and unrelated rows byte-for-byte untouched; the Loader
* applies later operations over earlier ones.
*
* Security rules enforced here:
* - configured `env`/`headers` VALUES never enter a snapshot: the editor sees
*   keys only, and `keepEnv`/`keepHeaders` lists make "unchanged" explicit —
*   the host re-merges raw values from the row it already owns.
* - a PREVIEW must not hand those raw values back to the browser: preserved
*   env/header entries render as {@link REDACTED_SECRET}, a preserved
*   credential-bearing URL renders in its sanitized form, and the token-bound
*   write still emits the host-side raw values.
* - generated fragments carry plain string values only: no `!!js` expression
*   is ever synthesized (users hand-edit those afterwards if they want one).
* - every config is validated against the official client's schema face
*   before a fragment is rendered.
*
* Pure module: no I/O, no registry reads.
*
* @module dsh-mcp-panel/patch
*/
/** The official bridge module every generated row names. */
const MCP_CLIENT_MODULE = "@deepseek-ai/dsh-mcp-client";
/** The official client's `serverName` contract: `[A-Za-z0-9_-]{1,32}`. */
const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/u;
/** Placeholder emitted for values preserved from the existing row in a preview. */
const REDACTED_SECRET = "***";
/**
* Validate one editor submission against the official client's config face.
* Malformed input (wrong types) and contract violations return issue codes
* instead of throwing — the editor renders them next to the offending field.
*
* @param input - raw JSON from the client (untrusted).
* @returns the validation outcome.
*/
function validateServerConfig(input) {
	if (typeof input !== "object" || input === null || Array.isArray(input)) return {
		ok: false,
		issues: [{
			code: "config-malformed",
			text: "Server config must be a JSON object."
		}]
	};
	const value = input;
	const issues = [];
	const serverName = typeof value["serverName"] === "string" ? value["serverName"] : "";
	if (serverName === "") issues.push({
		code: "serverName-required",
		text: "serverName is required."
	});
	else if (!SERVER_NAME_PATTERN.test(serverName)) issues.push({
		code: "serverName-format",
		text: "serverName must match [A-Za-z0-9_-]{1,32}."
	});
	const transport = value["transport"];
	if (transport !== "stdio" && transport !== "streamable-http") issues.push({
		code: transport === void 0 ? "transport-required" : "transport-unknown",
		text: "transport must be \"stdio\" or \"streamable-http\"."
	});
	if (transport === "stdio" && (typeof value["command"] !== "string" || value["command"].trim() === "")) issues.push({
		code: "command-required",
		text: "stdio servers require a command."
	});
	if (transport === "streamable-http") {
		const url = value["url"];
		if (typeof url !== "string" || url === "") issues.push({
			code: "url-required",
			text: "streamable-http servers require a URL."
		});
		else try {
			new URL(url);
		} catch {
			issues.push({
				code: "url-invalid",
				text: "url must be an absolute URL."
			});
		}
	}
	const timeout = value["toolCallTimeoutMs"];
	if (timeout !== void 0 && (!Number.isInteger(timeout) || timeout < 1)) issues.push({
		code: "timeout-invalid",
		text: "toolCallTimeoutMs must be a positive integer."
	});
	const startupTimeout = value["startupTimeoutMs"];
	if (startupTimeout !== void 0 && (!Number.isInteger(startupTimeout) || startupTimeout < 1)) issues.push({
		code: "startup-timeout-invalid",
		text: "startupTimeoutMs must be a positive integer."
	});
	const closeTimeout = value["closeTimeoutMs"];
	if (closeTimeout !== void 0 && (!Number.isInteger(closeTimeout) || closeTimeout < 1)) issues.push({
		code: "close-timeout-invalid",
		text: "closeTimeoutMs must be a positive integer."
	});
	const reconnectAttempts = value["reconnectMaxAttempts"];
	if (reconnectAttempts !== void 0 && (!Number.isInteger(reconnectAttempts) || reconnectAttempts < 1)) issues.push({
		code: "reconnect-invalid",
		text: "reconnectMaxAttempts must be a positive integer."
	});
	const reconnectInitialDelay = value["reconnectInitialDelayMs"];
	if (reconnectInitialDelay !== void 0 && (!Number.isInteger(reconnectInitialDelay) || reconnectInitialDelay < 1)) issues.push({
		code: "reconnect-delay-invalid",
		text: "reconnectInitialDelayMs must be a positive integer."
	});
	const reconnectMaxDelay = value["reconnectMaxDelayMs"];
	if (reconnectMaxDelay !== void 0 && (!Number.isInteger(reconnectMaxDelay) || reconnectMaxDelay < 1)) issues.push({
		code: "reconnect-delay-invalid",
		text: "reconnectMaxDelayMs must be a positive integer."
	});
	const toolLoading = value["toolLoading"];
	if (toolLoading !== void 0 && toolLoading !== "eager" && toolLoading !== "on-demand") issues.push({
		code: "toolLoading-invalid",
		text: "toolLoading must be \"eager\" or \"on-demand\"."
	});
	const checkMap = (candidate, code, label) => {
		if (candidate === void 0) return;
		if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
			issues.push({
				code,
				text: `${label} must be a string map.`
			});
			return;
		}
		for (const [key, entryValue] of Object.entries(candidate)) if (key.trim() === "" || /\p{Cc}/u.test(key) || typeof entryValue !== "string") {
			issues.push({
				code,
				text: `${label} keys must be non-empty printable strings and values must be strings.`
			});
			return;
		}
	};
	checkMap(value["env"], "env-key-invalid", "env");
	checkMap(value["headers"], "header-key-invalid", "headers");
	const oauthRaw = value["oauth"];
	let oauth;
	if (oauthRaw === null) oauth = null;
	else if (oauthRaw !== void 0) {
		if (transport === "stdio") issues.push({
			code: "oauth-transport",
			text: "OAuth is available only on streamable-http servers."
		});
		if (typeof oauthRaw !== "object" || Array.isArray(oauthRaw)) issues.push({
			code: "oauth-invalid",
			text: "oauth must be an object or null."
		});
		else {
			const candidate = oauthRaw;
			const credentialKey = candidate["credentialKey"];
			if (typeof credentialKey !== "string" || !credentialKey.startsWith("mcp-client/")) issues.push({
				code: "oauth-invalid",
				text: "oauth.credentialKey must be a stable \"mcp-client/<id>\" key."
			});
			for (const field of ["clientId", "scope"]) if (candidate[field] !== void 0 && typeof candidate[field] !== "string") issues.push({
				code: "oauth-invalid",
				text: `oauth.${field} must be a string.`
			});
			for (const field of ["requestTimeoutMs", "authorizationTimeoutMs"]) if (candidate[field] !== void 0 && (!Number.isInteger(candidate[field]) || candidate[field] < 1)) issues.push({
				code: "oauth-invalid",
				text: `oauth.${field} must be a positive integer.`
			});
			const headersValue = value["headers"];
			if (typeof headersValue === "object" && headersValue !== null && !Array.isArray(headersValue) && Object.keys(headersValue).some((name) => name.toLowerCase() === "authorization")) issues.push({
				code: "oauth-authorization-header",
				text: "OAuth cannot be combined with an Authorization header."
			});
			oauth = {
				credentialKey: String(credentialKey),
				...typeof candidate["clientId"] === "string" && candidate["clientId"] !== "" ? { clientId: candidate["clientId"] } : {},
				...typeof candidate["scope"] === "string" && candidate["scope"] !== "" ? { scope: candidate["scope"] } : {},
				...Number.isInteger(candidate["requestTimeoutMs"]) ? { requestTimeoutMs: candidate["requestTimeoutMs"] } : {},
				...Number.isInteger(candidate["authorizationTimeoutMs"]) ? { authorizationTimeoutMs: candidate["authorizationTimeoutMs"] } : {}
			};
		}
	}
	if (issues.length > 0) return {
		ok: false,
		issues
	};
	const checkedTransport = transport;
	return {
		ok: true,
		config: {
			serverName,
			transport: checkedTransport,
			...typeof value["command"] === "string" && value["command"] !== "" ? { command: value["command"] } : {},
			...Array.isArray(value["args"]) ? { args: value["args"].filter((entry) => typeof entry === "string") } : {},
			...typeof value["cwd"] === "string" && value["cwd"] !== "" ? { cwd: value["cwd"] } : {},
			...checkedTransport === "streamable-http" && typeof value["url"] === "string" ? { url: value["url"] } : {},
			...Number.isInteger(timeout) && timeout > 0 ? { toolCallTimeoutMs: timeout } : {},
			...typeof value["failOnStartupError"] === "boolean" ? { failOnStartupError: value["failOnStartupError"] } : {},
			...Number.isInteger(startupTimeout) && startupTimeout > 0 ? { startupTimeoutMs: startupTimeout } : {},
			...Number.isInteger(closeTimeout) && closeTimeout > 0 ? { closeTimeoutMs: closeTimeout } : {},
			...typeof value["reconnectEnabled"] === "boolean" ? { reconnectEnabled: value["reconnectEnabled"] } : {},
			...Number.isInteger(reconnectAttempts) && reconnectAttempts > 0 ? { reconnectMaxAttempts: reconnectAttempts } : {},
			...Number.isInteger(reconnectInitialDelay) && reconnectInitialDelay > 0 ? { reconnectInitialDelayMs: reconnectInitialDelay } : {},
			...Number.isInteger(reconnectMaxDelay) && reconnectMaxDelay > 0 ? { reconnectMaxDelayMs: reconnectMaxDelay } : {},
			...toolLoading === "eager" || toolLoading === "on-demand" ? { toolLoading } : {},
			...oauth === void 0 ? {} : { oauth },
			...typeof value["env"] === "object" && value["env"] !== null ? { env: value["env"] } : {},
			...Array.isArray(value["keepEnv"]) ? { keepEnv: value["keepEnv"].filter((entry) => typeof entry === "string") } : {},
			...typeof value["headers"] === "object" && value["headers"] !== null ? { headers: value["headers"] } : {},
			...Array.isArray(value["keepHeaders"]) ? { keepHeaders: value["keepHeaders"].filter((entry) => typeof entry === "string") } : {}
		}
	};
}
/** Read a raw string-map field from serialized loader config (never evaluates `!!js`). */
function rawStringMap(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return {};
	const value = config[key];
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const result = {};
	for (const [name, entry] of Object.entries(value)) if (typeof entry === "string") result[name] = entry;
	return result;
}
/** Read a raw string field from serialized loader config. */
function rawString(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
	const value = config[key];
	return typeof value === "string" ? value : void 0;
}
/**
* Merge one editor submission over the existing row's RAW config for a `set`
* patch. Non-secret fields that still equal the sanitized DISPLAY view are
* "unchanged" and keep the raw value (so a redacted URL or credential-bearing
* value never round-trips); changed fields take the editor's value. env and
* headers merge key-wise: `keepEnv`/`keepHeaders` preserve raw values, listed
* entries replace or add, and unlisted raw keys are DROPPED (deleted by the
* user).
*
* @param raw - the row's serialized config (host-owned, never displayed).
* @param input - the validated editor submission.
* @param view - the sanitized display view the editor initialized from.
* @returns the merged config ready for emission.
*/
function mergeServerConfig(raw, input, view) {
	const unchanged = (editorValue, displayValue) => {
		if (editorValue === void 0) return true;
		if (displayValue === null) return false;
		return JSON.stringify(editorValue) === JSON.stringify(displayValue);
	};
	const merged = {
		serverName: input.serverName,
		transport: input.transport
	};
	if (input.transport === "stdio") {
		merged["command"] = unchanged(input.command, view.command) ? rawString(raw, "command") ?? "" : input.command;
		const rawArgs = rawStringArray(raw, "args");
		merged["args"] = unchanged(input.args, view.args) ? rawArgs : input.args ?? [];
		const cwd = unchanged(input.cwd, view.cwd) ? rawString(raw, "cwd") : input.cwd;
		if (cwd !== void 0 && cwd !== "") merged["cwd"] = cwd;
		merged["env"] = mergeStringMap(rawStringMap(raw, "env"), input.env, input.keepEnv);
	} else {
		merged["url"] = (unchanged(input.url, view.url) ? rawString(raw, "url") ?? "" : input.url) ?? "";
		merged["headers"] = mergeStringMap(rawStringMap(raw, "headers"), input.headers, input.keepHeaders);
	}
	const timeout = unchanged(input.toolCallTimeoutMs, view.toolCallTimeoutMs) ? rawNumber(raw, "toolCallTimeoutMs") : input.toolCallTimeoutMs;
	if (timeout !== void 0) merged["toolCallTimeoutMs"] = timeout;
	if ((unchanged(input.failOnStartupError, view.failOnStartupError) ? rawBoolean(raw, "failOnStartupError") : input.failOnStartupError) === true) merged["failOnStartupError"] = true;
	const startupTimeout = unchanged(input.startupTimeoutMs, view.startupTimeoutMs) ? rawNumber(raw, "startupTimeoutMs") : input.startupTimeoutMs;
	if (startupTimeout !== void 0) merged["startupTimeoutMs"] = startupTimeout;
	const closeTimeout = unchanged(input.closeTimeoutMs, view.closeTimeoutMs) ? rawNumber(raw, "closeTimeoutMs") : input.closeTimeoutMs;
	if (closeTimeout !== void 0) merged["closeTimeoutMs"] = closeTimeout;
	const reconnectEnabled = unchanged(input.reconnectEnabled, view.reconnectEnabled) ? rawNestedBoolean(raw, "reconnect", "enabled") : input.reconnectEnabled;
	const reconnectAttempts = unchanged(input.reconnectMaxAttempts, view.reconnectMaxAttempts) ? rawNestedNumber(raw, "reconnect", "maxAttempts") : input.reconnectMaxAttempts;
	const reconnectInitialDelay = unchanged(input.reconnectInitialDelayMs, view.reconnectInitialDelayMs) ? rawNestedNumber(raw, "reconnect", "initialDelayMs") : input.reconnectInitialDelayMs;
	const reconnectMaxDelay = unchanged(input.reconnectMaxDelayMs, view.reconnectMaxDelayMs) ? rawNestedNumber(raw, "reconnect", "maxDelayMs") : input.reconnectMaxDelayMs;
	const reconnect = {};
	if (reconnectEnabled !== void 0) reconnect["enabled"] = reconnectEnabled;
	if (reconnectAttempts !== void 0) reconnect["maxAttempts"] = reconnectAttempts;
	if (reconnectInitialDelay !== void 0) reconnect["initialDelayMs"] = reconnectInitialDelay;
	if (reconnectMaxDelay !== void 0) reconnect["maxDelayMs"] = reconnectMaxDelay;
	if (Object.keys(reconnect).length > 0) merged["reconnect"] = reconnect;
	if (input.oauth === null) delete merged["oauth"];
	else if (input.oauth === void 0) {
		const preservedOAuth = rawRecord(raw, "oauth");
		if (preservedOAuth !== void 0) merged["oauth"] = preservedOAuth;
	} else merged["oauth"] = input.oauth;
	const toolLoading = unchanged(input.toolLoading, view.toolLoading) ? rawString(raw, "toolLoading") : input.toolLoading;
	if (toolLoading !== void 0) merged["toolLoading"] = toolLoading;
	return merged;
}
/** Merge one string map with keep semantics. */
function mergeStringMap(raw, entries, keep) {
	const kept = new Set(keep ?? []);
	const result = {};
	for (const [key, rawValue] of Object.entries(raw)) if (kept.has(key)) result[key] = rawValue;
	for (const [key, value] of Object.entries(entries ?? {})) result[key] = value;
	return result;
}
/** Read a raw string-array field from serialized loader config. */
function rawStringArray(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return [];
	const value = config[key];
	if (!Array.isArray(value)) return [];
	return value.filter((entry) => typeof entry === "string");
}
/** Read a raw number field from serialized loader config. */
function rawNumber(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
	const value = config[key];
	return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
/** Read a raw boolean field from serialized loader config. */
function rawBoolean(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
	const value = config[key];
	return typeof value === "boolean" ? value : void 0;
}
/** Read one nested number field from serialized loader config. */
function rawNestedNumber(config, parent, key) {
	return rawNumber(rawRecord(config, parent), key);
}
/** Read one nested boolean field from serialized loader config. */
function rawNestedBoolean(config, parent, key) {
	return rawBoolean(rawRecord(config, parent), key);
}
/** Read one raw object field; arrays and non-objects are omitted. */
function rawRecord(config, key) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
	const value = config[key];
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
/** Assemble one validated config's serialized row config (for `add`). */
function materializeConfig(input) {
	const config = {
		serverName: input.serverName,
		transport: input.transport
	};
	if (input.transport === "stdio") {
		config["command"] = input.command ?? "";
		config["args"] = input.args ?? [];
		if (input.cwd !== void 0 && input.cwd !== "") config["cwd"] = input.cwd;
		if (Object.keys(input.env ?? {}).length > 0) config["env"] = { ...input.env };
	} else {
		config["url"] = input.url ?? "";
		if (Object.keys(input.headers ?? {}).length > 0) config["headers"] = { ...input.headers };
	}
	if (input.toolCallTimeoutMs !== void 0) config["toolCallTimeoutMs"] = input.toolCallTimeoutMs;
	if (input.failOnStartupError === true) config["failOnStartupError"] = true;
	if (input.startupTimeoutMs !== void 0) config["startupTimeoutMs"] = input.startupTimeoutMs;
	if (input.closeTimeoutMs !== void 0) config["closeTimeoutMs"] = input.closeTimeoutMs;
	const reconnect = {};
	if (input.reconnectEnabled !== void 0) reconnect["enabled"] = input.reconnectEnabled;
	if (input.reconnectMaxAttempts !== void 0) reconnect["maxAttempts"] = input.reconnectMaxAttempts;
	if (input.reconnectInitialDelayMs !== void 0) reconnect["initialDelayMs"] = input.reconnectInitialDelayMs;
	if (input.reconnectMaxDelayMs !== void 0) reconnect["maxDelayMs"] = input.reconnectMaxDelayMs;
	if (Object.keys(reconnect).length > 0) config["reconnect"] = reconnect;
	if (input.toolLoading !== void 0) config["toolLoading"] = input.toolLoading;
	if (input.oauth !== void 0 && input.oauth !== null) config["oauth"] = input.oauth;
	return config;
}
/** Default entry id the console assigns to a new server row. */
function defaultEntryId(serverName) {
	return `mcp-${serverName}`;
}
/** A fresh unique entry id for `add` given the ids already in the profile. */
function nextEntryId(serverName, existingIds) {
	const base = defaultEntryId(serverName);
	if (!existingIds.has(base)) return base;
	for (let index = 2; index < 1e3; index += 1) {
		const candidate = `${base}-${index}`;
		if (!existingIds.has(candidate)) return candidate;
	}
	throw new Error("dsh-mcp-panel: cannot allocate a unique entry id");
}
/**
* Resolve and validate one wire op into a fully materialized row config.
*
* @param op - the wire op (untrusted JSON from the client).
* @param rawFor - loader rows' raw configs keyed by entry id (host-owned).
* @param viewFor - the sanitized display views keyed by entry id.
* @param existingIds - every entry id already in the profile.
* @returns the resolved op, or validation issues.
*/
function resolvePatchOp(op, rawFor, viewFor, existingIds) {
	if (typeof op !== "object" || op === null || Array.isArray(op)) return {
		ok: false,
		issues: [{
			code: "config-malformed",
			text: "Patch operation must be a JSON object."
		}]
	};
	const candidate = op;
	const kind = candidate["kind"];
	if (kind === "add") {
		const validated = validateServerConfig(candidate["config"]);
		if (!validated.ok) return validated;
		return {
			ok: true,
			op: {
				kind: "add",
				entryId: nextEntryId(validated.config.serverName, existingIds),
				rowConfig: materializeConfig(validated.config)
			}
		};
	}
	if (kind === "edit" || kind === "disable" || kind === "enable") {
		const entryId = candidate["entryId"];
		if (typeof entryId !== "string" || entryId === "") return {
			ok: false,
			issues: [{
				code: "config-malformed",
				text: `patch "${kind}" requires the row's entryId.`
			}]
		};
		if (!rawFor.has(entryId)) return {
			ok: false,
			issues: [{
				code: "config-malformed",
				text: `unknown entryId "${entryId}".`
			}]
		};
		if (kind === "disable" || kind === "enable") return {
			ok: true,
			op: {
				kind,
				entryId
			}
		};
		const validated = validateServerConfig(candidate["config"]);
		if (!validated.ok) return validated;
		const view = viewFor.get(entryId);
		if (view === void 0) return {
			ok: false,
			issues: [{
				code: "config-malformed",
				text: `no display view for "${entryId}".`
			}]
		};
		return {
			ok: true,
			op: {
				kind: "edit",
				entryId,
				rowConfig: mergeServerConfig(rawFor.get(entryId), validated.config, view),
				preserved: preservedValues(validated.config, view, rawFor.get(entryId))
			}
		};
	}
	return {
		ok: false,
		issues: [{
			code: "config-malformed",
			text: `unknown patch kind ${JSON.stringify(kind)}.`
		}]
	};
}
/**
* The values whose raw form survives a merge: env/header keys listed in
* `keepEnv`/`keepHeaders` and present on the raw row (without a new editor
* value), plus a URL that still equals its sanitized display form.
*
* @param input - the validated editor submission.
* @param view - the sanitized display view the editor initialized from.
* @param raw - the row's serialized config (host-owned).
* @returns the preserved flags (all empty/false when nothing is carried over).
*/
function preservedValues(input, view, raw) {
	const rawEnv = rawStringMap(raw, "env");
	const rawHeaders = rawStringMap(raw, "headers");
	return {
		envKeys: (input.keepEnv ?? []).filter((key) => Object.hasOwn(rawEnv, key) && input.env?.[key] === void 0),
		headerKeys: (input.keepHeaders ?? []).filter((key) => Object.hasOwn(rawHeaders, key) && input.headers?.[key] === void 0),
		url: input.transport === "streamable-http" && view.url !== null && input.url === view.url
	};
}
/**
* Copy one resolved operation with preserved raw secret values masked. Used
* ONLY for preview rendering: the write path re-renders the unmasked op and
* appends the real values host-side.
*
* @param op - the resolved (raw) operation.
* @returns the display-safe operation (same kind and ids).
*/
function redactPatchOp(op) {
	if (op.kind === "add") {
		const rowConfig = { ...op.rowConfig };
		if (typeof rowConfig["url"] === "string" && rowConfig["url"].trim() !== "") rowConfig["url"] = sanitizeUrl(rowConfig["url"]);
		if (typeof rowConfig["headers"] === "object" && rowConfig["headers"] !== null && !Array.isArray(rowConfig["headers"])) rowConfig["headers"] = redactStringMap(rowConfig["headers"], Object.keys(rowConfig["headers"]));
		if (typeof rowConfig["env"] === "object" && rowConfig["env"] !== null && !Array.isArray(rowConfig["env"])) {
			const secretEnvKeys = Object.keys(rowConfig["env"]).filter((k) => /(?:token|secret|key|password|passwd|auth)/iu.test(k));
			if (secretEnvKeys.length > 0) rowConfig["env"] = redactStringMap(rowConfig["env"], secretEnvKeys);
		}
		return {
			...op,
			rowConfig
		};
	}
	if (op.kind !== "edit") return op;
	const { envKeys, headerKeys, url } = op.preserved;
	const rowConfig = { ...op.rowConfig };
	if (typeof rowConfig["url"] === "string" && rowConfig["url"].trim() !== "") rowConfig["url"] = sanitizeUrl(rowConfig["url"]);
	else if (url && typeof rowConfig["url"] === "string") rowConfig["url"] = sanitizeUrl(rowConfig["url"]);
	if (envKeys.length > 0) rowConfig["env"] = redactStringMap(rowConfig["env"], envKeys);
	if (headerKeys.length > 0) rowConfig["headers"] = redactStringMap(rowConfig["headers"], headerKeys);
	return {
		...op,
		rowConfig
	};
}
/** Mask the listed values of one string-map field, leaving every other entry. */
function redactStringMap(value, keys) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
	const result = { ...value };
	for (const key of keys) if (Object.hasOwn(result, key)) result[key] = "***";
	return result;
}
/** A one-line comment stamp marking a console-generated operation block. */
function patchComment(op, now = /* @__PURE__ */ new Date()) {
	const date = now.toISOString().slice(0, 10);
	switch (op.kind) {
		case "add": return `dsh-mcp-panel: add server (${date})`;
		case "edit": return `dsh-mcp-panel: edit server ${op.entryId} (${date})`;
		case "disable": return `dsh-mcp-panel: remove server ${op.entryId} — disabled (no runtime remove exists; re-enable with /mcp <server> enable) (${date})`;
		case "enable": return `dsh-mcp-panel: re-enable server ${op.entryId} (${date})`;
	}
}
/**
* Emit one resolved op as a loader patch fragment (valid YAML, append-only).
* Generated fragments never contain `!!js` expressions; values are plain
* strings emitted with conservative quoting.
*
* @param op - the resolved operation.
* @param now - timestamp anchor (tests pass a fixed date).
* @returns the YAML fragment (no trailing newline; callers append one).
*/
function renderPatchFragment(op, now = /* @__PURE__ */ new Date()) {
	const lines = [`# ${patchComment(op, now)}`];
	switch (op.kind) {
		case "add":
			lines.push("- insert:", `    - id: ${yamlScalar(op.entryId)}`, `      name: ${yamlScalar(MCP_CLIENT_MODULE)}`);
			emitBlock(lines, "      config:", op.rowConfig, 8);
			return lines.join("\n");
		case "edit":
			lines.push(`- id: ${yamlScalar(op.entryId)}`, `  name: ${yamlScalar(MCP_CLIENT_MODULE)}`);
			emitBlock(lines, "  config:", op.rowConfig, 4);
			return lines.join("\n");
		case "disable":
		case "enable":
			lines.push(`- id: ${yamlScalar(op.entryId)}`, `  name: ${yamlScalar(MCP_CLIENT_MODULE)}`, `  disabled: ${op.kind === "disable" ? "true" : "false"}`);
			return lines.join("\n");
	}
}
/** Emit a config object block under one `key:` line at a fixed indent. */
function emitBlock(lines, keyLine, value, indent) {
	const entries = Object.entries(value);
	if (entries.length === 0) {
		lines.push(`${keyLine} {}`);
		return;
	}
	lines.push(keyLine);
	const pad = " ".repeat(indent);
	for (const [key, entry] of entries) emitValue(lines, `${pad}${yamlScalar(key)}`, entry, indent);
}
/** Emit one JSON-ish value under a `key` prefix. */
function emitValue(lines, key, value, indent) {
	if (typeof value === "string") {
		lines.push(`${key}: ${yamlScalar(value)}`);
		return;
	}
	if (typeof value === "number" || typeof value === "boolean") {
		lines.push(`${key}: ${String(value)}`);
		return;
	}
	if (Array.isArray(value)) {
		if (value.length === 0) {
			lines.push(`${key}: []`);
			return;
		}
		lines.push(`${key}:`);
		for (const entry of value) if (typeof entry === "string") lines.push(`${" ".repeat(indent + 2)}- ${yamlScalar(entry)}`);
		else lines.push(`${" ".repeat(indent + 2)}- ${JSON.stringify(entry)}`);
		return;
	}
	if (typeof value === "object" && value !== null) {
		emitBlock(lines, `${key}:`, value, indent + 2);
		return;
	}
	lines.push(`${key}: ${JSON.stringify(value)}`);
}
/** YAML vocabulary values that would change type when emitted plain. */
const RESERVED_WORDS = /* @__PURE__ */ new Set([
	"true",
	"false",
	"null",
	"yes",
	"no",
	"on",
	"off",
	"~",
	"y",
	"n"
]);
/**
* Quote one string for YAML emission. Plain-safe scalars stay plain;
* everything else is single-quoted (JSON double-quoting for control
* characters). Ambiguous scalars (`true`, `1e3`, `-y`) are always quoted so
* the round-trip keeps the string type.
*/
function yamlScalar(value) {
	if (value === "") return "''";
	if (/^[A-Za-z][A-Za-z0-9_./@%+=,:-]*$/u.test(value) && !RESERVED_WORDS.has(value.toLocaleLowerCase())) return value;
	if (/\p{Cc}/u.test(value)) return JSON.stringify(value);
	return `'${value.replaceAll("'", "''")}'`;
}
string();
//#endregion
//#region src/write.ts
/**
* Profile patch-layer writes for the console. APPEND-ONLY by design: the
* console never rewrites `cordis.patch.yml` — it appends one generated
* operation block at a time, after copying the current file to a timestamped
* backup. The Loader applies patch lists in order, so an appended operation
* is the effective configuration; user comments and unrelated rows stay
* byte-for-byte untouched. Backups are pruned to the newest `backupCount`.
*
* Every write is reversible: the backup restores the previous state, and an
* appended block can be hand-removed to undo.
*
* @module dsh-mcp-panel/write
*/
/** Backup filename suffix: `<file>.bak-<epoch-ms>`. */
const BACKUP_SUFFIX = ".bak-";
/** Last backup stamp allocated by this process (no same-millisecond collisions). */
let lastBackupStamp = 0;
/** Per-file async serialization queue to prevent concurrent patch writes clobbering each other. */
const fileLocks = /* @__PURE__ */ new Map();
function withFileLock(filePath, task) {
	const key = resolve(filePath);
	const next = (fileLocks.get(key) ?? Promise.resolve()).catch(() => void 0).then(task);
	fileLocks.set(key, next);
	next.finally(() => {
		if (fileLocks.get(key) === next) fileLocks.delete(key);
	}).catch(() => void 0);
	return next;
}
/** Fresh-file header when the patch layer does not exist yet. */
const FRESH_FILE_HEADER = `# dsh-mcp-panel managed patch layer (created by the MCP console).
# Operations are APPEND-ONLY: the console never rewrites existing content.
`;
/**
* Copy the current patch file to a timestamped backup, append one fragment,
* and prune backups beyond `backupCount` (newest kept). Creates the file with
* an empty list header when it does not exist.
*
* @param filePath - absolute path of the profile patch layer.
* @param fragment - the generated YAML block (no trailing newline needed).
* @param backupCount - backups retained (>= 1).
* @param hooks - pre-append audit hook (runs after the backup exists).
* @returns the backup path, bytes appended, and the rollback handle.
* @throws when any file operation fails; nothing is partially applied after
*   the backup step (backup → append, in that order).
*/
async function appendPatchFragment(filePath, fragment, backupCount, hooks) {
	return withFileLock(filePath, async () => {
		let existing = true;
		try {
			await readFile(filePath, "utf8");
		} catch (error) {
			if (error?.code !== "ENOENT") throw error;
			existing = false;
		}
		if (existing) {
			const backupPath = nextBackupPath(filePath);
			await copyFile(filePath, backupPath);
			await hooks?.beforeAppend?.({ backupPath });
			const bytes = await appendFragment(filePath, fragment);
			await pruneBackups(filePath, backupCount);
			return {
				backupPath,
				bytes,
				createdFile: false,
				restore: () => restoreFromBackup(filePath, backupPath)
			};
		}
		await writeFile(filePath, FRESH_FILE_HEADER, {
			encoding: "utf8",
			mode: 384
		});
		const backupPath = nextBackupPath(filePath);
		await copyFile(filePath, backupPath);
		await hooks?.beforeAppend?.({ backupPath });
		const bytes = await appendFragment(filePath, fragment);
		await pruneBackups(filePath, backupCount);
		return {
			backupPath,
			bytes,
			createdFile: true,
			restore: () => removeCreatedFile(filePath, backupPath)
		};
	});
}
/** Allocate a strictly increasing timestamped backup path for one patch layer. */
function nextBackupPath(filePath) {
	lastBackupStamp = Math.max(Date.now(), lastBackupStamp + 1);
	return `${filePath}${BACKUP_SUFFIX}${lastBackupStamp}`;
}
/** Restore an existing patch layer from the backup this write created. */
async function restoreFromBackup(filePath, backupPath) {
	try {
		await copyFile(backupPath, filePath);
		return {
			restored: true,
			detail: `restored ${filePath} from ${backupPath}`
		};
	} catch (error) {
		return {
			restored: false,
			detail: `could not restore ${filePath} from ${backupPath}: ${errorText(error)}`
		};
	}
}
/** Undo a write that created the patch layer: its pre-write state was absent. */
async function removeCreatedFile(filePath, backupPath) {
	try {
		await unlink(filePath);
		return {
			restored: true,
			detail: `removed ${filePath} (created by this write; pre-write state was absent; scaffold backup: ${backupPath})`
		};
	} catch (error) {
		if (error?.code === "ENOENT") return {
			restored: true,
			detail: `${filePath} is already absent`
		};
		return {
			restored: false,
			detail: `could not remove ${filePath}: ${errorText(error)}`
		};
	}
}
/** One-line message for an unknown thrown value. */
function errorText(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* A patch layer that only contains an empty root list (`[]`) plus comments is
* not a valid prefix for an appended operation: `[]` ends the YAML document.
* Removing that one sentinel is the only rewrite this module performs; any
* real row keeps the append-only guarantee.
*/
function stripEmptyRootList(content) {
	const lines = content.split("\n");
	let emptyRoot = false;
	for (const line of lines) {
		const trimmed = line.trim();
		if (trimmed === "" || trimmed.startsWith("#")) continue;
		if (trimmed === "[]") {
			emptyRoot = true;
			continue;
		}
		return content;
	}
	if (!emptyRoot) return content;
	return lines.filter((line) => line.trim() !== "[]").join("\n");
}
/** Append one fragment atomically via temp file + rename, normalizing a trailing newline first. */
async function appendFragment(filePath, fragment) {
	const base = stripEmptyRootList(await readFile(filePath, "utf8"));
	const normalized = base.endsWith("\n") ? base : `${base}\n`;
	const block = normalized.endsWith("\n\n") || normalized === "" ? `${fragment}\n` : `\n${fragment}\n`;
	const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
	try {
		await writeFile(tmpPath, `${normalized}${block}`, {
			encoding: "utf8",
			mode: 384
		});
		await rename(tmpPath, filePath);
	} catch (err) {
		await unlink(tmpPath).catch(() => void 0);
		throw err;
	}
	if (!(await readFile(filePath, "utf8")).includes(fragment)) throw new Error("dsh-mcp-panel: the appended patch fragment could not be read back — the write is suspect; inspect the file before retrying");
	return Buffer.byteLength(block, "utf8");
}
/** Keep only the newest `keep` `*.bak-*` siblings of `filePath`. */
async function pruneBackups(filePath, keep) {
	const dir = join(filePath, "..");
	const prefix = filePath.slice(dir.length + 1) + BACKUP_SUFFIX;
	let names;
	try {
		names = (await readdir(dir)).filter((name) => name.startsWith(prefix));
	} catch {
		return;
	}
	if (names.length <= keep) return;
	const sorted = names.map((name) => ({
		name,
		stamp: Number(name.slice(prefix.length))
	})).filter((entry) => Number.isFinite(entry.stamp)).sort((left, right) => right.stamp - left.stamp);
	for (const entry of sorted.slice(keep)) try {
		await unlink(join(dir, entry.name));
	} catch {}
}
/** The read result for a host/profile without any MCP manager. */
const NO_MANAGER = Object.freeze({
	mode: "absent",
	readable: false,
	servers: []
});
/** Read one plain object field without trusting the value's type. */
function field(value, key) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
	return value[key];
}
/** Whether a value is a plain (non-array, non-null) object. */
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Read a finite integer field; anything else is unknown. */
function intField(value, key) {
	const raw = field(value, key);
	return typeof raw === "number" && Number.isFinite(raw) ? Math.floor(raw) : null;
}
/** Read a non-empty string field; anything else is unknown. */
function textField(value, key) {
	const raw = field(value, key);
	return typeof raw === "string" && raw !== "" ? raw : null;
}
/**
* Resolve one service by name without assuming the host line declares it on
* the context type: older hosts have no `mcpManager` at all, and the panel
* must not hard-depend on the manager package's declarations.
*/
function serviceOf(ctx, name) {
	try {
		const lookup = ctx.get;
		return typeof lookup === "function" ? lookup.call(ctx, name) : void 0;
	} catch {
		return;
	}
}
/** Read the durable `enabled` intent of one raw manager entry. */
function entryEnabled(entry) {
	const raw = field(entry, "enabled");
	return typeof raw === "boolean" ? raw : null;
}
/** Assemble one status-facts value with the panel's honest unknown defaults. */
function factsOf(overrides) {
	return {
		attempt: -1,
		maxAttempts: -1,
		delayMs: null,
		failure: null,
		waitingReason: null,
		lastError: null,
		connectedAt: null,
		toolCount: null,
		mountFailed: false,
		enabled: null,
		...overrides
	};
}
/**
* Map one raw manager status onto the panel vocabulary. Manager states the
* panel cannot represent degrade to `unknown` rather than inventing a state;
* `failed` reasons split into a connection-terminal state (`exhausted`) and
* manager-owned mount/cleanup failures (rendered as a failed Cordis fiber).
*
* @param raw - unvalidated response of `list()`.
* @param now - epoch ms used to derive the remaining backoff delay.
* @param entry - the server's raw config entry (enabled intent), or undefined.
* @returns the projected facts, or null when the payload is not status-shaped.
*/
function mapManagerStatus(raw, now, entry) {
	const state = textField(raw, "state");
	if (state === null) return null;
	const enabled = entryEnabled(entry);
	switch (state) {
		case "connected": return factsOf({
			phase: "connected",
			attempt: 0,
			connectedAt: intField(raw, "connectedAt"),
			toolCount: intField(raw, "toolCount"),
			enabled: enabled ?? true
		});
		case "connecting": return factsOf({
			phase: "connecting",
			attempt: intField(raw, "attempt") ?? -1,
			enabled: enabled ?? true
		});
		case "reconnecting": {
			const nextRetryAtMs = intField(raw, "nextRetryAtMs");
			return factsOf({
				phase: "waiting",
				attempt: intField(raw, "attempt") ?? -1,
				maxAttempts: intField(raw, "maxAttempts") ?? -1,
				delayMs: nextRetryAtMs === null ? null : Math.max(0, nextRetryAtMs - now),
				lastError: textField(raw, "lastError"),
				enabled: enabled ?? true
			});
		}
		case "disabled": return factsOf({
			phase: "disabled",
			enabled: false
		});
		case "closed": return factsOf({
			phase: "disposed",
			enabled
		});
		case "waiting-credentials": return factsOf({
			phase: "waiting-credentials",
			lastError: textField(raw, "lastError"),
			enabled: enabled ?? true
		});
		case "waiting-authorization": return factsOf({
			phase: "waiting-authorization",
			waitingReason: waitReasonOf(raw),
			lastError: textField(raw, "lastError"),
			enabled: enabled ?? true
		});
		case "failed": {
			const reason = textField(raw, "reason");
			if (reason === "load" || reason === "cleanup") {
				const result = field(raw, "result");
				return factsOf({
					phase: "failed",
					failure: reason,
					mountFailed: true,
					lastError: reason === "load" ? textField(raw, "lastError") : textField(result, "cleanupError") ?? (field(result, "closeConfirmed") === false ? "transport closure was not confirmed" : "cleanup did not complete"),
					enabled: enabled ?? true
				});
			}
			const lastError = textField(raw, "lastError") ?? (reason === "unclosed-generation" ? "transport closure or local cleanup was not confirmed" : reason === "reconnect-disabled" ? "connection lost with reconnect disabled" : null);
			if (reason === "gave-up") return factsOf({
				phase: "exhausted",
				failure: "gave-up",
				lastError,
				enabled: enabled ?? true
			});
			if (reason === "reconnect-disabled" || reason === "unclosed-generation") return factsOf({
				phase: "failed",
				failure: reason,
				lastError,
				enabled: enabled ?? true
			});
			return factsOf({
				phase: "failed",
				lastError,
				enabled: enabled ?? true
			});
		}
		default: return factsOf({
			phase: "unknown",
			enabled
		});
	}
}
/** Known explicit-authorization phases exposed by the manager list view. */
const AUTH_PHASES = /* @__PURE__ */ new Set([
	"starting",
	"waiting-browser",
	"exchanging",
	"committing",
	"authorized",
	"cancelled",
	"failed"
]);
/**
* Project one manager `authorization` value onto the panel vocabulary. A
* malformed value is omitted rather than allowed to poison the strict wire
* codec; the authorization attempt is optional and temporary.
*
* @param raw - unvalidated `authorization` field from a manager list view.
* @returns the sanitized-shape attempt, or null.
*/
function mapManagerAuthorization(raw) {
	if (!isRecord(raw)) return null;
	const id = textField(raw, "id");
	const phase = textField(raw, "phase");
	if (id === null || phase === null || !AUTH_PHASES.has(phase)) return null;
	return {
		id,
		phase,
		authorizationUrl: textField(raw, "authorizationUrl"),
		lastError: textField(raw, "lastError")
	};
}
/** Map the official OAuth wait reason, or null when absent/unknown. */
function waitReasonOf(raw) {
	const reason = textField(raw, "reason");
	return reason === "missing" || reason === "expired" || reason === "binding" || reason === "rejected" || reason === "scope" ? reason : null;
}
/** Read the configured `servers` dictionary of a manager-shaped config. */
function serversDictionary(config) {
	const raw = field(config, "servers");
	if (isRecord(raw) && !("__jsExpr" in raw)) return raw;
	if (raw === void 0 || raw === null) return {};
}
/** Read every Loader entry the manager scan cares about, tolerating any loader shape. */
function loaderEntries(ctx) {
	try {
		const loader = serviceOf(ctx, "loader");
		if (loader === void 0 || typeof loader.entries !== "function") return [];
		const entries = [];
		for (const raw of loader.entries()) {
			if (!isRecord(raw)) continue;
			const options = field(raw, "options");
			if (!isRecord(options)) continue;
			const name = field(options, "name");
			if (typeof name !== "string") continue;
			entries.push({
				disabled: field(raw, "disabled") === true,
				options: {
					id: typeof options["id"] === "string" ? options["id"] : "",
					name,
					...options["config"] === void 0 ? {} : { config: options["config"] }
				}
			});
		}
		return entries;
	} catch {
		return [];
	}
}
/** Build rows from the manager service: configured entries, then listed registrations. */
function readServiceRows(service, loaderServerRows, now) {
	const seam = service;
	const byName = /* @__PURE__ */ new Map();
	let readable = false;
	const servers = seam.config?.servers;
	const volatile = servers !== void 0 && typeof servers === "object" && servers !== null ? servers.get : void 0;
	let dictionary;
	try {
		dictionary = serversDictionary({ servers: typeof volatile === "function" ? volatile.call(servers) : servers });
		if (dictionary !== void 0) readable = true;
	} catch {
		dictionary = void 0;
	}
	if (dictionary !== void 0) for (const [name, entry] of Object.entries(dictionary)) byName.set(name, {
		name,
		configured: true,
		entrySource: "config",
		entry,
		status: null,
		authorization: null
	});
	try {
		const raw = typeof seam.list === "function" ? seam.list() : void 0;
		if (Array.isArray(raw)) {
			readable = true;
			for (const view of raw) {
				const name = field(view, "name");
				if (typeof name !== "string" || name === "") continue;
				const existing = byName.get(name);
				byName.set(name, {
					name,
					configured: field(view, "configured") !== false,
					entrySource: existing?.entrySource ?? "registered",
					entry: existing?.entry,
					status: mapManagerStatus(field(view, "status"), now, existing?.entry),
					authorization: mapManagerAuthorization(field(view, "authorization"))
				});
			}
		}
	} catch {}
	for (const row of loaderServerRows) {
		const existing = byName.get(row.name);
		if (existing === void 0) byName.set(row.name, { ...row });
		else if (existing.entry === void 0) byName.set(row.name, {
			...existing,
			entry: row.entry,
			entrySource: "server-row"
		});
	}
	return {
		readable,
		rows: [...byName.values()]
	};
}
/** Read manager servers from Loader rows only (host without the manager service). */
function readLoaderRows(managerRows, serverRows) {
	const byName = /* @__PURE__ */ new Map();
	for (const row of managerRows) byName.set(row.name, row);
	for (const row of serverRows) if (!byName.has(row.name)) byName.set(row.name, row);
	return [...byName.values()];
}
/**
* Read the MCP manager's server fleet. Prefers the live service; when the
* service is not composed (older host line, or the manager row failed to
* mount) the manager and server Loader rows are parsed instead, so a profile
* that declares servers but cannot mount the service is still reported
* honestly instead of reading as "nothing configured".
*
* @param ctx - host context carrying the optional manager service and loader.
* @returns mode, readability, and the sorted server rows.
*/
function readMcpManager(ctx) {
	const now = Date.now();
	const entries = loaderEntries(ctx);
	const managerRowEntries = [];
	const serverRowEntries = [];
	let managerRowSeen = false;
	let managerDictionaryReadable = false;
	for (const entry of entries) if (entry.options.name === "@deepseek-ai/dsh-mcp-manager") {
		managerRowSeen = true;
		const dictionary = serversDictionary(entry.options.config);
		if (dictionary === void 0) continue;
		managerDictionaryReadable = true;
		for (const [name, value] of Object.entries(dictionary)) managerRowEntries.push({
			name,
			configured: true,
			entrySource: "config",
			entry: value,
			status: entry.disabled ? factsOf({
				phase: "disposed",
				enabled: false
			}) : null,
			authorization: null
		});
	} else if (entry.options.name === "@deepseek-ai/dsh-mcp-manager/server") {
		const config = entry.options.config;
		const name = textField(config, "serverName");
		if (name === null) continue;
		serverRowEntries.push({
			name,
			configured: true,
			entrySource: "server-row",
			entry: entry.disabled && isRecord(config) ? {
				...config,
				enabled: false
			} : config,
			status: entry.disabled ? factsOf({
				phase: "disposed",
				enabled: false
			}) : null,
			authorization: null
		});
	}
	const service = serviceOf(ctx, "mcpManager");
	if (service !== null && (typeof service === "object" || typeof service === "function")) {
		const read = readServiceRows(service, serverRowEntries, now);
		return {
			mode: "service",
			readable: read.readable || managerDictionaryReadable || serverRowEntries.length > 0,
			servers: sortRows(read.rows)
		};
	}
	if (!(managerRowSeen || serverRowEntries.length > 0)) return NO_MANAGER;
	return {
		mode: "loader",
		readable: managerDictionaryReadable || serverRowEntries.length > 0,
		servers: sortRows(readLoaderRows(managerRowEntries, serverRowEntries))
	};
}
/**
* Locate the manager row that owns the `config.servers` dictionary.
* Settings exposes that row under its Loader id, which is also the settings
* namespace a manager write needs; rows can be disabled and absent from the
* live service, so the Loader remains the source for the namespace identity.
*
* @param ctx - host context carrying the Loader.
* @returns the manager row info, or undefined when no manager row is composed.
*/
function managerEntryOf(ctx) {
	for (const entry of loaderEntries(ctx)) {
		if (entry.options.name !== "@deepseek-ai/dsh-mcp-manager") continue;
		return {
			entryId: entry.options.id,
			disabled: entry.disabled,
			config: entry.options.config
		};
	}
}
/** Sort rows by server name for deterministic snapshots. */
function sortRows(rows) {
	return [...rows].filter((row) => row.name !== "").sort((left, right) => left.name < right.name ? -1 : 1).map(({ name, configured, entrySource, entry, status, authorization }) => ({
		name,
		configured,
		entrySource,
		entry,
		status,
		authorization
	}));
}
/**
* The manager's public `probe` action for one server, or undefined when the
* service is absent or does not expose the operation.
*
* @param ctx - host context.
* @returns a structural probe function, or undefined.
*/
function managerProbeOf(ctx) {
	const service = serviceOf(ctx, "mcpManager");
	if (service === null || typeof service !== "object" && typeof service !== "function") return void 0;
	const probe = service.probe;
	if (typeof probe !== "function") return void 0;
	return (name, options) => probe.call(service, name, options);
}
/**
* The manager's public `restart` operation for one server, or undefined when
* the service is absent or does not expose it.
*
* @param ctx - host context.
* @returns the restart function, or undefined.
*/
function managerRestartOf(ctx) {
	const service = serviceOf(ctx, "mcpManager");
	if (service === null || typeof service !== "object" && typeof service !== "function") return void 0;
	const restart = service.restart;
	if (typeof restart !== "function") return void 0;
	return (name) => restart.call(service, name);
}
/**
* The manager's Host-only OAuth operations. The browser never names an
* arbitrary server directly to the manager; this panel currently exposes them
* behind its own owner-only Remote surface.
*
* @param ctx - host context.
* @returns the operations, or undefined when the manager lacks them.
*/
function managerAuthorizationOf(ctx) {
	const service = serviceOf(ctx, "mcpManager");
	if (service === null || typeof service !== "object" && typeof service !== "function") return void 0;
	const face = service;
	if (typeof face.startAuthorization !== "function" || typeof face.cancelAuthorization !== "function" || typeof face.signOut !== "function") return void 0;
	return {
		start: (name) => face.startAuthorization.call(service, name),
		cancel: (name, attemptId) => face.cancelAuthorization.call(service, name, attemptId),
		signOut: (name) => face.signOut.call(service, name)
	};
}
//#endregion
//#region src/manager-config.ts
/**
* Pure manager-configuration operations: parse the console's manager CRUD
* JSON, validate the official client fields, turn an editor submission into a
* `config.servers` entry, and redact a review copy of that entry.
*
* The manager's `config.servers` is a complete dictionary owned by the
* manager Loader entry. The Host writes it through Settings path operations;
* this module never touches a file and never resolves credentials.
*
* @module dsh-mcp-panel/manager-config
*/
/** Read one string field from an untrusted object. */
function stringField(record, key) {
	const value = record[key];
	return typeof value === "string" ? value : void 0;
}
/**
* Parse and validate one manager CRUD operation JSON. `add` takes the server
* name from `config.serverName`; `edit` requires the config's server name to
* match the addressed key (rename through the manager dictionary is refused,
* because it would silently discard the old OAuth grant identity).
*
* @param opJson - untrusted JSON text.
* @returns the validated operation.
* @throws with a user-readable message on malformed or invalid input.
*/
function parseManagerOperation(opJson) {
	let raw;
	try {
		raw = JSON.parse(opJson);
	} catch {
		throw new Error("dsh-mcp-panel: manager operation is not valid JSON");
	}
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("dsh-mcp-panel: manager operation must be a JSON object");
	const record = raw;
	const kind = record["kind"];
	if (kind !== "add" && kind !== "edit" && kind !== "remove" && kind !== "enable" && kind !== "disable") throw new Error("dsh-mcp-panel: manager operation kind must be add, edit, remove, enable, or disable");
	if (kind === "add" || kind === "edit") {
		const validated = validateServerConfig(record["config"]);
		if (!validated.ok) throw new Error(`dsh-mcp-panel: manager server config invalid — ${validated.issues.map((issue) => issue.text).join(" ")}`);
		const serverName = stringField(record, "serverName") ?? validated.config.serverName;
		if (serverName !== validated.config.serverName) throw new Error("dsh-mcp-panel: serverName must match config.serverName");
		if (kind === "edit" && record["serverName"] === void 0) throw new Error("dsh-mcp-panel: editing a manager server cannot rename it — remove and add it under the new name instead");
		const enabled = record["enabled"];
		if (enabled !== void 0 && typeof enabled !== "boolean") throw new Error("dsh-mcp-panel: manager operation enabled must be a boolean");
		return {
			kind,
			serverName,
			config: validated.config,
			...typeof enabled === "boolean" ? { enabled } : {}
		};
	}
	const serverName = stringField(record, "serverName");
	if (serverName === void 0 || serverName === "") throw new Error("dsh-mcp-panel: manager operation requires a non-empty serverName");
	return {
		kind,
		serverName
	};
}
/** Copy a value through JSON so a preview cannot mutate the live entry. */
function jsonClone(value) {
	return JSON.parse(JSON.stringify(value));
}
/**
* Convert one validated/merged client-shaped config into the flat manager
* entry (`serverName` is the dictionary key and is deliberately omitted).
* Loader-only fields (fail-fast, instructions budgets, expressions) never
* cross into a manager entry.
*
* @param config - merged or materialized config.
* @param enabled - durable enabled intent from the existing entry/add.
* @returns the manager entry value ready for `servers.<name>`.
*/
function toManagerEntry(config, enabled) {
	const transport = config["transport"] === "streamable-http" ? "streamable-http" : "stdio";
	const entry = {
		transport,
		enabled
	};
	if (transport === "stdio") {
		entry["command"] = typeof config["command"] === "string" ? config["command"] : "";
		entry["args"] = Array.isArray(config["args"]) ? [...config["args"]] : [];
		entry["env"] = jsonClone(typeof config["env"] === "object" && config["env"] !== null && !Array.isArray(config["env"]) ? config["env"] : {});
		entry["cwd"] = typeof config["cwd"] === "string" ? config["cwd"] : "";
	} else {
		entry["url"] = typeof config["url"] === "string" ? config["url"] : "";
		entry["headers"] = jsonClone(typeof config["headers"] === "object" && config["headers"] !== null && !Array.isArray(config["headers"]) ? config["headers"] : {});
	}
	for (const key of [
		"oauth",
		"toolCallTimeoutMs",
		"startupTimeoutMs",
		"closeTimeoutMs",
		"reconnect",
		"toolLoading"
	]) if (config[key] !== void 0) entry[key] = jsonClone(config[key]);
	return entry;
}
/**
* Build the entry for a manager add. The manager's flat schema accepts the
* same client fields as a row, minus loader-only ones.
*
* @param config - validated input.
* @returns the manager entry.
*/
function managerEntryForAdd(config, enabled = true) {
	return toManagerEntry(materializeConfig(config), enabled);
}
/**
* Build the replacement entry for a manager edit, preserving secret env/
* header values and untouched manager-only fields from the current entry.
*
* @param rawEntry - current manager `config.servers[name]` value.
* @param input - validated editor submission.
* @param view - sanitized view the editor initialized from.
* @param enabled - current durable enabled intent.
* @returns the manager entry to set at `servers.<name>`.
*/
function managerEntryForEdit(rawEntry, input, view, enabled) {
	return toManagerEntry(mergeServerConfig({
		...typeof rawEntry === "object" && rawEntry !== null && !Array.isArray(rawEntry) ? rawEntry : {},
		serverName: input.serverName
	}, input, view), enabled);
}
/**
* Produce a display-safe copy of one manager entry. env/header values and the
* URL are always masked in previews; the editor already saw only secret keys.
*
* @param entry - actual manager entry that would be written.
* @returns a JSON-safe review copy with no env/header values.
*/
function redactManagerEntry(entry) {
	const copy = jsonClone(entry);
	if (typeof copy["env"] === "object" && copy["env"] !== null && !Array.isArray(copy["env"])) {
		const env = copy["env"];
		copy["env"] = Object.fromEntries(Object.keys(env).map((key) => [key, "***"]));
	}
	if (typeof copy["headers"] === "object" && copy["headers"] !== null && !Array.isArray(copy["headers"])) {
		const headers = copy["headers"];
		copy["headers"] = Object.fromEntries(Object.keys(headers).map((key) => [key, "***"]));
	}
	if (typeof copy["url"] === "string") copy["url"] = sanitizeUrl(copy["url"]);
	return copy;
}
//#endregion
//#region src/token.ts
/**
* Server-side one-time write tokens for the profile-write handshake.
*
* `previewPatch` is the only place a token is minted; it commits to the exact
* canonical fragment the host would append (the RAW fragment — secret values
* are never part of any wire payload, only of this in-memory hash). A token
* expires after {@link WRITE_TOKEN_TTL_MS} and is burned on first use.
*
* This is NOT human proof. A caller that can reach `previewPatch` can obtain a
* token for its own operation; the token only forces a two-step, auditable
* handshake and binds the write to one reviewed fragment. Authorization is
* decided separately by the consent gate in `src/service.ts`.
*
* @module dsh-mcp-panel/token
*/
/** Lifetime of one preview-issued write token. */
const WRITE_TOKEN_TTL_MS = 3e5;
/** SHA-256 hex digest of one string. */
function sha256(value) {
	return createHash("sha256").update(value, "utf8").digest("hex");
}
/**
* In-memory token registry. One store per service instance: tokens never
* survive a plugin remount, which is the intended fail-closed behavior.
*/
var WriteTokenStore = class {
	ttlMs;
	now;
	tokens = /* @__PURE__ */ new Map();
	/**
	* @param ttlMs - token lifetime (tests pass a short TTL).
	* @param now - clock seam (tests pass a deterministic clock).
	*/
	constructor(ttlMs = WRITE_TOKEN_TTL_MS, now = Date.now) {
		this.ttlMs = ttlMs;
		this.now = now;
	}
	/**
	* Mint one token bound to a canonical fragment.
	*
	* @param fragment - exact bytes the host would append.
	* @param at - issue timestamp (tests pass a fixed time).
	* @returns the bearer token, its audit id, and the expiry.
	*/
	issue(fragment, at = this.now()) {
		this.sweep(at);
		const token = `wpt_${randomBytes(32).toString("base64url")}`;
		const record = {
			tokenId: `wti_${sha256(token).slice(0, 16)}`,
			fragmentHash: sha256(fragment),
			issuedAt: at,
			expiresAt: at + this.ttlMs
		};
		this.tokens.set(token, record);
		return {
			token,
			tokenId: record.tokenId,
			expiresAt: record.expiresAt
		};
	}
	/**
	* Redeem a token exactly once. The caller supplies a renderer so the
	* fragment is re-derived from the CURRENT resolved operation at the token's
	* issue time; a changed operation (or changed raw secret values) hashes
	* differently and fails closed.
	*
	* @param token - bearer value from the preview response (untrusted).
	* @param render - re-renders the canonical fragment at the token's issue time.
	* @param at - redemption timestamp.
	* @returns the grant (token consumed) or the refusal reason (token kept
	*   except when expired, because a mismatch may be a caller retry).
	*/
	consume(token, render, at = this.now()) {
		const record = typeof token === "string" && token !== "" ? this.tokens.get(token) : void 0;
		if (record === void 0) return {
			ok: false,
			reason: "unknown"
		};
		if (at >= record.expiresAt) {
			this.tokens.delete(token);
			return {
				ok: false,
				reason: "expired"
			};
		}
		const fragment = render(record.issuedAt);
		if (sha256(fragment) !== record.fragmentHash) return {
			ok: false,
			reason: "mismatch"
		};
		this.tokens.delete(token);
		return {
			ok: true,
			tokenId: record.tokenId,
			fragment,
			issuedAt: record.issuedAt
		};
	}
	/** Drop expired records so a long-lived service does not accumulate them. */
	sweep(at) {
		for (const [token, record] of this.tokens) if (at >= record.expiresAt) this.tokens.delete(token);
	}
};
//#endregion
//#region src/trial.ts
/** Panel-owned marker prefix so trial callIds can never collide with model calls. */
const TRIAL_CALL_PREFIX = "mcp-panel-trial";
/**
* The official shared resource tools (`@deepseek-ai/dsh-mcp-resources`).
* They live OUTSIDE the `mcp__<server>__` namespace and take `{ server, … }`;
* the trial console injects the requested server name into their arguments.
*/
const RESOURCE_TOOL_NAMES = Object.freeze([
	"list_mcp_resources",
	"list_mcp_resource_templates",
	"read_mcp_resource"
]);
/** Membership set for {@link RESOURCE_TOOL_NAMES}. */
const RESOURCE_TOOL_SET = new Set(RESOURCE_TOOL_NAMES);
/**
* Validate one trial request structurally; returns an English error string
* or null. Never throws on untrusted input.
*
* @param request - decoded client JSON.
* @returns an error message, or null when the shape is acceptable.
*/
function validateTrialRequest(request) {
	if (typeof request !== "object" || request === null || Array.isArray(request)) return "trial request must be a JSON object";
	const candidate = request;
	const serverName = candidate["serverName"];
	if (typeof serverName !== "string" || serverName === "") return "serverName is required";
	const toolName = candidate["toolName"];
	if (typeof toolName !== "string" || toolName === "") return "toolName is required";
	if (typeof candidate["argsJson"] !== "string") return "argsJson must be a JSON string";
	return null;
}
/**
* Create the trial caller: one callId sequence per service instance, so a
* plugin reload never carries counter state across mounts.
* @returns the trial caller bound to its own sequence.
*/
function createTrialCaller() {
	let trialCounter = 0;
	return { 
	/**
	* Run one trial call through the official tool pipeline.
	*
	* @param tools - the registry the call executes through.
	* @param agents - optional live agent registry for approval routing.
	* @param sessionId - optional current session id from the client.
	* @param request - the validated trial request.
	* @param limits - panel-side deadline and result cap.
	* @returns the wire result.
	*/
async runTrialCall(tools, agents, sessionId, request, limits) {
		const { serverName, toolName } = request;
		const prefix = `mcp__${serverName}__`;
		let argumentsValue;
		try {
			argumentsValue = JSON.parse(request.argsJson);
		} catch {
			throw new Error("argsJson is not valid JSON");
		}
		if (RESOURCE_TOOL_SET.has(toolName)) {
			if (typeof argumentsValue !== "object" || argumentsValue === null || Array.isArray(argumentsValue)) throw new Error(`resource tool "${toolName}" expects a JSON object argument (\`{}\` is valid)`);
			const explicit = argumentsValue["server"];
			if (explicit !== void 0 && explicit !== serverName) throw new Error(`resource tool "${toolName}" was called with server "${String(explicit)}" but the console targets "${serverName}"`);
			argumentsValue = {
				server: serverName,
				...argumentsValue
			};
		} else if (!toolName.startsWith(prefix)) throw new Error(`tool "${toolName}" does not belong to server "${serverName}" (expected the ${prefix}… namespace)`);
		if (tools.get(toolName) === void 0) throw new Error(`tool "${toolName}" is not registered — the server may be down or its sync failed`);
		const agent = sessionId === void 0 || sessionId === "" ? void 0 : agents?.get(sessionId);
		const callId = `${TRIAL_CALL_PREFIX}-${++trialCounter}`;
		const started = Date.now();
		const execution = {
			calls: [{
				type: "tool-call",
				id: callId,
				name: toolName,
				arguments: JSON.stringify(argumentsValue)
			}],
			...agent === void 0 ? {} : { agent },
			signal: AbortSignal.timeout(limits.timeoutMs)
		};
		const result = (await tools.execute(execution)).results[0]?.result;
		if (result === void 0) throw new Error(`the tool executor settled no result for "${toolName}"`);
		const durationMs = Date.now() - started;
		const { json, truncated } = projectTrialResult(result, limits.maxResultChars);
		return {
			callId: String(callId),
			isError: result.isError,
			truncated,
			durationMs,
			resultJson: json
		};
	} };
}
/** Project the registry outcome onto the lossless JSON the client renders. */
function projectTrialResult(result, budget) {
	const { capped, truncated } = capJsonValue(result.isError ? {
		error: {
			message: result.error.message,
			...result.error.info === void 0 ? {} : { code: result.error.info.code }
		},
		content: result.content
	} : {
		value: result.value,
		content: result.content
	}, budget);
	const json = JSON.stringify(capped) ?? "null";
	return json.length > budget ? {
		json: `${json.slice(0, budget)}…`,
		truncated: true
	} : {
		json,
		truncated
	};
}
/** Placeholder emitted when the display budget is exhausted mid-structure. */
const CAP_MARKER = "[dsh-mcp-panel: result exceeded the display cap]";
/** Recursively cap one JSON value to a character budget, keeping it valid JSON. */
function capJsonValue(value, budget) {
	if (budget <= 0) return {
		capped: CAP_MARKER,
		truncated: true
	};
	if (typeof value === "string") {
		if (value.length <= budget) return {
			capped: value,
			truncated: false
		};
		return {
			capped: `${value.slice(0, budget)}…`,
			truncated: true
		};
	}
	if (typeof value !== "object" || value === null) return {
		capped: value,
		truncated: false
	};
	if (Array.isArray(value)) {
		const capped = [];
		let truncated = false;
		let spent = 0;
		for (const entry of value) {
			const step = capJsonValue(entry, budget - spent);
			capped.push(step.capped);
			truncated ||= step.truncated;
			spent = measure(capped);
			if (spent >= budget) break;
		}
		return {
			capped,
			truncated
		};
	}
	const capped = {};
	let truncated = false;
	let spent = 0;
	for (const [key, entry] of Object.entries(value)) {
		const step = capJsonValue(entry, budget - spent);
		capped[key] = step.capped;
		truncated ||= step.truncated;
		spent = measure(capped);
		if (spent >= budget) break;
	}
	return {
		capped,
		truncated
	};
}
/** Rough serialized length of a partially assembled value. */
function measure(value) {
	try {
		return JSON.stringify(value)?.length ?? 0;
	} catch {
		return Number.MAX_SAFE_INTEGER;
	}
}
//#endregion
//#region src/config-io.ts
/**
* MCP server config import/export: a versioned JSON document that round-trips
* the console's server rows into a shareable/backup file, and parses an import
* back into validated editor inputs (each ready to render as an append-only
* `add` patch). Import/export never fabricates a row and never evaluates a
* `!!js` expression — non-plain-JSON config is exported as `null` with a
* reason instead of being silently corrupted.
*
* @module dsh-mcp-panel/config-io
*/
/** Discriminator of the MCP config export document (version 1). */
const MCP_CONFIG_EXPORT_SCHEMA = "dsh-mcp-panel/mcp-config@v1";
/** Whether one serialized loader config is plain JSON (no `!!js` nodes). */
function isPlainJson(value) {
	if (value === null || value === void 0) return true;
	if (typeof value !== "object") return true;
	if (Array.isArray(value)) return value.every(isPlainJson);
	const record = value;
	if ("__jsExpr" in record) return false;
	return Object.values(record).every(isPlainJson);
}
/**
* Export the console's MCP server rows as a versioned JSON document. Rows
* whose config carries a `!!js` expression (not plain JSON) export as
* `{ config: null, reason }` — the expression is never evaluated or emitted.
* @param servers - `{ entryId, config }` per mcp-client loader row.
* @returns the pretty-printed JSON export.
*/
function exportMcpConfigs(servers) {
	const SECRET_VALUE_RE = /(?:\bsk-(?:live-|proj-|ant-)?[A-Za-z0-9_-]{12,}\b|\bgh[pousr]_[A-Za-z0-9_]{10,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}\b|^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@)/i;
	const SECRET_FLAG_RE = /^--?(?:token|api[-_]?key|key|secret|password|passwd|pwd|auth|bearer|credential|client[-_]?secret)$/i;
	const SECRET_ARG_KV_RE = /^(--?[a-z0-9_-]*(?:token|key|secret|password|passwd|auth|bearer|credential)[a-z0-9_-]*=)(.+)$/i;
	const sanitizeArgValue = (arg) => {
		if (ENV_PLACEHOLDER_RE.test(arg.trim())) return arg;
		const kv = SECRET_ARG_KV_RE.exec(arg);
		if (kv?.[1] && kv[2]) return ENV_PLACEHOLDER_RE.test(kv[2].trim()) ? arg : `${kv[1]}***`;
		if (/^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@/i.test(arg)) return sanitizeUrl(arg);
		if (SECRET_VALUE_RE.test(arg)) return "***";
		return arg;
	};
	const sanitizeExportConfig = (raw) => {
		const out = { ...raw };
		if (typeof out["url"] === "string" && out["url"].trim() !== "") out["url"] = sanitizeUrl(out["url"]);
		if (out["headers"] !== void 0 && typeof out["headers"] === "object" && out["headers"] !== null && !Array.isArray(out["headers"])) {
			const cleanHeaders = {};
			for (const [k, v] of Object.entries(out["headers"])) cleanHeaders[k] = typeof v === "string" && ENV_PLACEHOLDER_RE.test(v.trim()) ? v : "***";
			out["headers"] = cleanHeaders;
		}
		if (out["env"] !== void 0 && typeof out["env"] === "object" && out["env"] !== null && !Array.isArray(out["env"])) {
			const cleanEnv = {};
			for (const [k, v] of Object.entries(out["env"])) cleanEnv[k] = typeof v === "string" && v.trim() !== "" && !ENV_PLACEHOLDER_RE.test(v.trim()) && (SECRET_ENV_KEY_RE.test(k) || SECRET_VALUE_RE.test(v)) ? "***" : v;
			out["env"] = cleanEnv;
		}
		if (Array.isArray(out["args"])) {
			const cleanArgs = [];
			let redactNext = false;
			for (const item of out["args"]) {
				if (typeof item !== "string") {
					cleanArgs.push(item);
					redactNext = false;
					continue;
				}
				if (redactNext) {
					cleanArgs.push(ENV_PLACEHOLDER_RE.test(item.trim()) ? item : "***");
					redactNext = false;
					continue;
				}
				if (SECRET_FLAG_RE.test(item)) {
					cleanArgs.push(item);
					redactNext = true;
					continue;
				}
				cleanArgs.push(sanitizeArgValue(item));
			}
			out["args"] = cleanArgs;
		}
		return out;
	};
	const rows = servers.map(({ entryId, config, source, serverName }) => {
		if (!isPlainJson(config) || typeof config !== "object" || config === null || Array.isArray(config)) return {
			...source === "manager" ? {
				source,
				...serverName === void 0 ? {} : { serverName }
			} : { entryId },
			config: null,
			reason: "config carries a !!js expression or is not a plain object; re-create it in the editor"
		};
		return {
			...source === "manager" ? {
				source,
				...serverName === void 0 ? {} : { serverName }
			} : { entryId },
			config: sanitizeExportConfig(config)
		};
	});
	return `${JSON.stringify({
		schema: MCP_CONFIG_EXPORT_SCHEMA,
		servers: rows
	}, null, 2)}\n`;
}
/**
* Parse an MCP config export back into validated editor inputs. Every server's
* `config` is validated against the official client face; the first invalid
* entry fails the whole import with the offending field named (nothing is
* silently skipped). `entryId` defaults to `mcp-<serverName>` when absent.
* @param text - the export JSON text (untrusted).
* @returns the import rows in document order.
* @throws on malformed JSON, a missing `servers` array, or an invalid entry.
*/
function parseMcpConfigsImport(text) {
	let document;
	try {
		document = JSON.parse(text);
	} catch {
		throw new Error("dsh-mcp-panel: import text is not valid JSON");
	}
	if (typeof document !== "object" || document === null || Array.isArray(document)) throw new Error("dsh-mcp-panel: import must be a JSON object");
	const servers = document["servers"];
	if (!Array.isArray(servers) || servers.length === 0) throw new Error("dsh-mcp-panel: import must carry a non-empty \"servers\" array");
	const out = [];
	for (let index = 0; index < servers.length; index += 1) {
		const entry = servers[index];
		if (typeof entry !== "object" || entry === null || Array.isArray(entry)) throw new Error(`dsh-mcp-panel: import servers[${index}] must be an object`);
		const record = entry;
		const source = record["source"] === "manager" ? "manager" : "loader";
		const config = record["config"];
		if (config === null) throw new Error(`dsh-mcp-panel: import servers[${index}] has no config (exported as null)`);
		const serverName = source === "manager" ? record["serverName"] : void 0;
		if (source === "manager" && (typeof serverName !== "string" || serverName === "")) throw new Error(`dsh-mcp-panel: import servers[${index}] manager entry needs a serverName`);
		const rawRecord = typeof config === "object" && config !== null && !Array.isArray(config) ? config : {};
		const enabled = source === "manager" && typeof rawRecord["enabled"] === "boolean" ? rawRecord["enabled"] : void 0;
		const clientConfig = { ...rawRecord };
		delete clientConfig["enabled"];
		const validated = validateServerConfig(source === "manager" ? {
			...clientConfig,
			serverName
		} : config);
		if (!validated.ok) throw new Error(`dsh-mcp-panel: import servers[${index}] invalid — ${validated.issues.map((issue) => issue.text).join(" ")}`);
		if (source === "manager") out.push({
			source,
			entryId: "",
			serverName,
			config: validated.config,
			...enabled === void 0 ? {} : { enabled }
		});
		else {
			const entryId = typeof record["entryId"] === "string" && record["entryId"] !== "" ? record["entryId"] : defaultEntryId(validated.config.serverName);
			out.push({
				source,
				entryId,
				serverName: validated.config.serverName,
				config: validated.config
			});
		}
	}
	return out;
}
/** Secret-shaped environment variable names stripped during pre-import dry-run. */
const SECRET_ENV_KEY_RE = /(?:token|secret|password|passwd|pwd|api[_-]?key|apikey|auth|private[_-]?key|credential|bearer)/iu;
/** Environment variable placeholder pattern (`${VAR}` or `$VAR`) that is safe to preserve. */
const ENV_PLACEHOLDER_RE = /^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$/u;
/**
* Dry-run an MCP config import: validate every row, strip plaintext `env`
* secrets and `headers` (preserving `${VAR}` placeholders), and flag any
* deprecated SSE transport without mutating any profile file.
*
* @param text - untrusted import JSON text.
* @returns sanitized rows and audit findings.
*/
function dryRunMcpConfigsImport(text) {
	const parsed = parseMcpConfigsImport(text);
	const strippedSecrets = [];
	const deprecatedTransports = [];
	return {
		rows: parsed.map((row) => {
			const config = { ...row.config };
			if (typeof config.url === "string" && config.url.trim() !== "") config.url = sanitizeUrl(config.url);
			if (typeof config.transport === "string") {
				const normalized = config.transport.trim().toLowerCase();
				if (normalized === "sse" || normalized === "http+sse") deprecatedTransports.push({
					serverName: row.serverName,
					transport: config.transport
				});
			}
			if (config.env !== void 0 && typeof config.env === "object" && config.env !== null) {
				const cleanEnv = {};
				for (const [key, value] of Object.entries(config.env)) {
					const trimmed = typeof value === "string" ? value.trim() : "";
					if (SECRET_ENV_KEY_RE.test(key) && trimmed !== "" && !ENV_PLACEHOLDER_RE.test(trimmed)) {
						strippedSecrets.push({
							serverName: row.serverName,
							field: "env",
							key
						});
						continue;
					}
					cleanEnv[key] = value;
				}
				config.env = cleanEnv;
			}
			if (config.headers !== void 0 && typeof config.headers === "object" && config.headers !== null) {
				const cleanHeaders = {};
				for (const [key, value] of Object.entries(config.headers)) {
					const trimmed = typeof value === "string" ? value.trim() : "";
					if (trimmed !== "" && !ENV_PLACEHOLDER_RE.test(trimmed)) {
						strippedSecrets.push({
							serverName: row.serverName,
							field: "headers",
							key
						});
						continue;
					}
					cleanHeaders[key] = value;
				}
				config.headers = cleanHeaders;
			}
			return {
				...row,
				config
			};
		}),
		strippedSecrets,
		deprecatedTransports,
		writeEnabledByDefault: false
	};
}
//#endregion
//#region src/service.ts
/**
* The console's host service: assembles the MCP snapshot and serves it under
* the `mcpPanel` Typert Remote namespace (`mcpPanel/status`), plus the three
* console actions — `previewPatch` (render a CRUD operation),
* `writePatch` (approval-gated append to the profile patch layer, with
* automatic backup), and `callTool` (a tool trial through the OFFICIAL
* `ctx.tools.execute` pipeline) — and the panel probe action.
*
* Data sources, all read-only:
* - `ctx.mcpManager` (feature-detected; PRIMARY) — the official manager's
*   server fleet, including `config.servers` entries and plugin registrations.
* - `ctx.loader` — standalone mcp-client rows (FALLBACK for profiles without a
*   manager) and the manager/server declaring rows when the service is absent.
* - `ctx.tools.getAll()` (or `ctx.tools.schemas()` on the 0.2.2 host line,
*   see {@link registeredToolSchemas}) / `ctx.tools.execute()` — registered
*   `mcp__*` tools and the official execution pipeline (permission +
*   approval + guards).
* - the shipped upstream `mcp/status` seam — observed via {@link observe}.
* - `ctx.jobs` — unowned `mcp-probe` background jobs (panel-only results).
* - `ctx.approval` / `ctx.agents` — feature-detected approval routing.
*
* Connection status is reported honestly: without upstream observations the
* view reads `unknown` with `statusSource: 'derived'`; the panel never infers
* a connection state from tool-registry presence.
*
* Writes are APPEND-ONLY and never touch any file before the approval gate
* passes; every write first copies the current patch layer to a timestamped
* backup (see `src/write.ts`).
*
* @module dsh-mcp-panel/service
*/
/**
* Runtime mirror of the Cordis `FiberState` const enum (numeric cross-package
* const enums have no runtime import), projected to the wire phases.
*/
const FIBER_PHASE = {
	0: "pending",
	1: "loading",
	2: "active",
	3: "failed",
	4: null,
	5: "unloading"
};
/** The profile patch-layer filename the console writes (append-only). */
const PROFILE_PATCH_FILENAME = "cordis.patch.yml";
/** Label prefix written by the `mcp_probe` tool and the panel probe action. */
const PROBE_LABEL_PREFIX = "mcp_probe ";
/**
* Choose which patch layer the open action targets: layers that carry MCP
* declarations win (the last such layer — the global layer — wins ties, since
* it is the profile-independent one users mean by "the MCP config file"); with
* no MCP rows anywhere, the first existing layer opens. `null` = nothing to
* open. Pure on purpose: unit-testable without touching the filesystem.
*
* @param candidates - profile layer first, global layer second.
* @returns the file to open, or null when no candidate exists.
*/
function choosePatchFileToOpen(candidates) {
	const present = candidates.filter((candidate) => candidate.exists);
	if (present.length === 0) return null;
	const withRows = present.filter((candidate) => candidate.hasMcpRows);
	if (withRows.length > 0) return withRows[withRows.length - 1].file;
	return present[0].file;
}
/** The global cordis patch layer (`$DSH_HOME/cordis.patch.yml`, default `~/.dsh`). */
function globalPatchFile() {
	const home = process.env["DSH_HOME"];
	const dir = typeof home === "string" && home !== "" ? home : join(homedir(), ".dsh");
	return join(dir, PROFILE_PATCH_FILENAME);
}
/**
* Open one text file with the platform opener: `explorer.exe` (win32, hands the
* file to the shell's default handler), `open -t` (darwin, default text
* editor), `xdg-open` (linux). Fire-and-forget: an opener failure is logged,
* never thrown into the panel. The path is always one this service computed
* (never caller input), so the spawn carries no injection surface.
*
* @param ctx - host context for logging.
* @param file - absolute path of an existing config layer.
*/
function openTextFile(ctx, file) {
	const platform = process.platform;
	const command = platform === "win32" ? "explorer.exe" : platform === "darwin" ? "open" : "xdg-open";
	const args = platform === "darwin" ? ["-t", file] : [file];
	try {
		const child = spawn(command, args, {
			detached: true,
			stdio: "ignore"
		});
		child.on("error", (error) => {
			ctx.logger("dsh-mcp-panel").warn(`opening ${file} with ${command} failed: ${String(error)}`);
		});
		child.unref();
	} catch (error) {
		ctx.logger("dsh-mcp-panel").warn(`spawning ${command} failed: ${String(error)}`);
	}
}
/**
* Supervisor phases this panel understands. Upstream payloads are
* unvalidated runtime data (any plugin can emit `mcp/status`): a payload
* whose required fields do not match the wire codec would otherwise be
* stored verbatim and later REJECT the whole `mcpPanel/status` snapshot on
* the strict Typert codec, taking down the panel over one bad event.
*/
const KNOWN_PHASES = /* @__PURE__ */ new Set([
	"connecting",
	"connected",
	"waiting",
	"exhausted",
	"disposed"
]);
/** Background-job statuses the panel displays; anything else reads `unknown`. */
const KNOWN_JOB_STATUSES = /* @__PURE__ */ new Set([
	"running",
	"stopping",
	"completed",
	"killed",
	"failed"
]);
/** The one approval outcome that authorizes a write. */
const ALLOWED_ONCE = "allowed-once";
/** Upstream `mcp/status` is untrusted runtime data from any plugin; bound its free-text fields. */
const MAX_STATUS_ERROR_CHARS = 2048;
const MAX_STATUS_STDERR_CHARS = 8192;
/** Truncate one upstream status string to its display bound, marking cuts with an ellipsis. */
function boundedStatusText(text, maxChars) {
	return text.length <= maxChars ? text : `${text.slice(0, maxChars - 1)}…`;
}
/** Defaults for direct (non-Loader) service construction. */
const DEFAULT_SERVICE_CONFIG = {
	probeTimeoutMs: 1e4,
	maxProbes: 10,
	refreshIntervalMs: 0,
	passiveProbeEnabled: false,
	passiveProbeIntervalMs: 6e4,
	trialEnabled: true,
	trialTimeoutMs: 12e4,
	trialMaxResultChars: 6e4,
	writeEnabled: false,
	allowUnattendedWrites: false,
	writeVerifyEnabled: true,
	writeVerifyTimeoutMs: 3e3,
	backupCount: 5,
	catalog: []
};
/**
* Whether the agent is running a turn right now (approval precondition).
*
* The previous implementation scanned the session event log for
* `turn/start`/`turn/end` through the deprecated synchronous event-snapshot
* read, which the 0.1.6 line prohibits for new calls; `agent.status` publishes
* the same fact without touching the log API. The condition stays
* conservative: the caller additionally requires the approval seam to be
* present, so a host without that seam never silently becomes "no approval
* needed" — it falls back to the explicit UI confirmation path instead.
*/
function isAgentRunning(agent) {
	try {
		return agent?.status === "running";
	} catch {
		return false;
	}
}
/**
* Read the registered tool list across host lines WITHOUT assuming a single
* registry API. Current hosts keep their `getAll()` definitions untouched;
* when `getAll()` is absent — the 0.2.2 host line (`@deepseek-ai/dsh-tools@0.2.2-rc.5`,
* the current npm stable line, e.g. DSH Desktop 0.14.1) exposes `schemas()`
* only — the projected schemas are adapted to the same minimal
* `{ name, description }` face the panel groups, so the snapshot's tool
* inventory, resource detection, and per-server tool counts keep working.
* Unknown or partially shaped registry faces read as no tools; `status()`
* must never throw over a registry shape (issue #68).
*
* @param tools - the `ctx.tools` service (unvalidated runtime face).
* @returns the registered tool schemas, or an empty list when no read is available.
*/
function registeredToolSchemas(tools) {
	if (tools === null || typeof tools !== "object" && typeof tools !== "function") return [];
	const candidate = tools;
	if (typeof candidate.getAll === "function") {
		const definitions = candidate.getAll();
		return Array.isArray(definitions) ? definitions : [];
	}
	if (typeof candidate.schemas !== "function") return [];
	const schemas = candidate.schemas();
	if (!Array.isArray(schemas)) return [];
	const faces = [];
	for (const schema of schemas) {
		if (typeof schema !== "object" || schema === null) continue;
		const { name, description, parameters, output } = schema;
		if (typeof name !== "string" || name === "") continue;
		faces.push({
			name,
			description: typeof description === "string" ? description : "",
			...parameters === void 0 ? {} : { parameters },
			...output === void 0 ? {} : { output }
		});
	}
	return faces;
}
/** MCP management console service, exported over the `mcpPanel` Remote namespace. */
var McpPanelService = class extends TypertRemoteService {
	config;
	static inject = ["loader", "tools"];
	/** Latest upstream payload per server namespace. */
	statuses = /* @__PURE__ */ new Map();
	/** Cumulative reconnect attempts observed per server namespace. */
	reconnects = /* @__PURE__ */ new Map();
	/**
	* Highest `attempt` already counted per server, so re-observing the same
	* payload (HMR remount, event + query seed of one transition) never double
	* counts a reconnect.
	*/
	countedAttempts = /* @__PURE__ */ new Map();
	/** Epoch ms of the latest upstream event receipt per server namespace. */
	observedAt = /* @__PURE__ */ new Map();
	/** Bounded connection-transition history per server namespace. */
	statusHistory = /* @__PURE__ */ new Map();
	/** Latest passive-probe reachability per server namespace. */
	probeStates = /* @__PURE__ */ new Map();
	/** Advertised raw tool names returned by the latest manager probe per server. */
	probeToolNames = /* @__PURE__ */ new Map();
	/** The trial caller with this instance's own callId sequence. */
	trialCaller = createTrialCaller();
	/** Preview tokens minted by this instance (burned once, five-minute TTL). */
	writeTokens = new WriteTokenStore();
	/** Passive-probe loop guard: one sweep at a time. */
	passiveRunning = false;
	/**
	* @param ctx - context carrying the loader and tool registry.
	* @param config - resolved runtime settings; defaults apply for direct construction.
	*/
	constructor(ctx, config = DEFAULT_SERVICE_CONFIG) {
		super(ctx, "mcpPanel");
		this.config = config;
		if (config.passiveProbeEnabled) {
			const fiber = ctx.fiber;
			let disposed = false;
			const timer = setInterval(() => {
				if (disposed || fiber?.isDisposed || fiber?.signal?.aborted) return;
				const probeTask = this.runPassiveProbes();
				if (typeof fiber?.task === "function") fiber.task(probeTask);
			}, config.passiveProbeIntervalMs);
			timer.unref?.();
			ctx.effect(() => () => {
				disposed = true;
				clearInterval(timer);
			}, "dsh-mcp-panel: passive probe loop");
		}
	}
	/**
	* Record one upstream `mcp/status` payload (event or query-seed). Payloads
	* are validated before storage — they are unvalidated runtime data and a
	* malformed one must never poison the strict wire codec downstream. A
	* `connecting` payload with a strictly increasing attempt counts one
	* reconnect; re-observing the same payload never double counts.
	*
	* @param payload - post-transition status facts.
	*/
	observe(payload) {
		if (typeof payload !== "object" || payload === null) return;
		const { serverName, phase, attempt, maxAttempts, toolCount } = payload;
		if (typeof serverName !== "string" || serverName === "") return;
		if (typeof phase !== "string" || !KNOWN_PHASES.has(phase)) return;
		if (!Number.isFinite(attempt) || !Number.isFinite(maxAttempts) || !Number.isFinite(toolCount)) return;
		const clean = {
			serverName,
			phase,
			attempt: Math.floor(attempt),
			maxAttempts: Math.floor(maxAttempts),
			toolCount: Math.floor(toolCount),
			...Number.isFinite(payload.delayMs) ? { delayMs: Math.floor(payload.delayMs) } : {},
			...typeof payload.error === "string" ? { error: boundedStatusText(payload.error, MAX_STATUS_ERROR_CHARS) } : {},
			...Number.isFinite(payload.connectedAt) ? { connectedAt: Math.floor(payload.connectedAt) } : {},
			...Number.isFinite(payload.exitCode) ? { exitCode: Math.floor(payload.exitCode) } : {},
			...typeof payload.stderrTail === "string" ? { stderrTail: boundedStatusText(payload.stderrTail, MAX_STATUS_STDERR_CHARS) } : {}
		};
		this.statuses.set(serverName, clean);
		this.observedAt.set(serverName, Date.now());
		if (clean.phase === "connecting" && clean.attempt > 0) {
			const counted = this.countedAttempts.get(serverName) ?? 0;
			if (clean.attempt > counted) {
				this.countedAttempts.set(serverName, clean.attempt);
				this.reconnects.set(serverName, (this.reconnects.get(serverName) ?? 0) + 1);
			}
		} else if (clean.phase === "connected" || clean.phase === "disposed") this.countedAttempts.set(serverName, 0);
		this.rememberStatus(serverName, clean.phase, null);
	}
	/**
	* Record one official manager status transition. Reconnect attempts are
	* counted from the manager's attempt counters, and the event itself marks
	* when the panel last observed a transition (the manager list is read live
	* by {@link status}, so only the cumulative counters need their own cache).
	*
	* @param serverName - manager server key.
	* @param payload - the manager status emitted after one transition.
	*/
	observeManagerStatus(serverName, payload) {
		if (typeof serverName !== "string" || serverName === "") return;
		if (typeof payload !== "object" || payload === null) return;
		const record = payload;
		const state = record["state"];
		if (typeof state !== "string") return;
		this.observedAt.set(serverName, Date.now());
		const attempt = typeof record["attempt"] === "number" && Number.isFinite(record["attempt"]) ? Math.floor(record["attempt"]) : -1;
		if ((state === "connecting" || state === "reconnecting") && attempt > 0) {
			if (attempt > (this.countedAttempts.get(serverName) ?? 0)) {
				this.countedAttempts.set(serverName, attempt);
				this.reconnects.set(serverName, (this.reconnects.get(serverName) ?? 0) + 1);
			}
		} else if (state === "connected" || state === "closed" || state === "disabled") this.countedAttempts.set(serverName, 0);
		const facts = mapManagerStatus(payload, Date.now(), void 0);
		if (facts !== null) this.rememberStatus(serverName, facts.phase, facts.failure ?? facts.waitingReason);
	}
	/** Append one bounded, secret-free transition to a server's in-memory history. */
	rememberStatus(serverName, phase, detail) {
		const next = [...this.statusHistory.get(serverName) ?? [], {
			at: Date.now(),
			phase,
			detail
		}];
		this.statusHistory.set(serverName, next.slice(-12));
	}
	/**
	* Assemble the current snapshot. Read-only: touches no configuration file
	* and mutates no registry. Exported on the wire by the `mcpPanel/status`
	* invocation descriptor in `./wire.ts` (registered through the package's
	* `./typert` manifest) — no method decorator, so the built bundle stays
	* plain ESM.
	*
	* @returns the wire snapshot (validated by the strict Typert codec on both faces).
	*/
	status() {
		const manager = readMcpManager(this.ctx);
		const rows = [];
		for (const entry of this.ctx.loader.entries()) {
			if (entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
			rows.push({
				entryId: entry.options.id,
				disabled: entry.disabled,
				fiberPhase: entry.fiber === void 0 ? null : FIBER_PHASE[entry.fiber.state] ?? null,
				config: entry.options.config
			});
		}
		const schemas = registeredToolSchemas(this.ctx.tools);
		const groups = groupMcpTools(schemas, [.../* @__PURE__ */ new Set([...manager.servers.map((server) => server.name), ...rows.map((row) => serverNameOf(row.config, `entry:${row.entryId}`))])]);
		const registeredResourceTools = Array.from(schemas).filter((schema) => RESOURCE_TOOL_SET.has(schema.name)).map((schema) => schema.name);
		const resourcesAvailable = this.ctx.get("mcpResources") !== void 0 && RESOURCE_TOOL_NAMES.every((name) => registeredResourceTools.includes(name));
		return aggregateSnapshot({
			rows,
			manager,
			groups,
			facts: {
				statuses: this.statuses,
				reconnects: this.reconnects,
				observedAt: this.observedAt,
				probeStates: this.probeStates,
				probeToolNames: this.probeToolNames,
				history: this.statusHistory
			},
			probes: this.probeViews(),
			patchFile: this.patchFile(),
			refreshIntervalMs: this.config.refreshIntervalMs,
			capabilities: {
				resources: { available: resourcesAvailable },
				prompts: { available: false }
			},
			trial: {
				enabled: this.config.trialEnabled,
				timeoutMs: this.config.trialTimeoutMs,
				maxResultChars: this.config.trialMaxResultChars
			},
			writeEnabled: this.config.writeEnabled,
			catalog: this.config.catalog
		});
	}
	/**
	* Start a one-shot connectivity probe of one configured MCP server
	* (streamable-http or stdio) as an UNOWNED background job — panel-only,
	* like the `mcp_probe` tool, but callable from the settings tab. Exported
	* on the wire by the `mcpPanel/probe` invocation descriptor.
	*
	* @param serverName - configured namespace.
	* @returns the started job id and where the result lands.
	*/
	probe(serverName) {
		this.requireOwner();
		const jobs = this.ctx.get("jobs");
		if (jobs === void 0) throw new Error("dsh-mcp-panel: ctx.jobs is not composed — the panel probe action needs a background-job registry");
		const hooks = this.probeJobHooks(serverName, this.config.probeTimeoutMs);
		return {
			jobId: jobs.start({
				kind: PROBE_KIND,
				label: `mcp_probe ${serverName}`,
				run: () => hooks
			}),
			note: "Probe results are panel-only: Plugins → MCP."
		};
	}
	/**
	* Resolve one server's probe implementation without starting a job. Manager
	* ownership wins over a standalone Loader row of the same name, matching
	* the snapshot's source priority; the manager probe uses the official host
	* validation, template expansion, and OAuth handling.
	*
	* @param serverName - configured namespace.
	* @param timeoutMs - panel-side probe budget.
	* @returns background-job hooks that settle only sanitized display facts.
	*/
	probeJobHooks(serverName, timeoutMs) {
		const managerProbe = this.managerProbeFor(serverName);
		if (managerProbe !== void 0) return managerProbeJob((name, options) => managerProbe(name, options).then((raw) => {
			const toolNames = managerProbeToolNames(raw);
			if (toolNames !== void 0) this.probeToolNames.set(serverName, toolNames);
			return raw;
		}), serverName, timeoutMs);
		const target = this.probeSpec(serverName);
		if (target !== void 0) return probeJob(target, timeoutMs);
		throw new Error(`dsh-mcp-panel: "${serverName}" is not a configured MCP server (manager-owned, streamable-http, or stdio)`);
	}
	/**
	* Rebuild one manager-owned server through the official manager. This is
	* the recovery operation for a reconnect budget that ran out; it is not a
	* configuration write and therefore does not require `writeEnabled`.
	*
	* @param serverName - manager server key.
	* @returns the rebuilt server key.
	* @throws when the manager or its restart operation is absent, or the name
	*   is not a manager-owned server.
	*/
	async restart(serverName) {
		this.requireOwner();
		const restart = managerRestartOf(this.ctx);
		if (restart === void 0) throw new Error("dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager restart is unavailable in this profile");
		const read = readMcpManager(this.ctx);
		if (read.mode === "absent" || !read.readable || !read.servers.some((server) => server.name === serverName)) throw new Error(`dsh-mcp-panel: "${serverName}" is not a manager-owned MCP server — restart only applies to @deepseek-ai/dsh-mcp-manager entries`);
		await restart(serverName);
		this.probeToolNames.delete(serverName);
		return { serverName };
	}
	/**
	* Review one manager `config.servers` operation without writing. The
	* resulting review is secret-redacted; the token binds the operation, the
	* manager Settings namespace, and the exact Settings revision.
	*
	* @param opJson - manager operation JSON (add/edit/remove/enable/disable).
	* @returns review text, Settings namespace/revision, and a one-time token.
	*/
	previewManager(opJson) {
		this.requireOwner();
		const op = parseManagerOperation(opJson);
		const state = this.managerSettingsState();
		const prepared = this.prepareManagerOperation(op, state.servers);
		const token = this.writeTokens.issue(this.managerCanonical(state.namespace, state.revision, opJson));
		return {
			preview: prepared.preview,
			namespace: state.namespace,
			revision: state.revision,
			token: token.token,
			tokenExpiresAt: token.expiresAt
		};
	}
	/**
	* Apply one reviewed manager operation through the official Settings
	* service. The manager adds no write method; Settings path operations
	* preserve other servers, retain inheritance, validate against the official
	* manager schema, and serialize with the profile's other editors.
	*
	* @param opJson - the same operation JSON that was previewed.
	* @param token - preview token bound to the operation and revision.
	* @param revision - Settings revision returned by the preview.
	* @param sessionId - optional current session for approval routing.
	* @returns the mutated namespace, approval path, and post-write note.
	*/
	async writeManager(opJson, token, revision, sessionId) {
		this.requireOwner();
		if (!this.config.writeEnabled) throw new Error("dsh-mcp-panel: manager writes are disabled (config.writeEnabled: false) — enable profile writes explicitly before changing MCP manager configuration");
		const state = this.managerSettingsState();
		const check = this.writeTokens.consume(token, () => this.managerCanonical(state.namespace, revision, opJson));
		if (!check.ok) throw new Error(this.tokenErrorMessage(check.reason));
		const op = parseManagerOperation(opJson);
		const prepared = this.prepareManagerOperation(op, state.servers);
		const approvalPath = await this.authorizeWrite(op.kind, sessionId, `compose the MCP manager config (${op.kind})`);
		await state.settings.mutate(state.namespace, prepared.ops, revision);
		this.probeToolNames.delete(op.serverName);
		return {
			namespace: state.namespace,
			approvalPath,
			note: "MCP manager configuration written through @deepseek-ai/dsh-settings; the official configuration editor owns validation, locking, and rollback."
		};
	}
	/** Canonical token payload shared by manager preview and write. */
	managerCanonical(namespace, revision, opJson) {
		return JSON.stringify({
			surface: "manager",
			namespace,
			revision,
			opJson
		});
	}
	/**
	* Read the manager row's Settings descriptor and its current `servers`
	* dictionary. The manager's volatile `servers` path is what Settings
	* exposes; other manager fields are not editable here.
	*/
	managerSettingsState() {
		const settings = this.ctx.get("settings");
		if (settings === void 0) throw new Error("dsh-mcp-panel: ctx.settings is not composed — manager config writes need @deepseek-ai/dsh-settings");
		const manager = managerEntryOf(this.ctx);
		if (manager === void 0) throw new Error("dsh-mcp-panel: no @deepseek-ai/dsh-mcp-manager row is composed in this profile");
		const descriptor = settings.describe().find((entry) => entry.ns === manager.entryId);
		if (descriptor === void 0) throw new Error(`dsh-mcp-panel: the manager Settings namespace "${manager.entryId}" is not served by this profile`);
		const serversValue = (typeof descriptor.value === "object" && descriptor.value !== null && !Array.isArray(descriptor.value) ? descriptor.value : {})["servers"];
		const servers = typeof serversValue === "object" && serversValue !== null && !Array.isArray(serversValue) ? serversValue : {};
		return {
			settings,
			namespace: manager.entryId,
			revision: descriptor.revision,
			servers
		};
	}
	/**
	* Validate one manager operation against the current Settings dictionary and
	* turn it into `SettingsPathOp[]` plus a redacted review. Add refuses names
	* already owned by a manager registration or standalone client row, so the
	* console cannot create a shadowed server.
	*/
	prepareManagerOperation(op, servers) {
		if (op.kind === "add" || op.kind === "edit") {
			const config = op.config;
			if (op.kind === "add") {
				const collision = new Set(Object.keys(servers));
				for (const entry of readMcpManager(this.ctx).servers) collision.add(entry.name);
				for (const entry of this.ctx.loader.entries()) {
					if (entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
					collision.add(serverNameOf(entry.options.config, `entry:${entry.options.id}`));
				}
				if (collision.has(op.serverName)) throw new Error(`dsh-mcp-panel: "${op.serverName}" already names a manager or standalone server — choose another serverName`);
			} else if (servers[op.serverName] === void 0) throw new Error(`dsh-mcp-panel: manager server "${op.serverName}" is not a config.servers entry`);
			const entry = op.kind === "add" ? managerEntryForAdd(config, op.enabled ?? true) : managerEntryForEdit(servers[op.serverName], config, configViewOf(servers[op.serverName], op.serverName), op.enabled ?? enabledOf(servers[op.serverName]));
			return {
				preview: JSON.stringify({ [op.serverName]: redactManagerEntry(entry) }, null, 2),
				ops: [{
					op: "set",
					path: ["servers", op.serverName],
					value: entry
				}]
			};
		}
		if (servers[op.serverName] === void 0) throw new Error(`dsh-mcp-panel: manager server "${op.serverName}" is not a config.servers entry`);
		if (op.kind === "remove") return {
			preview: JSON.stringify({
				remove: op.serverName,
				previous: redactManagerEntry(servers[op.serverName])
			}, null, 2),
			ops: [{
				op: "unset",
				path: ["servers", op.serverName]
			}]
		};
		const enabled = op.kind === "enable";
		return {
			preview: JSON.stringify({ [op.serverName]: { enabled } }, null, 2),
			ops: [{
				op: "set",
				path: [
					"servers",
					op.serverName,
					"enabled"
				],
				value: enabled
			}]
		};
	}
	/** The manager's probe operation for one manager-owned server, or undefined. */
	managerProbeFor(serverName) {
		const read = readMcpManager(this.ctx);
		if (read.mode === "absent" || !read.readable) return void 0;
		if (!read.servers.some((server) => server.name === serverName)) return void 0;
		return managerProbeOf(this.ctx);
	}
	/**
	* Start explicit OAuth authorization for one manager-owned entry. This is
	* an owner-only action that writes a credential grant, so the panel's
	* `writeEnabled` kill switch also applies.
	*
	* @param serverName - manager server key.
	* @returns the current authorization attempt (with its browser URL), or null.
	*/
	async startAuthorization(serverName) {
		this.requireOwner();
		if (!this.config.writeEnabled) throw new Error("dsh-mcp-panel: OAuth actions are disabled while config.writeEnabled is false");
		const authorization = managerAuthorizationOf(this.ctx);
		if (authorization === void 0) throw new Error("dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable");
		return authorizationViewOf(await authorization.start(serverName));
	}
	/**
	* Cancel one in-flight authorization attempt. Cancellation is allowed even
	* while writes are switched off, because it stops pending work rather than
	* starting it.
	*
	* @param serverName - manager server key.
	* @param attemptId - the attempt id from the current snapshot.
	* @returns the target server.
	*/
	async cancelAuthorization(serverName, attemptId) {
		this.requireOwner();
		if (attemptId === "") throw new Error("dsh-mcp-panel: attemptId is required");
		const authorization = managerAuthorizationOf(this.ctx);
		if (authorization === void 0) throw new Error("dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable");
		await authorization.cancel(serverName, attemptId);
		return { serverName };
	}
	/**
	* Drain authorization and delete the local OAuth grant. The grant can be
	* re-authorized later; client registration is retained by the manager.
	*
	* @param serverName - manager server key.
	* @returns the target server.
	*/
	async signOut(serverName) {
		this.requireOwner();
		if (!this.config.writeEnabled) throw new Error("dsh-mcp-panel: OAuth actions are disabled while config.writeEnabled is false");
		const authorization = managerAuthorizationOf(this.ctx);
		if (authorization === void 0) throw new Error("dsh-mcp-panel: @deepseek-ai/dsh-mcp-manager explicit OAuth operations are unavailable");
		await authorization.signOut(serverName);
		return { serverName };
	}
	/**
	* Store one credential value for use in manager env/header templates
	* (`${credential:REF}`). The value crosses the owner-only Remote in this
	* direction and is never returned; the official credentials provider owns
	* durable storage.
	*
	* @param ref - environment-variable-shaped credential reference.
	* @param value - secret value; empty values are refused.
	* @returns the stored reference name.
	*/
	async storeCredential(ref, value) {
		this.requireOwner();
		if (!this.config.writeEnabled) throw new Error("dsh-mcp-panel: credential writes are disabled while config.writeEnabled is false");
		if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(ref)) throw new Error("dsh-mcp-panel: credential reference must be a POSIX identifier (letters, digits, underscore)");
		if (value === "") throw new Error("dsh-mcp-panel: credential value must not be empty");
		if (value.length > 65536) throw new Error("dsh-mcp-panel: credential value is too large");
		const credentials = this.ctx.get("credentials");
		if (credentials === void 0 || typeof credentials.set !== "function") throw new Error("dsh-mcp-panel: ctx.credentials is not composed — storing credentials needs a credentials provider");
		await credentials.set(ref, value);
		return { ref };
	}
	/**
	* Render one CRUD operation as its append-only patch fragment WITHOUT
	* touching any file. Exported by `mcpPanel/previewPatch`; the editor uses
	* it for the copy-to-clipboard path and the confirm review.
	*
	* The returned fragment is display-safe: values preserved from the existing
	* row (`keepEnv`/`keepHeaders`) render as `***`, while the token commits to
	* the RAW fragment the host would append. The token is a two-step integrity
	* ticket, not human proof — authorization happens in {@link writePatch}.
	*
	* @param opJson - JSON of the operation (add / edit / disable / enable).
	* @returns the redacted fragment, target file, operation count, and token.
	*/
	previewPatch(opJson) {
		this.requireOwner();
		const resolution = this.resolveOp(opJson);
		if (!resolution.ok) throw this.issueError(resolution);
		const now = /* @__PURE__ */ new Date();
		const issued = this.writeTokens.issue(renderPatchFragment(resolution.op, now), now.getTime());
		return {
			fragment: renderPatchFragment(redactPatchOp(resolution.op), now),
			file: this.patchFile(),
			ops: 1,
			token: issued.token,
			tokenExpiresAt: issued.expiresAt
		};
	}
	/**
	* Append one CRUD operation to the profile patch layer under an explicit
	* consent gate. Order: kill switch → resolve against loader facts → redeem
	* the preview token → APPROVE → backup → audit → append → verify (rollback
	* on failure).
	*
	* The two-step token is NOT consent: `previewPatch` mints it, so any caller
	* that can preview can also obtain one. It burns on first use, expires after
	* five minutes, and binds the write to the exact RAW fragment resolved from
	* the reviewed operation. Actual authorization:
	*
	* - `writeEnabled: false` rejects every write up front (default).
	* - If a running agent is bound to `sessionId`, the write asks through
	*   `ctx.approval.request` — only `allowed-once` proceeds. The caller's
	*   claims are irrelevant; a missing approval seam fails closed.
	* - With no running agent (settings-page writes happen outside a turn),
	*   `allowUnattendedWrites: true` is required. Enabling it trusts every code
	*   path that can reach the same settings page with write authority.
	* - The token is redeemed before the approval prompt and before any file
	*   mutation, so a refused write cannot replay it.
	*
	* @param opJson - JSON of the operation.
	* @param token - one-time token from `previewPatch` for this exact operation.
	* @param sessionId - optional current session for approval routing.
	* @returns the applied write with audit facts.
	*/
	async writePatch(opJson, token, sessionId) {
		this.requireOwner();
		if (!this.config.writeEnabled) throw new Error("dsh-mcp-panel: profile writes are disabled (config.writeEnabled: false, the default) — a profile patch can add a stdio command the host spawns, so writes must be enabled explicitly with writeEnabled: true");
		const file = this.patchFile();
		if (file === null) throw new Error("dsh-mcp-panel: the profile patch path is unknown (no ctx.baseUrl) — cannot write");
		const resolution = this.resolveOp(opJson);
		if (!resolution.ok) throw this.issueError(resolution);
		const grant = this.writeTokens.consume(token, (issuedAt) => renderPatchFragment(resolution.op, new Date(issuedAt)));
		if (!grant.ok) throw new Error(this.tokenErrorMessage(grant.reason));
		const approvalPath = await this.authorizeWrite(resolution.op.kind, sessionId);
		const appended = await appendPatchFragment(file, grant.fragment, this.config.backupCount, { beforeAppend: ({ backupPath }) => {
			this.auditProfileWrite({
				file,
				backupPath,
				op: resolution.op.kind,
				entryId: resolution.op.entryId,
				approvalPath,
				tokenId: grant.tokenId,
				sessionId
			});
		} });
		if (this.config.writeVerifyEnabled) try {
			await this.verifyWrite(resolution.op);
		} catch (error) {
			const rollback = await appended.restore();
			const logger = this.ctx.logger("dsh-mcp-panel");
			if (rollback.restored) logger.warn(`profile write verification failed; rolled back: ${rollback.detail}`);
			else logger.error(`profile write verification failed and rollback FAILED: ${rollback.detail}`);
			const message = error instanceof Error ? error.message : String(error);
			throw new Error(rollback.restored ? `${message} — the fragment was rolled back (${rollback.detail})` : `${message} — ROLLBACK FAILED (${rollback.detail}); restore manually from ${appended.backupPath}`);
		}
		return {
			file,
			backupPath: appended.backupPath,
			approvalPath,
			bytes: appended.bytes,
			ops: 1,
			note: "The web surface hot-reloads cordis.patch.yml edits; other surfaces restart."
		};
	}
	/**
	* Decide whether one write may proceed and which path authorized it.
	*
	* @param kind - operation kind (for the approval reason only).
	* @param sessionId - caller-supplied session id (untrusted routing hint).
	* @returns the authorizing path.
	* @throws when no consent channel allows the write.
	*/
	async authorizeWrite(kind, sessionId, reason = `append a dsh-mcp-panel operation (${kind}) to the profile patch layer`) {
		const approval = this.ctx.get("approval");
		const agents = this.ctx.get("agents");
		const agent = sessionId === void 0 || sessionId === "" ? void 0 : agents?.get(sessionId);
		if (agent !== void 0 && isAgentRunning(agent)) {
			if (approval === void 0) throw new Error("dsh-mcp-panel: the session has a running agent but no approval channel is composed — refusing the profile write (fail closed)");
			const outcome = await approval.request({
				agent,
				toolName: "mcp-panel/writePatch",
				reason
			});
			if (outcome === ALLOWED_ONCE) return "harness-approval";
			if (outcome === "rejected") throw new Error("dsh-mcp-panel: the profile write was rejected");
			if (outcome === "cancelled") throw new Error("dsh-mcp-panel: approval for the profile write was cancelled");
			throw new Error("dsh-mcp-panel: no approval channel is available for the profile write");
		}
		if (!this.config.allowUnattendedWrites) throw new Error("dsh-mcp-panel: no running agent can approve this profile write. Settings-page writes are unattended and disabled by default — set config.allowUnattendedWrites: true to allow them, which trusts every code path that can reach this same settings page with profile-write authority. Alternatively copy the fragment and apply it yourself.");
		return "unattended-write";
	}
	/**
	* Refuse a non-owner Remote caller. The settings page runs as the owner;
	* Liveshare viewers receive a distinct owner-only refusal even when the
	* owner grants this plugin's methods. In-process callers (commands, tools)
	* have no invocation and pass through.
	*/
	requireOwner() {
		if (principalOf(this.ctx.invocation) !== void 0) throw new RemoteError("mcpPanel/owner-only", "dsh-mcp-panel host management is available only to the owner", {});
	}
	/** Human text for one token refusal (never echoes the token or its hash). */
	tokenErrorMessage(reason) {
		switch (reason) {
			case "expired": return `dsh-mcp-panel: the write token expired (${Math.round(WRITE_TOKEN_TTL_MS / 6e4)} min) — preview the operation again`;
			case "mismatch": return "dsh-mcp-panel: the write token does not match this operation — preview the operation again";
			default: return "dsh-mcp-panel: the write token is unknown or was already used — preview the operation again";
		}
	}
	/**
	* Record one structured audit entry immediately before the fragment lands.
	* A logging failure propagates and aborts the append (fail closed).
	*
	* @param input - write facts (paths, kind, consent path, token id, session).
	*/
	auditProfileWrite(input) {
		const record = {
			event: "mcp-panel.profile-write",
			at: (/* @__PURE__ */ new Date()).toISOString(),
			file: input.file,
			backupPath: input.backupPath,
			op: input.op,
			entryId: input.entryId,
			approvalPath: input.approvalPath,
			tokenId: input.tokenId,
			sessionId: input.sessionId === void 0 || input.sessionId === "" ? null : input.sessionId
		};
		this.ctx.logger("dsh-mcp-panel").info("profile write audit %o", record);
	}
	/**
	* Open the MCP config file in the platform opener. Candidates: the profile
	* patch layer (the layer the console writes) and the global layer
	* (`$DSH_HOME/cordis.patch.yml`). A layer that carries actual MCP
	* declarations wins (see {@link choosePatchFileToOpen}); when neither layer
	* exists the call fails with an actionable error instead of opening nothing.
	* Exported by `mcpPanel/openPatchFile`; the file path is host-computed and
	* never taken from the caller.
	*
	* @returns the file that was opened.
	*/
	openPatchFile() {
		this.requireOwner();
		const candidates = [];
		for (const file of [this.patchFile(), globalPatchFile()]) {
			if (file === null) continue;
			const exists = existsSync(file);
			let hasMcpRows = false;
			if (exists) try {
				const content = readFileSync(file, "utf8");
				hasMcpRows = content.includes("mcp-client") || content.includes("mcp-manager");
			} catch {
				hasMcpRows = false;
			}
			candidates.push({
				file,
				exists,
				hasMcpRows
			});
		}
		const target = choosePatchFileToOpen(candidates);
		if (target === null) throw new Error("dsh-mcp-panel: no MCP config file to open — neither the profile patch layer nor the global layer exists");
		openTextFile(this.ctx, target);
		return { file: target };
	}
	/**
	* Run one `mcp__*` tool through the OFFICIAL pipeline
	* (`ctx.tools.execute`): pre-execute permission policy, approval asks,
	* guards, the tool body, and post-execute all apply exactly as for model
	* calls. Exported by `mcpPanel/callTool`; results are panel-only and never
	* enter model context.
	*
	* @param requestJson - JSON of `{ serverName, toolName, argsJson }`.
	* @param sessionId - optional current session for approval routing.
	* @returns the capped trial result.
	*/
	async callTool(requestJson, sessionId) {
		this.requireOwner();
		if (!this.config.trialEnabled) throw new Error("dsh-mcp-panel: the tool trial console is disabled (config.trialEnabled: false)");
		let request;
		try {
			request = JSON.parse(requestJson);
		} catch {
			throw new Error("dsh-mcp-panel: requestJson is not valid JSON");
		}
		const problem = validateTrialRequest(request);
		if (problem !== null) throw new Error(`dsh-mcp-panel: ${problem}`);
		return this.trialCaller.runTrialCall(this.ctx.tools, agentsOf(this.ctx), sessionId, request, {
			timeoutMs: this.config.trialTimeoutMs,
			maxResultChars: this.config.trialMaxResultChars
		});
	}
	/**
	* Export every configured MCP server as a versioned JSON document (backup or
	* share). A row whose config carries a `!!js` expression (not plain JSON)
	* exports as `{ config: null, reason }` — the expression is never evaluated.
	* @returns the pretty-printed JSON export.
	*/
	exportConfigs() {
		const servers = [];
		for (const entry of this.ctx.loader.entries()) {
			if (entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
			servers.push({
				entryId: entry.options.id,
				config: entry.options.config
			});
		}
		for (const manager of readMcpManager(this.ctx).servers) {
			if (manager.entrySource !== "config" || manager.entry === void 0) continue;
			servers.push({
				source: "manager",
				entryId: "",
				serverName: manager.name,
				config: manager.entry
			});
		}
		return exportMcpConfigs(servers);
	}
	/**
	* Parse an MCP config export into per-server append-only `add` patch
	* fragments WITHOUT touching any file. The client reviews the fragments and
	* confirms a write through the existing `writePatch` gate.
	* @param json - the export JSON text (untrusted).
	* @returns `{ entryId, fragment }` per imported server, in document order.
	*/
	importPreview(json) {
		return parseMcpConfigsImport(json).filter((row) => row.source === "loader").map(({ entryId, config }) => {
			const resolution = this.resolveOp(JSON.stringify({
				kind: "add",
				config
			}));
			if (!resolution.ok) throw this.issueError(resolution);
			return {
				entryId,
				fragment: renderPatchFragment(redactPatchOp(resolution.op))
			};
		});
	}
	/**
	* Parse a configuration document into manager add operations without
	* touching Settings. Each operation is ready for the normal
	* `previewManager`/`writeManager` review flow; a disabled exported entry
	* carries its `enabled: false` intent into the operation.
	*
	* @param json - the export JSON text (untrusted).
	* @returns `{ serverName, opJson }` per manager entry, in document order.
	*/
	importManagerPreview(json) {
		return parseMcpConfigsImport(json).filter((row) => row.source === "manager").map((row) => ({
			serverName: row.serverName,
			opJson: JSON.stringify({
				kind: "add",
				config: row.config,
				...row.enabled === void 0 ? {} : { enabled: row.enabled }
			})
		}));
	}
	/** Resolve one wire op against the live loader facts. */
	resolveOp(opJson) {
		let op;
		try {
			op = JSON.parse(opJson);
		} catch {
			throw new Error("dsh-mcp-panel: opJson is not valid JSON");
		}
		const rawFor = /* @__PURE__ */ new Map();
		const viewFor = /* @__PURE__ */ new Map();
		const existingIds = /* @__PURE__ */ new Set();
		for (const entry of this.ctx.loader.entries()) {
			if (entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
			const entryId = entry.options.id;
			rawFor.set(entryId, entry.options.config);
			viewFor.set(entryId, configViewOf(entry.options.config, `entry:${entryId}`));
			existingIds.add(entryId);
		}
		return resolvePatchOp(op, rawFor, viewFor, existingIds);
	}
	/** Render validation issues as one actionable error. */
	issueError(resolution) {
		return /* @__PURE__ */ new Error(`dsh-mcp-panel: invalid patch operation — ${resolution.issues.map((issue) => issue.text).join(" ")}`);
	}
	/** The loader row for one entry id, or undefined when absent or foreign. */
	entryOf(entryId) {
		for (const entry of this.ctx.loader.entries()) {
			if (entry.options.id !== entryId || entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
			return {
				disabled: entry.disabled,
				config: entry.options.config
			};
		}
	}
	/**
	* Verify that the loader actually re-applied an appended patch operation.
	* The web profile hot-reloads `cordis.patch.yml` edits, so a valid override
	* becomes observable on the live entry within the budget; anything else
	* (a skipped patch, a row inserted by a later-composed layer such as
	* `$DSH_HOME/cordis.patch.yml`, or a name mismatch) leaves the loader
	* unchanged and must not read as success.
	*
	* @param op - the operation that was appended.
	* @param budgetMs - polling budget; the loop checks every 250 ms.
	*/
	async verifyWrite(op, budgetMs = this.config.writeVerifyTimeoutMs) {
		const deadline = Date.now() + budgetMs;
		for (;;) {
			if (this.writeVerified(op)) return;
			if (Date.now() >= deadline) throw new Error(`dsh-mcp-panel: the fragment was appended, but the loader did not apply it within ${budgetMs}ms — the row may live in a layer a profile patch cannot reach (e.g. inserted by \$DSH_HOME/cordis.patch.yml), or the patch was skipped; inspect with dsh --profile web --dump-config`);
			await new Promise((resolve) => setTimeout(resolve, 250));
		}
	}
	/** Whether the loader currently reflects the intent of one applied op. */
	writeVerified(op) {
		const entry = this.entryOf(op.entryId);
		switch (op.kind) {
			case "add": return entry !== void 0;
			case "disable": return entry?.disabled === true;
			case "enable": return entry !== void 0 && entry.disabled === false;
			case "edit": {
				if (entry === void 0) return false;
				const current = entry.config;
				for (const [key, value] of Object.entries(op.rowConfig)) if (current === void 0 || JSON.stringify(current[key]) !== JSON.stringify(value)) return false;
				return true;
			}
		}
	}
	/** One passive-probe sweep over every configured MCP server (both transports). */
	async runPassiveProbes() {
		if (this.passiveRunning) return;
		this.passiveRunning = true;
		try {
			for (const server of this.status().servers) {
				if (server.source === "registry" || !server.configured) continue;
				let hooks;
				try {
					hooks = this.probeJobHooks(server.serverName, this.config.probeTimeoutMs);
				} catch {
					continue;
				}
				const outcome = await hooks.done;
				this.probeStates.set(server.serverName, {
					state: outcome.status === "completed" ? "reachable" : "unreachable",
					checkedAt: Date.now()
				});
			}
		} finally {
			this.passiveRunning = false;
		}
	}
	/**
	* Resolve one configured server's probe spec. Credentials stay inside the
	* returned value and are used for the probe only — they never reach a
	* snapshot, a log, or a display. Streamable-http rows yield their raw
	* endpoint + configured headers; stdio rows yield the launch spec
	* (`command`/`args`, explicit `env` merged after the scrub, optional
	* `cwd`) that the probe spawns.
	*
	* @param serverName - configured namespace.
	* @returns the transport-tagged probe spec, or `undefined` when the server
	*   is not a configured MCP row of either transport.
	*/
	probeSpec(serverName) {
		for (const entry of this.ctx.loader.entries()) {
			if (entry.options.name !== "@deepseek-ai/dsh-mcp-client") continue;
			const config = entry.options.config;
			if (serverNameOf(config, `entry:${entry.options.id}`) !== serverName) continue;
			if (typeof config !== "object" || config === null || Array.isArray(config)) return void 0;
			const row = config;
			if (row["transport"] === "streamable-http") {
				const url = row["url"];
				if (typeof url !== "string" || url === "") return void 0;
				const headersValue = row["headers"];
				const headers = {};
				if (typeof headersValue === "object" && headersValue !== null && !Array.isArray(headersValue)) {
					for (const [name, value] of Object.entries(headersValue)) if (typeof value === "string") headers[name] = value;
				}
				return {
					kind: "http",
					url,
					headers
				};
			}
			if (row["transport"] === "stdio") {
				const command = row["command"];
				if (typeof command !== "string" || command === "") return void 0;
				const argsValue = row["args"];
				const args = [];
				if (Array.isArray(argsValue)) for (const value of argsValue) {
					if (typeof value !== "string") return void 0;
					args.push(value);
				}
				else if (argsValue !== void 0) return void 0;
				const envValue = row["env"];
				const env = {};
				if (typeof envValue === "object" && envValue !== null && !Array.isArray(envValue)) for (const [name, value] of Object.entries(envValue)) {
					if (typeof value !== "string") return void 0;
					env[name] = value;
				}
				else if (envValue !== void 0) return void 0;
				const cwd = row["cwd"];
				if (cwd !== void 0 && (typeof cwd !== "string" || cwd === "")) return void 0;
				return {
					kind: "stdio",
					command,
					args,
					env,
					...typeof cwd === "string" ? { cwd } : {}
				};
			}
			return;
		}
	}
	/**
	* Resolve one server's raw endpoint for the streamable-http probe path.
	* Credentials stay inside this return value and are used for the request
	* only — they never reach a snapshot, a log, or a display.
	*
	* @param serverName - configured namespace.
	* @returns the raw URL + configured headers, or `undefined` when the server
	*   is not a configured streamable-http row.
	*/
	rawEndpoint(serverName) {
		const spec = this.probeSpec(serverName);
		return spec?.kind === "http" ? {
			url: spec.url,
			headers: { ...spec.headers }
		} : void 0;
	}
	/** Unowned `mcp-probe` background jobs, newest first, sanitized for display. */
	probeViews() {
		const jobs = this.ctx.get("jobs");
		if (jobs === void 0) return [];
		return jobs.list().filter((job) => job.kind === PROBE_KIND).map((job) => ({
			id: job.id,
			serverName: job.label.startsWith(PROBE_LABEL_PREFIX) ? job.label.slice(10) : job.label,
			status: KNOWN_JOB_STATUSES.has(job.status) ? job.status : "unknown",
			startedAt: job.startedAt,
			finishedAt: job.finishedAt ?? null,
			detail: job.detail === void 0 ? null : sanitizeText(job.detail)
		})).reverse().slice(0, this.config.maxProbes);
	}
	/** Absolute path of the profile patch layer the console writes, or null. */
	patchFile() {
		const base = this.ctx.baseUrl;
		if (typeof base !== "string" || base === "") return null;
		const dir = base.startsWith("file://") ? fileURLToPath(base) : base;
		return join(dir, PROFILE_PATCH_FILENAME);
	}
};
/** Read one plain field from an unvalidated probe payload. */
function probeField(payload, key) {
	return typeof payload === "object" && payload !== null && !Array.isArray(payload) ? payload[key] : void 0;
}
/** Project one manager probe result onto the panel's sanitized outcome vocabulary. */
function managerProbeOutcome(raw, timeoutMs) {
	const durationRaw = probeField(raw, "durationMs");
	const durationMs = typeof durationRaw === "number" && Number.isFinite(durationRaw) ? Math.floor(durationRaw) : 0;
	let cleanup = "";
	if (probeField(raw, "closeConfirmed") === false) cleanup = "; cleanup unconfirmed";
	const cleanupError = probeField(raw, "cleanupError");
	if (typeof cleanupError === "string" && cleanupError !== "") cleanup = `; cleanup error: ${sanitizeText(cleanupError)}`;
	if (probeField(raw, "ok") === true) {
		const serverInfo = probeField(raw, "serverInfo");
		const nameRaw = probeField(serverInfo, "name");
		const versionRaw = probeField(serverInfo, "version");
		const name = typeof nameRaw === "string" && nameRaw !== "" ? sanitizeText(nameRaw) : "unnamed";
		const version = typeof versionRaw === "string" && versionRaw !== "" ? sanitizeText(versionRaw) : "unknown version";
		const toolNames = probeField(raw, "toolNames");
		return {
			status: "completed",
			detail: `MCP probe ok (server ${name} ${version}, ${Array.isArray(toolNames) ? toolNames.length : 0} tools) in ${durationMs}ms${cleanup}`
		};
	}
	const stageRaw = probeField(raw, "stage");
	const stage = typeof stageRaw === "string" && stageRaw !== "" ? stageRaw : "unknown";
	const messageRaw = probeField(raw, "message");
	return {
		status: "failed",
		detail: `${typeof messageRaw === "string" && messageRaw !== "" ? sanitizeText(messageRaw) : `probe failed or timed out after ${timeoutMs}ms`} (stage ${stage}, ${durationMs}ms)${cleanup}`
	};
}
/** Extract bounded, sanitized advertised tool names from a manager probe payload. */
function managerProbeToolNames(raw) {
	const toolNames = probeField(raw, "toolNames");
	if (!Array.isArray(toolNames)) return void 0;
	return toolNames.filter((entry) => typeof entry === "string" && entry !== "").map((entry) => sanitizeText(entry).slice(0, 128)).slice(0, 256);
}
/**
* Run one manager-owned server probe as a background job: abort cancels the
* manager probe, and only sanitized display text settles the job.
*/
function managerProbeJob(probe, serverName, timeoutMs) {
	const controller = new AbortController();
	const timer = setTimeout(() => {
		controller.abort();
	}, timeoutMs);
	timer.unref?.();
	return {
		cancel: () => {
			controller.abort();
		},
		done: Promise.resolve().then(() => probe(serverName, {
			signal: controller.signal,
			timeoutMs
		})).then((result) => managerProbeOutcome(result, timeoutMs)).catch((error) => ({
			status: "failed",
			detail: sanitizeError(error)
		})).finally(() => {
			clearTimeout(timer);
		})
	};
}
/** Read the optional agent registry face from a context. */
function agentsOf(ctx) {
	const agents = ctx.get("agents");
	if (typeof agents !== "object" || agents === null) return void 0;
	return agents;
}
/** Read the manager entry's durable enabled intent, defaulting to enabled. */
function enabledOf(entry) {
	if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return true;
	const enabled = entry["enabled"];
	return typeof enabled === "boolean" ? enabled : true;
}
/** Sanitize the manager's explicit-authorization result for the wire. */
function authorizationViewOf(raw) {
	const view = mapManagerAuthorization(raw);
	if (view === null) return null;
	return {
		...view,
		lastError: view.lastError === null ? null : sanitizeError(view.lastError)
	};
}
//#endregion
//#region src/upstream.ts
/** Exact event name, exported so consumers never hardcode the literal twice. */
const MCP_STATUS_EVENT = "mcp/status";
//#endregion
//#region src/mcp-apps.ts
/**
* SEP-1865 MCP Apps (`ui://`) detection and server-level aggregation for `dsh-mcp-panel`.
* Links MCP tools declaring `_meta.ui.resourceUri` to `dsh-mcp-iframe` without exposing
* any secret headers or tokens in snapshots.
*/
const UI_URI_RE = /^ui:\/\/([a-zA-Z0-9._-]+)(\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/;
function isValidUiResourceUri(uri) {
	if (typeof uri !== "string") return false;
	const trimmed = uri.trim();
	if (!UI_URI_RE.test(trimmed)) return false;
	if (trimmed.includes("..") || /[\r\n\0]/.test(trimmed)) return false;
	return true;
}
function readUiBlock(tool) {
	const meta = tool._meta ?? tool.meta;
	if (!meta || typeof meta !== "object") return null;
	const ui = meta.ui;
	if (ui && typeof ui === "object") return ui;
	if (typeof meta["ui/resourceUri"] === "string") return { resourceUri: meta["ui/resourceUri"] };
	return null;
}
function detectMcpAppsTools(tools) {
	const found = [];
	for (const tool of tools) {
		if (!tool || typeof tool.name !== "string") continue;
		const ui = readUiBlock(tool);
		if (!ui) continue;
		const rawUri = ui.resourceUri;
		if (!isValidUiResourceUri(rawUri)) continue;
		found.push({
			toolName: tool.name,
			serverName: typeof tool.server === "string" ? tool.server : null,
			resourceUri: rawUri.trim(),
			prefersBorder: ui.prefersBorder !== false,
			hasCsp: Boolean(ui.csp && typeof ui.csp === "object"),
			iframeBridgePackage: "dsh-mcp-iframe"
		});
	}
	return found;
}
function summarizeServerMcpApps(serverName, tools) {
	const scoped = tools.filter((t) => !t.server || t.server === serverName);
	const uiTools = detectMcpAppsTools(scoped).map((item) => ({
		...item,
		serverName: item.serverName ?? serverName
	}));
	return {
		serverName,
		totalTools: scoped.length,
		uiToolCount: uiTools.length,
		supportsMcpApps: uiTools.length > 0,
		recommendedHostPlugin: uiTools.length > 0 ? "dsh-mcp-iframe" : null,
		uiTools
	};
}
//#endregion
//#region src/index.ts
const name = "mcp-panel";
/** Hard services: the facts the console reads. `commands`/`jobs` are optional children. */
const inject = ["tools", "loader"];
/**
* Mount the console: the snapshot/action service, the upstream status seam
* consumer, the `/mcp` command (when commands exist), and the probe tool
* (when enabled and a job registry exists).
*
* @param ctx - context carrying tools + loader.
* @param config - raw loader config; defaults applied through {@link resolveConfig}.
*/
async function apply(ctx, config) {
	const fiber = ctx.fiber;
	if (fiber?.isDisposed || (typeof fiber?.isLive === "boolean" ? !fiber.isLive : fiber?.uid === null) || fiber?.signal?.aborted) return;
	const resolved = resolveConfig(config);
	const catalog = mergeCatalog(DEFAULT_CATALOG, resolved.catalogEntries);
	await ctx.plugin(McpPanelService, {
		probeTimeoutMs: resolved.probeTimeoutMs,
		maxProbes: resolved.maxProbes,
		refreshIntervalMs: resolved.refreshIntervalMs,
		passiveProbeEnabled: resolved.passiveProbeEnabled,
		passiveProbeIntervalMs: resolved.passiveProbeIntervalMs,
		trialEnabled: resolved.trialEnabled,
		trialTimeoutMs: resolved.trialTimeoutMs,
		trialMaxResultChars: resolved.trialMaxResultChars,
		writeEnabled: resolved.writeEnabled,
		allowUnattendedWrites: resolved.allowUnattendedWrites,
		writeVerifyEnabled: resolved.writeVerifyEnabled,
		writeVerifyTimeoutMs: resolved.writeVerifyTimeoutMs,
		backupCount: resolved.backupCount,
		catalog
	});
	if (fiber?.isDisposed || (typeof fiber?.isLive === "boolean" ? !fiber.isLive : fiber?.uid === null) || fiber?.signal?.aborted) return;
	const service = ctx.get("mcpPanel");
	ctx.on(MCP_STATUS_EVENT, (payload) => {
		service.observe(payload);
	});
	ctx.on("mcp-manager/status", (serverName, status) => {
		service.observeManagerStatus(serverName, status);
	});
	const query = ctx.get("mcpStatus");
	if (query !== void 0) for (const status of query.list()) service.observe(status);
	ctx.inject(["commands"], (scope) => {
		const scopeFiber = scope.fiber;
		if (fiber?.isDisposed || fiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return;
		scope.effect(() => scope.commands.register(mcpCommand(service, resolved.outputLanguage)), "dsh-mcp-panel: /mcp command");
	});
	ctx.inject(["jobs"], (scope) => {
		const scopeFiber = scope.fiber;
		if (fiber?.isDisposed || fiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return;
		scope.effect(() => scope.jobs.attachController("dsh-mcp-panel"), "dsh-mcp-panel: jobs controller");
		if (resolved.probeEnabled) scope.effect(() => scope.tools.register(mcpProbeTool(service, scope.jobs, resolved.probeTimeoutMs)), "dsh-mcp-panel: probe tool");
	});
}
//#endregion
export { CATALOG_SCHEMA, Config, DEFAULT_CATALOG, DEPRECATED_MCP_TRANSPORTS, MCP_CONFIG_EXPORT_SCHEMA, MCP_PROTOCOL_VERSION, MCP_STATUS_EVENT, McpPanelService, REDACTED_SECRET, RESOURCE_TOOL_NAMES, RESOURCE_TOOL_SET, WRITE_TOKEN_TTL_MS, WriteTokenStore, aggregateServerView, aggregateSnapshot, appendPatchFragment, apply, catalogIssues, catalogOverlayIssues, catalogToConfigInput, configViewOf, countServerTools, createTrialCaller, defaultEntryId, deriveTarget, detectMcpAppsTools, diagnoseServer, dryRunMcpConfigsImport, exportMcpConfigs, groupMcpTools, inject, isDeprecatedMcpTransport, isValidUiResourceUri, mcpCommand, mcpProbeTool, mergeCatalog, mergeServerConfig, name, nextEntryId, parseMcpArgs, parseMcpConfigsImport, probeEndpoint, probeJob, redactPatchOp, renderHealth, renderList, renderPatchFragment, renderPatchSuggestion, renderServer, renderTools, renderTrialCall, resolveConfig, resolvePatchOp, sanitizeError, sanitizeText, sanitizeUrl, serverNameOf, summarizeServerMcpApps, validateServerConfig, validateTrialRequest, yamlScalar };
