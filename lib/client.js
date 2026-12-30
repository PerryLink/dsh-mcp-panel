window.__ModuleLoader__.load({
	id: "dsh-mcp-panel",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/client/present.ts
		/**
		* Derive the connection badge for one server row. Order matters: the entry
		* being disabled or its fiber failed is a configuration fact that beats the
		* (derived or upstream) connection phase.
		*
		* @param view - the assembled server view.
		* @returns the badge code and tone.
		*/
		function connectionBadge(view) {
			if (view.source === "registry") return {
				badge: "unknown",
				tone: "muted"
			};
			if (!view.enabled || view.phase === "disabled") return {
				badge: "disabled",
				tone: "muted"
			};
			if (view.fiberPhase === "failed") return {
				badge: "failed",
				tone: "error"
			};
			switch (view.phase) {
				case "connected": return {
					badge: "connected",
					tone: "ok"
				};
				case "connecting":
				case "waiting": return {
					badge: view.phase,
					tone: "warn"
				};
				case "waiting-credentials": return {
					badge: "waiting-credentials",
					tone: "warn"
				};
				case "waiting-authorization": return {
					badge: "waiting-authorization",
					tone: "warn"
				};
				case "failed": return {
					badge: "failed",
					tone: "error"
				};
				case "exhausted": return {
					badge: "exhausted",
					tone: "error"
				};
				case "disposed": return {
					badge: "disposed",
					tone: "muted"
				};
				default: return {
					badge: "unknown",
					tone: "muted"
				};
			}
		}
		/** Badge for one probe state. */
		function probeBadge(status) {
			switch (status) {
				case "completed": return {
					badge: "completed",
					tone: "ok"
				};
				case "running": return {
					badge: "running",
					tone: "warn"
				};
				case "stopping": return {
					badge: "stopping",
					tone: "warn"
				};
				case "failed": return {
					badge: "failed",
					tone: "error"
				};
				case "killed": return {
					badge: "killed",
					tone: "muted"
				};
				default: return {
					badge: "unknown",
					tone: "muted"
				};
			}
		}
		/**
		* Project the wire snapshot onto render-ready rows.
		*
		* @param snapshot - the `mcpPanel/status` value.
		* @param now - epoch ms anchor for age computations (keeps the fold pure).
		* @returns the tab model.
		*/
		function presentMcpPanel(snapshot, now = Date.now()) {
			return {
				servers: snapshot.servers.map((view) => {
					const { badge, tone } = connectionBadge(view);
					return {
						view,
						badge,
						tone,
						hasError: view.lastError !== null && view.lastError !== "",
						reconnects: view.reconnectCount < 0 ? null : view.reconnectCount,
						ageSeconds: view.observedAt === null ? null : Math.max(0, Math.floor((now - view.observedAt) / 1e3)),
						hasAttemptBudget: view.attempt >= 0 || view.maxAttempts > 0
					};
				}),
				probes: snapshot.probes.map((view) => {
					const { badge, tone } = probeBadge(view.status);
					return {
						view,
						badge,
						tone
					};
				}),
				empty: snapshot.servers.length === 0,
				sources: snapshot.sources,
				observed: snapshot.observed,
				patchFile: snapshot.patchFile,
				refreshIntervalMs: snapshot.refreshIntervalMs,
				capabilities: snapshot.capabilities,
				trial: snapshot.trial,
				writeEnabled: snapshot.writeEnabled
			};
		}
		/**
		* Decide which empty-state message is accurate. "No servers configured" and
		* "a manager is composed but its server API is unreadable by this panel
		* version" are different facts and must not share one message.
		*
		* @param snapshot - the wire snapshot.
		* @returns the empty-state kind (`none` when at least one server renders).
		*/
		function emptyStateOf(snapshot) {
			if (snapshot.servers.length > 0) return "none";
			if (snapshot.sources.manager !== "absent" && !snapshot.sources.managerReadable) return "manager-unreadable";
			return "empty";
		}
		/**
		* Count the summary facts for the tab header line. Counting is derived from
		* the same badge codes the cards show, so the line can never disagree with
		* the rows beneath it.
		*
		* @param servers - the presented server rows (typically the filtered list).
		* @returns the summary counts.
		*/
		function summarizePanel(servers) {
			let connected = 0;
			let errored = 0;
			for (const row of servers) if (row.badge === "connected") connected += 1;
			else if (row.badge === "failed" || row.badge === "exhausted") errored += 1;
			return {
				total: servers.length,
				connected,
				errored
			};
		}
		/**
		* Filter server rows by a case-insensitive substring match against the
		* server name or its display target. An empty query returns the rows
		* unchanged (stable identity, no copies).
		*
		* @param servers - the presented server rows.
		* @param query - the raw filter text.
		* @returns the matching rows.
		*/
		function filterServers(servers, query) {
			const needle = query.trim().toLocaleLowerCase();
			if (needle === "") return servers;
			return servers.filter((row) => row.view.serverName.toLocaleLowerCase().includes(needle) || row.view.target.toLocaleLowerCase().includes(needle));
		}
		//#endregion
		//#region src/client/ServerEditor.tsx
		/** Server CRUD editor: form → patch fragment → copy or approval-gated write. */
		let rowCounter = 0;
		/** Allocate one row identity from the editor's shared monotonic sequence. */
		function nextMapRowId() {
			return ++rowCounter;
		}
		/** Render the CRUD editor. */
		function ServerEditor({ t, view, entryId, writeEnabled, actions, onClose, onWritten }) {
			const isEdit = view !== null;
			const [serverName, setServerName] = (0, react.useState)(view?.serverName ?? "");
			const [transport, setTransport] = (0, react.useState)(view?.transport === "streamable-http" ? "streamable-http" : "stdio");
			const [command, setCommand] = (0, react.useState)(view?.command ?? "");
			const [args, setArgs] = (0, react.useState)((view?.args ?? []).join("\n"));
			const [cwd, setCwd] = (0, react.useState)(view?.cwd ?? "");
			const [url, setUrl] = (0, react.useState)(view?.url ?? "");
			const [timeout, setTimeoutText] = (0, react.useState)(view?.toolCallTimeoutMs == null ? "" : String(view.toolCallTimeoutMs));
			const [failFast, setFailFast] = (0, react.useState)(view?.failOnStartupError === true);
			const [reconnectEnabled, setReconnectEnabled] = (0, react.useState)(view === null || view.reconnectEnabled === null ? true : view.reconnectEnabled);
			const [reconnectAttempts, setReconnectAttempts] = (0, react.useState)(view === null || view.reconnectMaxAttempts === null ? "" : String(view.reconnectMaxAttempts));
			const [toolLoading, setToolLoading] = (0, react.useState)(view?.toolLoading ?? "");
			const [envRows, setEnvRows] = (0, react.useState)(() => initialRows$1(view?.envKeys ?? []));
			const [headerRows, setHeaderRows] = (0, react.useState)(() => initialRows$1(view?.headerKeys ?? []));
			const [preview, setPreview] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(false);
			const [armed, setArmed] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const [notice, setNotice] = (0, react.useState)(null);
			const [written, setWritten] = (0, react.useState)(null);
			const rowsToMap = (rows, existingKeys) => {
				const entries = {};
				const keep = [];
				for (const row of rows) {
					const key = row.key.trim();
					if (key === "") continue;
					if (existingKeys.includes(key) && row.value === "") keep.push(key);
					else entries[key] = row.value;
				}
				return {
					entries,
					keep
				};
			};
			const buildOp = () => {
				const existingEnv = view?.envKeys ?? [];
				const existingHeaders = view?.headerKeys ?? [];
				const env = rowsToMap(envRows, existingEnv);
				const headers = rowsToMap(headerRows, existingHeaders);
				const config = {
					serverName: serverName.trim(),
					transport,
					...transport === "stdio" ? {
						command: command.trim(),
						...args.trim() === "" ? {} : { args: args.split("\n").map((line) => line.trim()).filter((line) => line !== "") },
						...cwd.trim() === "" ? {} : { cwd: cwd.trim() },
						env: env.entries,
						...isEdit ? { keepEnv: env.keep } : {}
					} : {
						url: url.trim(),
						headers: headers.entries,
						...isEdit ? { keepHeaders: headers.keep } : {}
					},
					...timeout.trim() === "" ? {} : { toolCallTimeoutMs: Number(timeout) },
					failOnStartupError: failFast,
					reconnectEnabled,
					...reconnectAttempts.trim() === "" ? {} : { reconnectMaxAttempts: Number(reconnectAttempts) },
					...toolLoading === "" ? {} : { toolLoading }
				};
				return isEdit ? {
					kind: "edit",
					entryId,
					config
				} : {
					kind: "add",
					config
				};
			};
			const doPreview = () => {
				setError(null);
				setNotice(null);
				setWritten(null);
				setArmed(false);
				setBusy(true);
				const opJson = JSON.stringify(buildOp());
				Promise.resolve().then(() => actions.previewPatch(opJson)).then((result) => {
					setPreview({
						result,
						opJson
					});
					setBusy(false);
				}, (failure) => {
					setError(messageOf$1(failure));
					setBusy(false);
				});
			};
			const doWrite = () => {
				if (preview === null) return;
				if (JSON.stringify(buildOp()) !== preview.opJson) {
					setError(t("previewStale"));
					setArmed(false);
					return;
				}
				setError(null);
				setNotice(null);
				setBusy(true);
				Promise.resolve().then(() => actions.writePatch(preview.opJson, preview.result.token)).then((result) => {
					setWritten(result);
					setBusy(false);
					setArmed(false);
					setNotice(t("writeDone").replace("{file}", result.file).replace("{backup}", result.backupPath));
					onWritten();
				}, (failure) => {
					setError(t("writeFailed").replace("{message}", messageOf$1(failure)));
					setBusy(false);
				});
			};
			const copy = () => {
				if (preview === null) return;
				navigator.clipboard?.writeText(preview.result.fragment).then(() => {
					setNotice(t("patchCopied"));
				}, (failure) => {
					setError(t("copyFailed").replace("{message}", messageOf$1(failure)));
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-editor",
				"data-mcp-editor": isEdit ? entryId : "new",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", {
						className: "dmcp-heading",
						children: isEdit ? t("editorTitleEdit").replace("{name}", view?.serverName ?? "") : t("editorTitleAdd")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-form",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldServerName") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: serverName,
									onChange: (event) => {
										setServerName(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldTransport") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									value: transport,
									onChange: (event) => {
										setTransport(event.currentTarget.value === "streamable-http" ? "streamable-http" : "stdio");
									},
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "stdio",
										children: "stdio"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "streamable-http",
										children: "streamable-http"
									})]
								})]
							}),
							transport === "stdio" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldCommand") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: command,
										onChange: (event) => {
											setCommand(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldArgs") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
										rows: 3,
										value: args,
										onChange: (event) => {
											setArgs(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldCwd") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: cwd,
										onChange: (event) => {
											setCwd(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(MapEditor, {
									label: t("fieldEnv"),
									rows: envRows,
									setRows: setEnvRows,
									t
								})
							] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldUrl") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: url,
									onChange: (event) => {
										setUrl(event.currentTarget.value);
									}
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MapEditor, {
								label: t("fieldHeaders"),
								rows: headerRows,
								setRows: setHeaderRows,
								t
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "number",
									min: 1,
									value: timeout,
									onChange: (event) => {
										setTimeoutText(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-check",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: failFast,
									onChange: (event) => {
										setFailFast(event.currentTarget.checked);
									}
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldFailFast") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-check",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: reconnectEnabled,
									onChange: (event) => {
										setReconnectEnabled(event.currentTarget.checked);
									}
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectEnabled") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectMaxAttempts") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "number",
									min: 1,
									value: reconnectAttempts,
									onChange: (event) => {
										setReconnectAttempts(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldToolLoading") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									"data-mcp-field": "toolLoading",
									value: toolLoading,
									onChange: (event) => {
										const value = event.currentTarget.value;
										setToolLoading(value === "eager" || value === "on-demand" ? value : "");
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: t("toolLoadingDefault")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "eager",
											children: t("toolLoadingEager")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "on-demand",
											children: t("toolLoadingOnDemand")
										})
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-editor-actions",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dmcp-action",
							onClick: doPreview,
							disabled: busy,
							children: t("previewPatch")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dmcp-action",
							onClick: onClose,
							disabled: busy,
							children: t("cancel")
						})]
					}),
					error !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-error-text",
						role: "alert",
						children: error
					}) : null,
					notice !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-notice",
						children: notice
					}) : null,
					preview !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-patch",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-patch-hint",
								children: preview.result.file === null ? t("patchFileUnknown") : t("patchFor").replace("{file}", preview.result.file)
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								className: "dmcp-fragment",
								children: preview.result.fragment
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dmcp-editor-actions",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									onClick: copy,
									children: t("copyPatch")
								}), writeEnabled && preview.result.file !== null ? armed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action dmcp-confirm",
									onClick: doWrite,
									disabled: busy,
									children: t("confirmWrite")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									onClick: () => {
										setArmed(true);
									},
									disabled: busy,
									children: t("writeToProfile")
								}) : null]
							}),
							armed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: t("writeRequiresConfirm")
							}) : null,
							!writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-error-text",
								children: t("writeDisabled")
							}) : null,
							written !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: t(prevWrittenLabel$1(written.approvalPath))
							}) : null
						]
					}) : null
				]
			});
		}
		/** Localized approval-channel label for one write result. */
		function prevWrittenLabel$1(path) {
			return path === "harness-approval" ? "approvalHarness" : "approvalUnattended";
		}
		/** Build the initial row list from existing keys (values left blank = keep). */
		function initialRows$1(keys) {
			return keys.map((key) => ({
				id: ++rowCounter,
				key,
				value: ""
			}));
		}
		/** Key/value row editor with add/remove; blank values on existing keys mean "keep". */
		function MapEditor({ label, rows, setRows, t }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("fieldset", {
				className: "dmcp-map",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("legend", { children: label }),
					rows.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-status",
						children: t("none")
					}) : null,
					rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-map-row",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								type: "text",
								className: "dmcp-map-key",
								"aria-label": t("keyColumn"),
								placeholder: t("keyColumn"),
								value: row.key,
								onChange: (event) => {
									const value = event.currentTarget.value;
									setRows((current) => current.map((entry) => entry.id === row.id ? {
										...entry,
										key: value
									} : entry));
								}
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								type: "text",
								className: "dmcp-map-value",
								"aria-label": t("valueColumn"),
								placeholder: t("unchanged"),
								value: row.value,
								onChange: (event) => {
									const value = event.currentTarget.value;
									setRows((current) => current.map((entry) => entry.id === row.id ? {
										...entry,
										value
									} : entry));
								}
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dmcp-action",
								"aria-label": t("removeRow"),
								onClick: () => {
									setRows((current) => current.filter((entry) => entry.id !== row.id));
								},
								children: t("removeRow")
							})
						]
					}, row.id)),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "dmcp-action",
						onClick: () => {
							setRows((current) => [...current, {
								id: ++rowCounter,
								key: "",
								value: ""
							}]);
						},
						children: t("addRow")
					})
				]
			});
		}
		/** Message text of an arbitrary thrown value. */
		function messageOf$1(failure) {
			return failure instanceof Error ? failure.message : String(failure);
		}
		//#endregion
		//#region src/client/ManagerServerEditor.tsx
		/** Manager-native server editor: manager config.servers through official Settings. */
		/** Build initial key/value rows; all values start blank so existing secrets are preserved. */
		function initialRows(keys) {
			return keys.map((key) => ({
				id: nextMapRowId(),
				key,
				value: ""
			}));
		}
		/** Message text of an arbitrary thrown value. */
		function messageOf(value) {
			return value instanceof Error ? value.message : String(value);
		}
		/** Render one manager-native server editor. */
		function ManagerServerEditor({ t, mode, view, writeEnabled, actions, onClose, onWritten }) {
			const isEdit = mode === "edit";
			const [serverName, setServerName] = (0, react.useState)(view?.serverName ?? "");
			const [transport, setTransport] = (0, react.useState)(view?.transport === "streamable-http" ? "streamable-http" : "stdio");
			const [command, setCommand] = (0, react.useState)(view?.command ?? "");
			const [args, setArgs] = (0, react.useState)((view?.args ?? []).join("\n"));
			const [cwd, setCwd] = (0, react.useState)(view?.cwd ?? "");
			const [url, setUrl] = (0, react.useState)(view?.url ?? "");
			const [timeout, setTimeoutText] = (0, react.useState)(view?.toolCallTimeoutMs == null ? "" : String(view.toolCallTimeoutMs));
			const [startupTimeout, setStartupTimeout] = (0, react.useState)(view?.startupTimeoutMs == null ? "" : String(view.startupTimeoutMs));
			const [closeTimeout, setCloseTimeout] = (0, react.useState)(view?.closeTimeoutMs == null ? "" : String(view.closeTimeoutMs));
			const [reconnectEnabled, setReconnectEnabled] = (0, react.useState)(view === null || view.reconnectEnabled === null ? true : view.reconnectEnabled);
			const [reconnectAttempts, setReconnectAttempts] = (0, react.useState)(view?.reconnectMaxAttempts == null ? "" : String(view.reconnectMaxAttempts));
			const [reconnectInitial, setReconnectInitial] = (0, react.useState)(view?.reconnectInitialDelayMs == null ? "" : String(view.reconnectInitialDelayMs));
			const [reconnectMaxDelay, setReconnectMaxDelay] = (0, react.useState)(view?.reconnectMaxDelayMs == null ? "" : String(view.reconnectMaxDelayMs));
			const [toolLoading, setToolLoading] = (0, react.useState)(view?.toolLoading ?? "");
			const [envRows, setEnvRows] = (0, react.useState)(() => initialRows(view?.envKeys ?? []));
			const [headerRows, setHeaderRows] = (0, react.useState)(() => initialRows(view?.headerKeys ?? []));
			const [oauthEnabled, setOAuthEnabled] = (0, react.useState)(view?.oauth !== null && view?.oauth !== void 0);
			const [oauthKey, setOAuthKey] = (0, react.useState)(view?.oauth?.credentialKey ?? "");
			const [oauthClientId, setOAuthClientId] = (0, react.useState)(view?.oauth?.clientId ?? "");
			const [oauthScope, setOAuthScope] = (0, react.useState)(view?.oauth?.scope ?? "");
			const [oauthRequestTimeout, setOAuthRequestTimeout] = (0, react.useState)(view?.oauth?.requestTimeoutMs === null ? "" : String(view?.oauth?.requestTimeoutMs ?? ""));
			const [oauthAuthTimeout, setOAuthAuthTimeout] = (0, react.useState)(view?.oauth?.authorizationTimeoutMs === null ? "" : String(view?.oauth?.authorizationTimeoutMs ?? ""));
			const [preview, setPreview] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(false);
			const [armed, setArmed] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const [notice, setNotice] = (0, react.useState)(null);
			const [written, setWritten] = (0, react.useState)(null);
			const [credentialRef, setCredentialRef] = (0, react.useState)("");
			const [credentialValue, setCredentialValue] = (0, react.useState)("");
			const [credentialBusy, setCredentialBusy] = (0, react.useState)(false);
			const [credentialNotice, setCredentialNotice] = (0, react.useState)(null);
			const [credentialError, setCredentialError] = (0, react.useState)(null);
			const rowsToMap = (rows, existingKeys) => {
				const entries = {};
				const keep = [];
				for (const row of rows) {
					const key = row.key.trim();
					if (key === "") continue;
					if (existingKeys.includes(key) && row.value === "") keep.push(key);
					else entries[key] = row.value;
				}
				return {
					entries,
					keep
				};
			};
			const optionalNumber = (text, label, problems) => {
				if (text.trim() === "") return void 0;
				const value = Number(text);
				if (!Number.isInteger(value) || value < 1) {
					problems.push(t("positiveInteger").replace("{field}", label));
					return;
				}
				return value;
			};
			const buildConfig = (problems) => {
				const existingEnv = view?.envKeys ?? [];
				const existingHeaders = view?.headerKeys ?? [];
				const env = rowsToMap(envRows, existingEnv);
				const headers = rowsToMap(headerRows, existingHeaders);
				const config = {
					serverName: serverName.trim(),
					transport,
					...transport === "stdio" ? {
						command: command.trim(),
						...args.trim() === "" ? {} : { args: args.split("\n").map((line) => line.trim()).filter((line) => line !== "") },
						...cwd.trim() === "" ? {} : { cwd: cwd.trim() },
						env: env.entries,
						...isEdit ? { keepEnv: env.keep } : {}
					} : {
						url: url.trim(),
						headers: headers.entries,
						...isEdit ? { keepHeaders: headers.keep } : {}
					},
					...timeout.trim() === "" ? {} : { toolCallTimeoutMs: optionalNumber(timeout, t("fieldTimeout"), problems) },
					...startupTimeout.trim() === "" ? {} : { startupTimeoutMs: optionalNumber(startupTimeout, t("fieldStartupTimeout"), problems) },
					...closeTimeout.trim() === "" ? {} : { closeTimeoutMs: optionalNumber(closeTimeout, t("fieldCloseTimeout"), problems) },
					reconnectEnabled,
					...reconnectAttempts.trim() === "" ? {} : { reconnectMaxAttempts: optionalNumber(reconnectAttempts, t("fieldReconnectMaxAttempts"), problems) },
					...reconnectInitial.trim() === "" ? {} : { reconnectInitialDelayMs: optionalNumber(reconnectInitial, t("fieldReconnectInitialDelay"), problems) },
					...reconnectMaxDelay.trim() === "" ? {} : { reconnectMaxDelayMs: optionalNumber(reconnectMaxDelay, t("fieldReconnectMaxDelay"), problems) },
					...toolLoading === "" ? {} : { toolLoading }
				};
				let oauth = null;
				if (transport === "streamable-http" && oauthEnabled) {
					const key = oauthKey.trim() === "" ? `mcp-client/${serverName.trim()}` : oauthKey.trim();
					if (!key.startsWith("mcp-client/")) problems.push(t("oauthKeyRequired"));
					oauth = {
						credentialKey: key,
						...oauthClientId.trim() === "" ? {} : { clientId: oauthClientId.trim() },
						...oauthScope.trim() === "" ? {} : { scope: oauthScope.trim() },
						...oauthRequestTimeout.trim() === "" ? {} : { requestTimeoutMs: optionalNumber(oauthRequestTimeout, t("fieldOAuthRequestTimeout"), problems) },
						...oauthAuthTimeout.trim() === "" ? {} : { authorizationTimeoutMs: optionalNumber(oauthAuthTimeout, t("fieldOAuthAuthorizationTimeout"), problems) }
					};
				}
				config["oauth"] = oauth;
				return config;
			};
			const buildOperation = () => {
				const problems = [];
				if (serverName.trim() === "") problems.push(t("serverNameRequired"));
				const config = buildConfig(problems);
				if (transport === "streamable-http" && url.trim() === "") problems.push(t("urlRequired"));
				if (transport === "stdio" && command.trim() === "") problems.push(t("commandRequired"));
				const op = isEdit ? {
					kind: "edit",
					serverName: serverName.trim(),
					config
				} : {
					kind: "add",
					config
				};
				return {
					opJson: JSON.stringify(op),
					problems
				};
			};
			const doPreview = () => {
				setError(null);
				setNotice(null);
				setWritten(null);
				setArmed(false);
				const { opJson, problems } = buildOperation();
				if (problems.length > 0) {
					setError(problems.join(" "));
					return;
				}
				setBusy(true);
				Promise.resolve().then(() => actions.previewManager(opJson)).then((result) => {
					setPreview({
						result,
						opJson
					});
					setBusy(false);
				}, (failure) => {
					setError(messageOf(failure));
					setBusy(false);
				});
			};
			const doWrite = () => {
				if (preview === null) return;
				if (buildOperation().opJson !== preview.opJson) {
					setError(t("previewStale"));
					setArmed(false);
					return;
				}
				setError(null);
				setNotice(null);
				setBusy(true);
				Promise.resolve().then(() => actions.writeManager(preview.opJson, preview.result.token, preview.result.revision)).then((result) => {
					setWritten(result);
					setPreview(null);
					setArmed(false);
					setBusy(false);
					setNotice(t("managerWriteDone").replace("{namespace}", result.namespace));
					onWritten();
				}, (failure) => {
					setError(t("writeFailed").replace("{message}", messageOf(failure)));
					setBusy(false);
				});
			};
			/** Store a host-side credential without ever displaying its value again. */
			const doStoreCredential = () => {
				setCredentialError(null);
				setCredentialNotice(null);
				setCredentialBusy(true);
				Promise.resolve().then(() => actions.storeCredential(credentialRef.trim(), credentialValue)).then((result) => {
					setCredentialBusy(false);
					setCredentialValue("");
					setCredentialNotice(t("credentialStored").replaceAll("{ref}", result.ref));
				}, (failure) => {
					setCredentialBusy(false);
					setCredentialError(t("writeFailed").replace("{message}", messageOf(failure)));
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-editor",
				"data-mcp-manager-editor": isEdit ? serverName : "new",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", {
						className: "dmcp-heading",
						children: isEdit ? t("managerEditorTitleEdit").replace("{name}", serverName) : t("managerEditorTitleAdd")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-patch-hint",
						children: t("managerWriteHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-form",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldServerName") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: serverName,
									readOnly: isEdit,
									onChange: (event) => {
										setServerName(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldTransport") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									value: transport,
									onChange: (event) => {
										setTransport(event.currentTarget.value === "streamable-http" ? "streamable-http" : "stdio");
									},
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "stdio",
										children: "stdio"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "streamable-http",
										children: "streamable-http"
									})]
								})]
							}),
							transport === "stdio" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldCommand") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: command,
										onChange: (event) => {
											setCommand(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldArgs") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
										rows: 3,
										value: args,
										onChange: (event) => {
											setArgs(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldCwd") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: cwd,
										onChange: (event) => {
											setCwd(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(MapEditor, {
									label: t("fieldEnv"),
									rows: envRows,
									setRows: setEnvRows,
									t
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "dmcp-patch-hint",
									children: t("credentialTemplateHint")
								})
							] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldUrl") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: url,
										onChange: (event) => {
											setUrl(event.currentTarget.value);
										}
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(MapEditor, {
									label: t("fieldHeaders"),
									rows: headerRows,
									setRows: setHeaderRows,
									t
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "dmcp-patch-hint",
									children: t("credentialTemplateHint")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("fieldset", {
									className: "dmcp-map",
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("legend", { children: t("fieldOAuth") }),
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
											className: "dmcp-field",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthEnable") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: oauthEnabled,
												onChange: (event) => {
													const next = event.currentTarget.checked;
													setOAuthEnabled(next);
													if (next && oauthKey.trim() === "" && serverName.trim() !== "") setOAuthKey(`mcp-client/${serverName.trim()}`);
												}
											})]
										}),
										oauthEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: "dmcp-field",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthCredentialKey") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "text",
													value: oauthKey,
													onChange: (event) => {
														setOAuthKey(event.currentTarget.value);
													}
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: "dmcp-field",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthClientId") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "text",
													value: oauthClientId,
													onChange: (event) => {
														setOAuthClientId(event.currentTarget.value);
													}
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: "dmcp-field",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthScope") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "text",
													value: oauthScope,
													onChange: (event) => {
														setOAuthScope(event.currentTarget.value);
													}
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: "dmcp-field",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthRequestTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "text",
													value: oauthRequestTimeout,
													onChange: (event) => {
														setOAuthRequestTimeout(event.currentTarget.value);
													}
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: "dmcp-field",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldOAuthAuthorizationTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "text",
													value: oauthAuthTimeout,
													onChange: (event) => {
														setOAuthAuthTimeout(event.currentTarget.value);
													}
												})]
											})
										] }) : null
									]
								})
							] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: timeout,
									onChange: (event) => {
										setTimeoutText(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldStartupTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: startupTimeout,
									onChange: (event) => {
										setStartupTimeout(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldCloseTimeout") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: closeTimeout,
									onChange: (event) => {
										setCloseTimeout(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectEnabled") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: reconnectEnabled,
									onChange: (event) => {
										setReconnectEnabled(event.currentTarget.checked);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectMaxAttempts") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: reconnectAttempts,
									onChange: (event) => {
										setReconnectAttempts(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectInitialDelay") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: reconnectInitial,
									onChange: (event) => {
										setReconnectInitial(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldReconnectMaxDelay") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "text",
									value: reconnectMaxDelay,
									onChange: (event) => {
										setReconnectMaxDelay(event.currentTarget.value);
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "dmcp-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("fieldToolLoading") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									"data-mcp-field": "toolLoading",
									value: toolLoading,
									onChange: (event) => {
										const value = event.currentTarget.value;
										setToolLoading(value === "eager" || value === "on-demand" ? value : "");
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: t("toolLoadingDefault")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "eager",
											children: t("toolLoadingEager")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "on-demand",
											children: t("toolLoadingOnDemand")
										})
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
						className: "dmcp-map dmcp-credential-helper",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("credentialHelper") }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-patch-hint",
								children: t("credentialHelperHint")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dmcp-form",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("credentialRef") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "text",
										value: credentialRef,
										onChange: (event) => {
											setCredentialRef(event.currentTarget.value);
										}
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("credentialValue") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "password",
										autoComplete: "off",
										value: credentialValue,
										onChange: (event) => {
											setCredentialValue(event.currentTarget.value);
										}
									})]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dmcp-editor-actions",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									disabled: !writeEnabled || credentialBusy,
									onClick: doStoreCredential,
									children: t("storeCredential")
								})
							}),
							!writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-error-text",
								children: t("writeDisabled")
							}) : null,
							credentialNotice !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: credentialNotice
							}) : null,
							credentialError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-error-text",
								role: "alert",
								children: credentialError
							}) : null
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-editor-actions",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dmcp-action",
							onClick: doPreview,
							disabled: busy,
							children: t("previewManagerChange")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dmcp-action",
							onClick: onClose,
							disabled: busy,
							children: t("cancel")
						})]
					}),
					error !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-error-text",
						role: "alert",
						children: error
					}) : null,
					notice !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-notice",
						children: notice
					}) : null,
					written !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-notice",
						children: t(prevWrittenLabel(written.approvalPath))
					}) : null,
					preview !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-patch",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-patch-hint",
								children: t("managerPreviewTarget").replace("{namespace}", preview.result.namespace).replace("{revision}", String(preview.result.revision))
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								className: "dmcp-fragment",
								children: preview.result.preview
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dmcp-editor-actions",
								children: writeEnabled ? armed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action dmcp-confirm",
									onClick: doWrite,
									disabled: busy,
									children: t("confirmWrite")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									onClick: () => {
										setArmed(true);
									},
									disabled: busy,
									children: t("writeManager")
								}) : null
							}),
							!writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-error-text",
								children: t("writeDisabled")
							}) : null,
							armed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: t("writeRequiresConfirm")
							}) : null
						]
					}) : null
				]
			});
		}
		/** Localized approval-channel label for one manager write result. */
		function prevWrittenLabel(path) {
			return path === "harness-approval" ? "approvalHarness" : "approvalUnattended";
		}
		//#endregion
		//#region src/client/schema-example.ts
		/**
		* Small, deterministic example generator for MCP input JSON Schemas. It is a
		* review aid, not a validator: the official tool pipeline remains the only
		* authority over what a server accepts.
		*
		* @module dsh-mcp-panel/client/schema-example
		*/
		/** Build one JSON value that demonstrates the shape of a schema. */
		function exampleFromSchema(schema) {
			if (typeof schema !== "object" || schema === null || Array.isArray(schema)) return {};
			const node = schema;
			if (Array.isArray(node["examples"]) && node["examples"].length > 0) return node["examples"][0];
			if ("default" in node) return node["default"];
			if (Array.isArray(node["enum"]) && node["enum"].length > 0) return node["enum"][0];
			if (node["const"] !== void 0) return node["const"];
			for (const branch of ["oneOf", "anyOf"]) {
				const choices = node[branch];
				if (Array.isArray(choices) && choices.length > 0) return exampleFromSchema(choices[0]);
			}
			if (Array.isArray(node["allOf"])) {
				const merged = {};
				for (const part of node["allOf"]) {
					const value = exampleFromSchema(part);
					if (typeof value === "object" && value !== null && !Array.isArray(value)) Object.assign(merged, value);
				}
				return merged;
			}
			const type = node["type"];
			const types = Array.isArray(type) ? type : [type];
			if (types.includes("object") || node["properties"] !== void 0) {
				const properties = node["properties"];
				if (typeof properties !== "object" || properties === null || Array.isArray(properties)) return {};
				const output = {};
				for (const [name, property] of Object.entries(properties)) output[name] = exampleFromSchema(property);
				return output;
			}
			if (types.includes("array")) {
				const items = node["items"];
				return items === void 0 ? [] : [exampleFromSchema(items)];
			}
			if (types.includes("boolean")) return false;
			if (types.includes("integer") || types.includes("number")) return 0;
			if (types.includes("null")) return null;
			return "";
		}
		//#endregion
		//#region src/client/TrialConsole.tsx
		/** Tool trial console: server → registered mcp__* tool → JSON args → official pipeline. */
		/** Render the trial console. */
		function TrialConsole({ t, servers, policy, callTool }) {
			const configured = servers.filter((server) => server.source !== "registry");
			const [serverName, setServerName] = (0, react.useState)("");
			const [toolName, setToolName] = (0, react.useState)("");
			const [argsText, setArgsText] = (0, react.useState)("{}");
			const [running, setRunning] = (0, react.useState)(false);
			const [result, setResult] = (0, react.useState)(null);
			const [history, setHistory] = (0, react.useState)([]);
			const [error, setError] = (0, react.useState)(null);
			const server = configured.find((candidate) => candidate.serverName === serverName) ?? configured[0];
			(0, react.useEffect)(() => {
				if (configured.length > 0 && serverName === "") setServerName(configured[0]?.serverName ?? "");
			}, [configured, serverName]);
			const tools = server?.tools ?? [];
			const selectedTool = tools.find((tool) => tool.name === toolName);
			(0, react.useEffect)(() => {
				if (tools.length > 0 && !tools.some((tool) => tool.name === toolName)) setToolName(tools[0]?.name ?? "");
				if (tools.length === 0 && toolName !== "") setToolName("");
			}, [tools, toolName]);
			const run = () => {
				const selectedServer = server;
				if (selectedServer === void 0 || toolName === "") return;
				try {
					JSON.parse(argsText.trim() === "" ? "{}" : argsText);
				} catch {
					setError(t("trialArgsInvalid"));
					return;
				}
				setError(null);
				setResult(null);
				setRunning(true);
				Promise.resolve().then(() => callTool(JSON.stringify({
					serverName: selectedServer.serverName,
					toolName,
					argsJson: argsText.trim() === "" ? "{}" : argsText
				}))).then((outcome) => {
					setResult(outcome);
					setRunning(false);
					setHistory((current) => [{
						callId: outcome.callId,
						serverName: selectedServer.serverName,
						toolName,
						isError: outcome.isError,
						durationMs: outcome.durationMs
					}, ...current].slice(0, 10));
				}, (failure) => {
					setError(failure instanceof Error ? failure.message : String(failure));
					setRunning(false);
				});
			};
			if (!policy.enabled) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-trial",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
					className: "dmcp-heading",
					children: t("trial")
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "dmcp-status",
					children: t("trialDisabled")
				})]
			});
			const pretty = result === null ? null : prettyJson(result.resultJson);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-trial",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
						className: "dmcp-heading",
						children: t("trial")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-status",
						children: t("trialHint")
					}),
					configured.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-status",
						children: t("empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dmcp-trial-row",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialServer") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
										value: server?.serverName ?? "",
										onChange: (event) => {
											setServerName(event.currentTarget.value);
											setToolName("");
										},
										children: configured.map((candidate) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: candidate.serverName,
											children: candidate.serverName
										}, candidate.serverName))
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "dmcp-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialTool") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
										value: toolName,
										onChange: (event) => {
											setToolName(event.currentTarget.value);
										},
										children: [tools.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: server !== void 0 && server.toolCount > 0 ? t("trialNotLoaded").replace("{count}", String(server.toolCount)) : t("trialNoTools")
										}) : null, tools.map((tool) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: tool.name,
											children: tool.name
										}, tool.name))]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									onClick: run,
									disabled: running || toolName === "",
									children: running ? t("trialRunning") : t("trialRun")
								})
							]
						}),
						selectedTool?.inputSchema !== null && selectedTool?.inputSchema !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
							className: "dmcp-tool-schema",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", { children: [
									t("trialSchema"),
									" ",
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dmcp-tool-description",
										children: t("trialSchemaHint")
									})
								] }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
									className: "dmcp-fragment",
									children: JSON.stringify(selectedTool.inputSchema, null, 2)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "dmcp-action",
									onClick: () => {
										setArgsText(JSON.stringify(exampleFromSchema(selectedTool.inputSchema), null, 2));
									},
									children: t("trialExample")
								})
							]
						}) : null,
						selectedTool?.outputSchema !== null && selectedTool?.outputSchema !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
							className: "dmcp-tool-schema",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("trialOutputSchema") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								className: "dmcp-fragment",
								children: JSON.stringify(selectedTool.outputSchema, null, 2)
							})]
						}) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "dmcp-field",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialArgs") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
								rows: 4,
								spellCheck: false,
								value: argsText,
								onChange: (event) => {
									setArgsText(event.currentTarget.value);
								}
							})]
						})
					] }),
					error !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-error-text",
						role: "alert",
						children: error
					}) : null,
					result !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-trial-result",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
							className: "dmcp-trial-meta",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BadgeTone, {
									ok: !result.isError,
									label: result.isError ? "error" : "ok"
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialDuration").replace("{ms}", String(result.durationMs)) }),
								result.truncated ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dmcp-warn-text",
									children: t("trialTruncated")
								}) : null,
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dmcp-trial-call",
									children: result.callId
								})
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
							className: "dmcp-fragment dmcp-trial-json",
							children: pretty
						})]
					}) : null,
					history.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
						className: "dmcp-tool-schema",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("trialHistory").replace("{count}", String(history.length)) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
							className: "dmcp-history",
							children: history.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BadgeTone, {
									ok: !entry.isError,
									label: entry.isError ? "error" : "ok"
								}),
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: entry.serverName }),
								" / ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: entry.toolName }),
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialDuration").replace("{ms}", String(entry.durationMs)) }),
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dmcp-trial-call",
									children: entry.callId
								})
							] }, entry.callId))
						})]
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-status",
						children: t("trialApprovalNote")
					})
				]
			});
		}
		/** One tone-colored badge chip (label is visible text). */
		function BadgeTone({ ok, label }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "dmcp-badge",
				"data-tone": ok ? "ok" : "error",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "dmcp-dot",
					"aria-hidden": "true"
				}), label]
			});
		}
		/** Pretty-print one result JSON; unparseable (truncated) text renders raw. */
		function prettyJson(json) {
			try {
				return JSON.stringify(JSON.parse(json), null, 2);
			} catch {
				return json;
			}
		}
		//#endregion
		//#region src/client/McpPanelTab.tsx
		/** The MCP management console tab: server cards, CRUD editor, trial console, capabilities, probes. */
		/** Pretty-print one result JSON; unparseable (truncated) text renders raw. */
		function prettyResultJson(json) {
			try {
				return JSON.stringify(JSON.parse(json), null, 2);
			} catch {
				return json;
			}
		}
		/** Render one resources-browse outcome (loading / error / done). */
		function resourceBrowseBlock(state, t) {
			if (state === void 0) return null;
			if (state.kind === "loading") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "dmcp-status",
				children: t("trialRunning")
			});
			if (state.kind === "error") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "dmcp-error-text",
				role: "alert",
				children: state.message
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-trial-result",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
					className: "dmcp-trial-meta",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("trialDuration").replace("{ms}", String(state.result.durationMs)) }), state.result.truncated ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "dmcp-warn-text",
						children: t("trialTruncated")
					}) : null]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
					className: "dmcp-fragment dmcp-trial-json",
					children: prettyResultJson(state.result.resultJson)
				})]
			});
		}
		/** Localized label for one server badge code. */
		function badgeLabel(row, t) {
			switch (row.badge) {
				case "disabled": return t("statusDisabled");
				case "failed": return row.view.phase === "failed" && row.view.failure !== "load" && row.view.failure !== "cleanup" ? t("statusConnectionFailed") : t("statusFailed");
				case "connecting": return t("statusConnecting");
				case "connected": return t("statusConnected");
				case "waiting": return t("statusWaiting");
				case "waiting-credentials": return t("statusWaitingCredentials");
				case "waiting-authorization": return t("statusWaitingAuthorization");
				case "exhausted": return t("statusExhausted");
				case "disposed": return t("statusDisposed");
				default: return t("statusUnknown");
			}
		}
		/** Localized label for one server data source. */
		function sourceLabel(source, t) {
			switch (source) {
				case "manager": return t("sourceManager");
				case "loader": return t("sourceLoader");
				default: return t("sourceRegistry");
			}
		}
		/** Localized label for one probe badge code. */
		function probeLabel(badge, t) {
			switch (badge) {
				case "running": return t("probeRunning");
				case "completed": return t("probeCompleted");
				case "failed": return t("probeFailed");
				case "killed": return t("probeKilled");
				case "stopping": return t("probeStopping");
				default: return t("probeUnknown");
			}
		}
		/** Local wall-clock range for one probe row; component-layer formatting only. */
		function formatProbeTime(view) {
			const format = (ms) => new Date(ms).toLocaleTimeString(void 0, { hour12: false });
			const start = format(view.startedAt);
			return view.finishedAt === null ? start : `${start}–${format(view.finishedAt)}`;
		}
		/** Localized text for one diagnostic code (fallback: the wire's English text). */
		function diagnosticText(code, text, t) {
			const key = `diag_${code.replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase())}`;
			const candidate = t(key);
			return candidate === key ? text : candidate;
		}
		/** Localized code-bearing label with an English fallback (unknown code never throws). */
		function dynamicLabel(t, key, fallback) {
			const candidate = t(key);
			return candidate === key ? fallback : candidate;
		}
		/** Render the MCP management console tab. */
		function McpPanelTab({ status, probe, restart, watchManager, previewPatch, writePatch, previewManager, writeManager, startAuthorization, cancelAuthorization, signOut, storeCredential, openPatchFile, callTool, t }) {
			const listId = (0, react.useId)();
			const [request, setRequest] = (0, react.useState)(0);
			const [expanded, setExpanded] = (0, react.useState)({});
			const [probeError, setProbeError] = (0, react.useState)(null);
			const [restarting, setRestarting] = (0, react.useState)(null);
			const [restartError, setRestartError] = (0, react.useState)(null);
			const [state, setState] = (0, react.useState)({ status: "loading" });
			const [toolQueries, setToolQueries] = (0, react.useState)({});
			const [serverQuery, setServerQuery] = (0, react.useState)("");
			const [editor, setEditor] = (0, react.useState)(null);
			const [managerEditor, setManagerEditor] = (0, react.useState)(null);
			const [removeArm, setRemoveArm] = (0, react.useState)(null);
			const [removeError, setRemoveError] = (0, react.useState)(null);
			const [managerRemoveArm, setManagerRemoveArm] = (0, react.useState)(null);
			const [managerBusy, setManagerBusy] = (0, react.useState)(null);
			const [authBusy, setAuthBusy] = (0, react.useState)(null);
			const [authError, setAuthError] = (0, react.useState)(null);
			const [signOutArm, setSignOutArm] = (0, react.useState)(null);
			const [restartAllArm, setRestartAllArm] = (0, react.useState)(false);
			const [restartAllError, setRestartAllError] = (0, react.useState)(null);
			const [diagnosticsNotice, setDiagnosticsNotice] = (0, react.useState)(null);
			const [managerActionError, setManagerActionError] = (0, react.useState)(null);
			const [resourceUri, setResourceUri] = (0, react.useState)({});
			const [resourceState, setResourceState] = (0, react.useState)({});
			const [openState, setOpenState] = (0, react.useState)(null);
			/** Browse one server's resources through the OFFICIAL shared tools. */
			const runResource = (serverName, toolName, argsJson) => {
				setResourceState((current) => ({
					...current,
					[serverName]: { kind: "loading" }
				}));
				Promise.resolve().then(() => callTool(JSON.stringify({
					serverName,
					toolName,
					argsJson
				}))).then((outcome) => {
					setResourceState((current) => ({
						...current,
						[serverName]: {
							kind: "done",
							result: outcome
						}
					}));
				}, (failure) => {
					setResourceState((current) => ({
						...current,
						[serverName]: {
							kind: "error",
							message: failure instanceof Error ? failure.message : String(failure)
						}
					}));
				});
			};
			const reload = () => {
				setRequest((value) => value + 1);
			};
			/** Preview and then apply one manager row operation through Settings. */
			const runManagerOperation = (serverName, opJson, onSuccess) => {
				setManagerActionError(null);
				setManagerBusy(serverName);
				Promise.resolve().then(() => previewManager(opJson)).then((preview) => writeManager(opJson, preview.token, preview.revision)).then(() => {
					setManagerBusy(null);
					onSuccess?.();
					reload();
				}, (error) => {
					setManagerBusy(null);
					setManagerActionError({
						serverName,
						message: error instanceof Error ? error.message : String(error)
					});
				});
			};
			/** Open an OAuth page in a new tab; the Host generated and owns the URL. */
			const openAuthorizationPage = (url) => {
				if (url !== null && url !== "") window.open(url, "_blank", "noopener,noreferrer");
			};
			/** Start explicit OAuth authorization and open the Host-provided browser page once. */
			const runAuthorizationStart = (serverName) => {
				setAuthError(null);
				setAuthBusy(serverName);
				Promise.resolve().then(() => startAuthorization(serverName)).then((result) => {
					setAuthBusy(null);
					openAuthorizationPage(result?.authorizationUrl ?? null);
					reload();
				}, (error) => {
					setAuthBusy(null);
					setAuthError({
						serverName,
						message: error instanceof Error ? error.message : String(error)
					});
				});
			};
			/** Cancel one selected authorization attempt. */
			const runAuthorizationCancel = (serverName, attemptId) => {
				setAuthError(null);
				setAuthBusy(serverName);
				Promise.resolve().then(() => cancelAuthorization(serverName, attemptId)).then(() => {
					setAuthBusy(null);
					reload();
				}, (error) => {
					setAuthBusy(null);
					setAuthError({
						serverName,
						message: error instanceof Error ? error.message : String(error)
					});
				});
			};
			/** Sign out of one manager OAuth server after the inline confirmation. */
			const runAuthorizationSignOut = (serverName) => {
				setAuthError(null);
				setAuthBusy(serverName);
				Promise.resolve().then(() => signOut(serverName)).then(() => {
					setAuthBusy(null);
					setSignOutArm(null);
					reload();
				}, (error) => {
					setAuthBusy(null);
					setAuthError({
						serverName,
						message: error instanceof Error ? error.message : String(error)
					});
				});
			};
			/** Probe every visible configured server (manager and standalone). */
			const runProbeAll = () => {
				const targets = visibleServers.map((row) => row.view).filter((view) => view.source !== "registry" && view.transport !== "unknown");
				if (targets.length === 0) return;
				setProbeError(null);
				Promise.allSettled(targets.map((view) => probe(view.serverName))).then((settled) => {
					const failure = settled.find((result) => result.status === "rejected");
					if (failure?.status === "rejected") {
						const reason = failure.reason;
						setProbeError(reason instanceof Error ? reason.message : String(reason));
					}
					reload();
				});
			};
			/** Restart every visible manager config.servers entry after confirmation. */
			const runRestartAll = () => {
				const targets = visibleServers.map((row) => row.view).filter((view) => view.source === "manager" && view.managerEntrySource === "config");
				if (targets.length === 0) {
					setRestartAllArm(false);
					return;
				}
				setRestartAllError(null);
				Promise.allSettled(targets.map((view) => restart(view.serverName))).then((settled) => {
					const failure = settled.find((result) => result.status === "rejected");
					if (failure?.status === "rejected") {
						const reason = failure.reason;
						setRestartAllError(reason instanceof Error ? reason.message : String(reason));
						reload();
						return;
					}
					setRestartAllArm(false);
					reload();
				});
			};
			/** Copy a secret-free diagnostic summary; config values never enter the snapshot. */
			const copyDiagnostics = () => {
				setDiagnosticsNotice(null);
				const summary = {
					schema: "dsh-mcp-panel/diagnostics@v1",
					generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
					observed: model?.observed ?? false,
					sources: model?.sources,
					servers: model?.servers.map((row) => ({
						serverName: row.view.serverName,
						source: row.view.source,
						managerEntrySource: row.view.managerEntrySource,
						transport: row.view.transport,
						enabled: row.view.enabled,
						configured: row.view.configured,
						phase: row.view.phase,
						failure: row.view.failure,
						waitingReason: row.view.waitingReason,
						authorizationPhase: row.view.authorization?.phase ?? null,
						authorizationError: row.view.authorization?.lastError ?? null,
						reconnectCount: row.view.reconnectCount,
						lastError: row.view.lastError,
						diagnostics: row.view.diagnostics
					})) ?? []
				};
				const text = JSON.stringify(summary, null, 2);
				const clipboard = navigator.clipboard;
				if (clipboard === void 0) {
					setDiagnosticsNotice(t("copyFailed").replace("{message}", "clipboard unavailable"));
					return;
				}
				clipboard.writeText(text).then(() => {
					setDiagnosticsNotice(t("diagnosticsCopied"));
				}, (failure) => {
					setDiagnosticsNotice(t("copyFailed").replace("{message}", failure instanceof Error ? failure.message : String(failure)));
				});
			};
			(0, react.useEffect)(() => {
				let current = true;
				Promise.resolve().then(() => status()).then((snapshot) => {
					if (current) setState({
						status: "ready",
						snapshot
					});
				}, (error) => {
					if (current) setState({
						status: "error",
						message: error instanceof Error ? error.message : String(error)
					});
				});
				return () => {
					current = false;
				};
			}, [status, request]);
			(0, react.useEffect)(() => {
				if (watchManager === void 0) return void 0;
				return watchManager(() => {
					if (!document.hidden) reload();
				});
			}, [watchManager]);
			const intervalMs = state.status === "ready" ? state.snapshot.refreshIntervalMs : 0;
			(0, react.useEffect)(() => {
				if (intervalMs <= 0) return void 0;
				const tick = () => {
					if (!document.hidden) reload();
				};
				const timer = setInterval(tick, intervalMs);
				const onVisible = () => {
					if (!document.hidden) reload();
				};
				document.addEventListener("visibilitychange", onVisible);
				return () => {
					clearInterval(timer);
					document.removeEventListener("visibilitychange", onVisible);
				};
			}, [intervalMs]);
			const model = state.status === "ready" ? presentMcpPanel(state.snapshot) : void 0;
			const emptyState = state.status === "ready" ? emptyStateOf(state.snapshot) : "none";
			const visibleServers = model !== void 0 ? filterServers(model.servers, serverQuery) : [];
			const summary = model !== void 0 ? summarizePanel(visibleServers) : null;
			const summaryText = summary === null ? "" : t("summary").replace("{total}", String(summary.total)).replace("{connected}", String(summary.connected)).replace("{errored}", String(summary.errored));
			const probeRunning = model !== void 0 && model.probes.some((probeRow) => probeRow.view.status === "running");
			(0, react.useEffect)(() => {
				if (!probeRunning) return void 0;
				const timer = setInterval(() => {
					if (!document.hidden) reload();
				}, 1500);
				return () => {
					clearInterval(timer);
				};
			}, [probeRunning]);
			const retry = () => {
				setState({ status: "loading" });
				reload();
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dmcp-section",
				"data-dsh-mcp-panel": "",
				"aria-busy": state.status === "loading",
				children: [
					state.status === "loading" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "dmcp-status",
						children: t("loading")
					}) : null,
					state.status === "error" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-failure",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								role: "alert",
								children: t("error")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-failure-detail",
								children: state.message
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: retry,
								children: t("retry")
							})
						]
					}) : null,
					model !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dmcp-panel",
						children: [
							model.empty ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-status",
								children: emptyState === "manager-unreadable" ? t("emptyManagerUnreadable") : t("empty")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
									className: "dmcp-heading",
									children: t("servers")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "dmcp-summary",
									children: summaryText
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "dmcp-toolbar",
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											type: "search",
											className: "dmcp-tool-filter dmcp-server-filter",
											value: serverQuery,
											placeholder: t("filterServers"),
											"aria-label": t("filterServers"),
											onChange: (event) => {
												setServerQuery(event.currentTarget.value);
											}
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dmcp-action",
											onClick: () => {
												setExpanded(Object.fromEntries(visibleServers.map((row) => [row.view.serverName, true])));
											},
											children: t("expandAll")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dmcp-action",
											onClick: () => {
												setExpanded({});
											},
											children: t("collapseAll")
										})
									]
								}),
								visibleServers.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "dmcp-status",
									children: t("noMatch")
								}) : null,
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
									className: "dmcp-cards",
									children: visibleServers.map((row) => {
										const open = expanded[row.view.serverName] === true;
										const detailId = `${listId}-${encodeURIComponent(row.view.serverName)}`;
										const toolQuery = toolQueries[row.view.serverName] ?? "";
										const rowProbeRunning = model.probes.some((probeRow) => probeRow.view.status === "running" && probeRow.view.serverName === row.view.serverName);
										const contextChars = row.view.tools.reduce((total, tool) => total + tool.schemaChars, 0);
										const advertisedTools = row.view.advertisedTools ?? [];
										return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
											className: "dmcp-card",
											"data-mcp-server": row.view.serverName,
											"data-open": open ? "true" : void 0,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												className: "dmcp-card-content",
												"aria-expanded": open,
												"aria-controls": detailId,
												onClick: () => {
													setExpanded((current) => {
														const next = { ...current };
														if (next[row.view.serverName] === true) delete next[row.view.serverName];
														else next[row.view.serverName] = true;
														return next;
													});
												},
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
													className: "dmcp-card-title",
													children: row.view.serverName
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
													className: "dmcp-card-trailing",
													children: [
														row.view.probeState !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Badge, {
															tone: row.view.probeState === "reachable" ? "ok" : "error",
															label: row.view.probeState === "reachable" ? t("probeReachable") : t("probeUnreachable")
														}) : null,
														/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Badge, {
															tone: row.tone,
															label: badgeLabel(row, t)
														}),
														/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
															className: "dmcp-tool-count",
															children: [
																row.view.toolCount,
																" ",
																t("tools")
															]
														})
													]
												})]
											}), open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "dmcp-card-details",
												id: detailId,
												children: [
													/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
														className: "dmcp-details",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("source") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: sourceLabel(row.view.source, t) })] }),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("status") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: badgeLabel(row, t) })] }),
															row.hasAttemptBudget ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("attempt") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [
																row.view.attempt < 0 ? t("none") : row.view.attempt,
																"/",
																row.view.maxAttempts < 0 ? t("none") : row.view.maxAttempts
															] })] }) : null,
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("reconnects") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: row.reconnects ?? t("none") })] }),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("lastError") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
																className: row.hasError ? "dmcp-error-text" : void 0,
																children: row.view.lastError ?? t("none")
															})] }),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("fiber") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: row.view.fiberPhase ?? t("none") })] }),
															!row.view.configured ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("configured") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
																className: "dmcp-warn-text",
																children: t("removedRecord")
															})] }) : null,
															row.view.failure !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("failure") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
																className: "dmcp-error-text",
																children: dynamicLabel(t, `failure_${row.view.failure}`, row.view.failure)
															})] }) : null,
															row.view.waitingReason !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("waitingReason") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: dynamicLabel(t, `waitingReason_${row.view.waitingReason}`, row.view.waitingReason) })] }) : null,
															row.view.authorization !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("authorization") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [dynamicLabel(t, `authPhase_${row.view.authorization.phase}`, row.view.authorization.phase), row.view.authorization.lastError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																className: "dmcp-error-text",
																children: [" — ", row.view.authorization.lastError]
															}) : null] })] }) : null,
															row.view.configuredNote !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("configured") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: row.view.configuredNote })] }) : null,
															row.view.tools.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("contextCost") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: t("contextCostValue").replace("{chars}", String(contextChars)).replace("{tokens}", String(Math.ceil(contextChars / 4))) })] }) : null,
															row.ageSeconds !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("lastEvent") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [row.ageSeconds, "s"] })] }) : null,
															row.view.history.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("history") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("historyCount").replace("{count}", String(row.view.history.length)) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
																className: "dmcp-history",
																children: row.view.history.map((entry, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("time", {
																		dateTime: new Date(entry.at).toISOString(),
																		children: new Date(entry.at).toLocaleTimeString(void 0, { hour12: false })
																	}),
																	" ",
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: entry.phase }),
																	entry.detail !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [" — ", entry.detail] }) : null
																] }, `${entry.at}-${index}`))
															})] }) })] }) : null,
															row.view.delayMs !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("retryIn") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [
																row.view.delayMs,
																" ",
																t("ms")
															] })] }) : null,
															row.view.exitCode !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("exitCode") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: row.view.exitCode })] }) : null,
															row.view.stderrTail !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("stderrTail") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: row.view.stderrTail })] }) : null
														]
													}),
													row.view.diagnostics.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-health",
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
															className: "dmcp-health-title",
															children: t("healthSuggestions")
														}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
															className: "dmcp-health-list",
															children: row.view.diagnostics.map((diagnostic) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
																diagnosticText(diagnostic.code, diagnostic.text, t),
																" ",
																/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("code", {
																	className: "dmcp-diag-code",
																	children: [
																		"(",
																		diagnostic.code,
																		")"
																	]
																})
															] }, diagnostic.code))
														})]
													}) : null,
													row.view.exitCode === null && row.view.stderrTail === null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-status",
														children: t("healthPending")
													}) : null,
													/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("code", {
														className: "dmcp-target",
														title: row.view.target,
														children: [
															row.view.transport,
															" ",
															row.view.target
														]
													}),
													row.view.source === "manager" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-status",
														children: t("managerManaged")
													}) : null,
													row.view.source === "manager" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
														className: "dmcp-editor-actions",
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
															type: "button",
															className: "dmcp-action",
															disabled: restarting === row.view.serverName,
															onClick: () => {
																setRestartError(null);
																setRestarting(row.view.serverName);
																Promise.resolve().then(() => restart(row.view.serverName)).then(() => {
																	setRestarting(null);
																	reload();
																}, (error) => {
																	setRestarting(null);
																	setRestartError({
																		serverName: row.view.serverName,
																		message: error instanceof Error ? error.message : String(error)
																	});
																});
															},
															children: restarting === row.view.serverName ? t("restartRunning") : t("restart")
														})
													}) : null,
													restartError?.serverName === row.view.serverName ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-error-text",
														role: "alert",
														children: t("restartFailed").replace("{message}", restartError.message)
													}) : null,
													row.view.source === "manager" && row.view.managerEntrySource === "config" && row.view.config !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-editor-actions",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																onClick: () => {
																	setEditor(null);
																	setManagerEditor({
																		mode: "edit",
																		view: row.view.config
																	});
																},
																children: t("editServer")
															}),
															model.writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																disabled: managerBusy === row.view.serverName,
																onClick: () => {
																	const kind = row.view.enabled ? "disable" : "enable";
																	setManagerRemoveArm(null);
																	runManagerOperation(row.view.serverName, JSON.stringify({
																		kind,
																		serverName: row.view.serverName
																	}));
																},
																children: row.view.enabled ? t("disableServer") : t("enableServer")
															}) : null,
															model.writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action dmcp-danger",
																disabled: managerBusy === row.view.serverName,
																onClick: () => {
																	setManagerRemoveArm(row.view.serverName);
																	setManagerActionError(null);
																},
																children: t("removeServer")
															}) : null
														]
													}) : null,
													managerRemoveArm === row.view.serverName && row.view.source === "manager" && row.view.managerEntrySource === "config" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-remove",
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
															className: "dmcp-status",
															children: t("managerRemoveConfirm")
														}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
															className: "dmcp-editor-actions",
															children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action dmcp-danger",
																disabled: managerBusy === row.view.serverName,
																onClick: () => {
																	runManagerOperation(row.view.serverName, JSON.stringify({
																		kind: "remove",
																		serverName: row.view.serverName
																	}), () => {
																		setManagerRemoveArm(null);
																	});
																},
																children: t("confirmWrite")
															}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																onClick: () => {
																	setManagerRemoveArm(null);
																},
																children: t("cancel")
															})]
														})]
													}) : null,
													managerActionError?.serverName === row.view.serverName ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-error-text",
														role: "alert",
														children: managerActionError.message
													}) : null,
													row.view.source === "manager" && row.view.config?.oauth !== null && row.view.config?.oauth !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-oauth",
														children: [row.view.authorization !== null && (row.view.authorization.phase === "starting" || row.view.authorization.phase === "waiting-browser" || row.view.authorization.phase === "exchanging" || row.view.authorization.phase === "committing") ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
															className: "dmcp-editor-actions",
															children: [row.view.authorization.phase === "waiting-browser" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																onClick: () => {
																	openAuthorizationPage(row.view.authorization?.authorizationUrl ?? null);
																},
																children: t("oauthOpen")
															}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																disabled: authBusy === row.view.serverName,
																onClick: () => {
																	const attempt = row.view.authorization;
																	if (attempt !== null) runAuthorizationCancel(row.view.serverName, attempt.id);
																},
																children: t("oauthCancel")
															})]
														}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
															className: "dmcp-editor-actions",
															children: [model.writeEnabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action",
																disabled: authBusy === row.view.serverName,
																onClick: () => {
																	runAuthorizationStart(row.view.serverName);
																},
																children: row.view.phase === "connected" || row.view.authorization?.phase === "authorized" ? t("oauthReauthorize") : t("oauthAuthorize")
															}) : null, model.writeEnabled && (row.view.phase === "connected" || row.view.authorization?.phase === "authorized") ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																type: "button",
																className: "dmcp-action dmcp-danger",
																disabled: authBusy === row.view.serverName,
																onClick: () => {
																	setSignOutArm(row.view.serverName);
																},
																children: t("oauthSignOut")
															}) : null]
														}), signOutArm === row.view.serverName ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
															className: "dmcp-remove",
															children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
																className: "dmcp-status",
																children: t("oauthSignOutConfirm")
															}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
																className: "dmcp-editor-actions",
																children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																	type: "button",
																	className: "dmcp-action dmcp-danger",
																	disabled: authBusy === row.view.serverName,
																	onClick: () => {
																		runAuthorizationSignOut(row.view.serverName);
																	},
																	children: t("confirmWrite")
																}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																	type: "button",
																	className: "dmcp-action",
																	onClick: () => {
																		setSignOutArm(null);
																	},
																	children: t("cancel")
																})]
															})]
														}) : null]
													}) : null,
													authError?.serverName === row.view.serverName ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-error-text",
														role: "alert",
														children: authError.message
													}) : null,
													row.view.source === "loader" && row.view.config !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-editor-actions",
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
															type: "button",
															className: "dmcp-action",
															onClick: () => {
																setEditor({
																	entryId: row.view.entryId,
																	view: row.view.config
																});
															},
															children: t("editServer")
														}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
															type: "button",
															className: "dmcp-action dmcp-danger",
															onClick: () => {
																setRemoveArm(row.view.serverName);
																setRemoveError(null);
															},
															children: t("removeServer")
														})]
													}) : null,
													removeArm === row.view.serverName && row.view.source === "loader" && row.view.entryId !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-remove",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
																className: "dmcp-status",
																children: t("removeConfirm")
															}),
															removeError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
																className: "dmcp-error-text",
																role: "alert",
																children: removeError
															}) : null,
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
																className: "dmcp-editor-actions",
																children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																	type: "button",
																	className: "dmcp-action dmcp-danger",
																	onClick: () => {
																		setRemoveError(null);
																		const opJson = JSON.stringify({
																			kind: "disable",
																			entryId: row.view.entryId,
																			serverName: row.view.serverName
																		});
																		Promise.resolve().then(() => previewPatch(opJson)).then((preview) => writePatch(opJson, preview.token)).then(() => {
																			setRemoveArm(null);
																			reload();
																		}, (error) => {
																			setRemoveError(error instanceof Error ? error.message : String(error));
																		});
																	},
																	children: t("confirmWrite")
																}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																	type: "button",
																	className: "dmcp-action",
																	onClick: () => {
																		setRemoveArm(null);
																	},
																	children: t("cancel")
																})]
															})
														]
													}) : null,
													row.view.transport !== "unknown" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
														type: "button",
														className: "dmcp-probe-now",
														disabled: rowProbeRunning,
														onClick: () => {
															setProbeError(null);
															Promise.resolve().then(() => probe(row.view.serverName)).then(() => {
																reload();
															}, (error) => {
																setProbeError(error instanceof Error ? error.message : String(error));
															});
														},
														children: rowProbeRunning ? t("probeRunning") : t("probeNow")
													}) : null,
													row.view.tools.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: "dmcp-status",
														children: row.view.toolCount > 0 ? t("noLoadedTools").replace("{count}", String(row.view.toolCount)) : t("noTools")
													}), advertisedTools.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
														className: "dmcp-tool-schema",
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("advertisedTools").replace("{count}", String(advertisedTools.length)) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
															className: "dmcp-tools",
															children: advertisedTools.map((name) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: name }) }, name))
														})]
													}) : null] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
														type: "search",
														className: "dmcp-tool-filter",
														value: toolQuery,
														placeholder: t("filterTools"),
														"aria-label": t("filterTools"),
														onChange: (event) => {
															const value = event.currentTarget.value;
															setToolQueries((current) => ({
																...current,
																[row.view.serverName]: value
															}));
														}
													}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
														className: "dmcp-tools",
														children: row.view.tools.filter((tool) => toolQuery.trim() === "" || tool.name.toLocaleLowerCase().includes(toolQuery.trim().toLocaleLowerCase()) || tool.description.toLocaleLowerCase().includes(toolQuery.trim().toLocaleLowerCase())).map((tool) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: tool.name }), tool.description !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: "dmcp-tool-description",
															children: tool.description
														}) : null] }, tool.name))
													})] }),
													model.capabilities.resources.available && row.view.source !== "registry" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "dmcp-resources",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
																className: "dmcp-health-title",
																children: [
																	t("resources"),
																	" ",
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																		className: "dmcp-tool-description",
																		children: t("resourceHint")
																	})
																]
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
																className: "dmcp-editor-actions",
																children: [
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																		type: "button",
																		className: "dmcp-action",
																		onClick: () => {
																			runResource(row.view.serverName, "list_mcp_resources", "{}");
																		},
																		children: t("resourceList")
																	}),
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																		type: "button",
																		className: "dmcp-action",
																		onClick: () => {
																			runResource(row.view.serverName, "list_mcp_resource_templates", "{}");
																		},
																		children: t("resourceTemplates")
																	}),
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
																		type: "text",
																		className: "dmcp-resource-uri",
																		value: resourceUri[row.view.serverName] ?? "",
																		placeholder: t("resourceUri"),
																		"aria-label": t("resourceUri"),
																		onChange: (event) => {
																			const value = event.currentTarget.value;
																			setResourceUri((current) => ({
																				...current,
																				[row.view.serverName]: value
																			}));
																		}
																	}),
																	/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																		type: "button",
																		className: "dmcp-action",
																		disabled: (resourceUri[row.view.serverName] ?? "").trim() === "",
																		onClick: () => {
																			runResource(row.view.serverName, "read_mcp_resource", JSON.stringify({ uri: (resourceUri[row.view.serverName] ?? "").trim() }));
																		},
																		children: t("resourceRead")
																	})
																]
															}),
															resourceBrowseBlock(resourceState[row.view.serverName], t)
														]
													}) : null
												]
											}) : null]
										}, row.view.serverName);
									})
								})
							] }),
							!model.observed && !model.empty ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-derived-note",
								children: t("derivedNote")
							}) : null,
							probeError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								className: "dmcp-error-text",
								role: "alert",
								children: [
									t("probeFailedAction"),
									": ",
									probeError
								]
							}) : null,
							model.patchFile !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								className: "dmcp-patch-hint",
								children: [
									t("patchHint"),
									" ",
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: model.patchFile })
								]
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dmcp-toolbar",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										disabled: openState?.kind === "busy",
										onClick: () => {
											setOpenState({ kind: "busy" });
											Promise.resolve().then(() => openPatchFile()).then((result) => {
												setOpenState({
													kind: "done",
													file: result.file
												});
											}, (failure) => {
												setOpenState({
													kind: "error",
													message: failure instanceof Error ? failure.message : String(failure)
												});
											});
										},
										children: t("openPatchFile")
									}),
									model.sources.manager === "service" && model.sources.managerReadable ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										onClick: () => {
											setEditor(null);
											setManagerEditor({
												mode: "add",
												view: null
											});
										},
										children: t("addManagerServer")
									}) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										onClick: () => {
											setManagerEditor(null);
											setEditor({
												entryId: "",
												view: null
											});
										},
										children: model.sources.manager === "service" ? t("addStandaloneServer") : t("addServer")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										onClick: runProbeAll,
										disabled: probeRunning,
										children: t("probeAll")
									}),
									model.sources.manager === "service" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										onClick: () => {
											setRestartAllError(null);
											setRestartAllArm(true);
										},
										children: t("restartAll")
									}) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dmcp-action",
										onClick: copyDiagnostics,
										children: t("copyDiagnostics")
									})
								]
							}),
							restartAllArm ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dmcp-remove",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: "dmcp-status",
										children: t("restartAllConfirm")
									}),
									restartAllError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: "dmcp-error-text",
										role: "alert",
										children: restartAllError
									}) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "dmcp-editor-actions",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dmcp-action dmcp-confirm",
											onClick: runRestartAll,
											children: t("confirmWrite")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "dmcp-action",
											onClick: () => {
												setRestartAllArm(false);
											},
											children: t("cancel")
										})]
									})
								]
							}) : null,
							diagnosticsNotice !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: diagnosticsNotice
							}) : null,
							openState?.kind === "done" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-notice",
								children: t("openPatchDone").replace("{file}", openState.file)
							}) : null,
							openState?.kind === "error" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-error-text",
								role: "alert",
								children: openState.message.includes("no MCP config file to open") ? t("openPatchFileUnknown") : t("openPatchFileFailed").replace("{message}", openState.message)
							}) : null,
							editor !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ServerEditor, {
								t,
								view: editor.view,
								entryId: editor.entryId,
								writeEnabled: model.writeEnabled,
								actions: {
									previewPatch,
									writePatch
								},
								onClose: () => {
									setEditor(null);
									reload();
								},
								onWritten: () => {
									reload();
								}
							}) : null,
							managerEditor !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ManagerServerEditor, {
								t,
								mode: managerEditor.mode,
								view: managerEditor.view,
								writeEnabled: model.writeEnabled,
								actions: {
									previewManager,
									writeManager,
									storeCredential
								},
								onClose: () => {
									setManagerEditor(null);
									reload();
								},
								onWritten: () => {
									reload();
								}
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TrialConsole, {
								t,
								servers: model.servers.map((row) => row.view),
								policy: state.status === "ready" ? state.snapshot.trial : {
									enabled: false,
									timeoutMs: 0,
									maxResultChars: 0
								},
								callTool
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dmcp-capabilities",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
									className: "dmcp-heading",
									children: t("capabilities")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ul", {
									className: "dmcp-capabilities-list",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Badge, {
										tone: model.capabilities.resources.available ? "ok" : "muted",
										label: t("capResources")
									}), !model.capabilities.resources.available ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dmcp-tool-description",
										children: t("capPending")
									}) : null] }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Badge, {
										tone: model.capabilities.prompts.available ? "ok" : "muted",
										label: t("capPrompts")
									}), !model.capabilities.prompts.available ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "dmcp-tool-description",
										children: t("capPending")
									}) : null] })]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								className: "dmcp-heading",
								children: t("probes")
							}),
							model.probes.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "dmcp-status",
								children: t("probeEmpty")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
								className: "dmcp-probes",
								children: model.probes.map((probeRow) => {
									const badge = probeBadge(probeRow.view.status);
									return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
										className: "dmcp-probe",
										"data-mcp-probe": probeRow.view.id,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Badge, {
												tone: badge.tone,
												label: probeLabel(badge.badge, t)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: probeRow.view.serverName }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dmcp-probe-time",
												children: formatProbeTime(probeRow.view)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "dmcp-probe-detail",
												children: probeRow.view.detail ?? t("none")
											})
										]
									}, probeRow.view.id);
								})
							})
						]
					}) : null
				]
			});
		}
		/** One tone-colored badge chip. The label is visible text, so no `role="img"`
		* or `aria-label`: screen readers announce it exactly once. */
		function Badge({ tone, label }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "dmcp-badge",
				"data-tone": tone,
				title: label,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "dmcp-dot",
					"aria-hidden": "true"
				}), label]
			});
		}
		//#endregion
		//#region src/client/locales.ts
		/** Copy dictionaries for the MCP management console tab. */
		/** Simplified Chinese dictionary and key source of truth. */
		const zh = {
			tab: "MCP",
			loading: "正在读取 MCP 状态…",
			error: "暂时无法读取 MCP 状态。",
			retry: "重试",
			empty: "此 profile 未配置 MCP 服务器（既没有 @deepseek-ai/dsh-mcp-manager 服务器，也没有 @deepseek-ai/dsh-mcp-client 行）。",
			emptyManagerUnreadable: "此 profile 组合了 MCP manager，但本面板读不到它的服务器 API（manager 版本不兼容）——请在宿主的 MCP 设置中查看，或升级本插件。",
			source: "数据源",
			sourceManager: "MCP manager",
			sourceLoader: "@deepseek-ai/dsh-mcp-client 行",
			sourceRegistry: "工具命名空间（无配置行）",
			managerManaged: "由 @deepseek-ai/dsh-mcp-manager 管理：配置变更通过官方 manager Settings 路径写入。",
			addManagerServer: "添加 manager 服务器",
			addStandaloneServer: "添加独立 client 行",
			disableServer: "停用",
			enableServer: "启用",
			managerRemoveConfirm: "从 manager 的 config.servers 中删除该服务器？这会移除其配置，但 OAuth 凭据记录不会自动删除。",
			restart: "重启",
			restartRunning: "重启中…",
			restartFailed: "重启失败：{message}",
			servers: "服务器",
			summary: "服务器 {total} 台：已连接 {connected}，错误 {errored}",
			filterServers: "过滤服务器",
			noMatch: "没有匹配的服务器。",
			expandAll: "全部展开",
			collapseAll: "全部折叠",
			tools: "工具",
			noTools: "未注册工具",
			noLoadedTools: "manager 报告有 {count} 个工具，但当前未加载（on-demand）。",
			advertisedTools: "manager 探测到的工具名（{count}）",
			contextCost: "已加载工具定义",
			contextCostValue: "约 {chars} 字符（粗估 {tokens} tokens）",
			status: "状态",
			statusUnknown: "未知",
			statusDisabled: "已停用",
			statusFailed: "挂载失败",
			statusConnecting: "连接中",
			statusConnected: "已连接",
			statusWaiting: "重连等待",
			statusWaitingCredentials: "等待凭据",
			statusWaitingAuthorization: "等待授权",
			statusConnectionFailed: "连接失败",
			statusExhausted: "重连放弃",
			statusDisposed: "已卸载",
			reconnects: "重连",
			lastError: "最近错误",
			none: "—",
			fiber: "Cordis fiber",
			configured: "已配置",
			removedRecord: "已移除（清理未完成）",
			failure: "失败原因",
			waitingReason: "等待原因",
			authorization: "OAuth 授权",
			retryIn: "重试等待",
			attempt: "尝试",
			lastEvent: "最后事件",
			history: "状态历史",
			historyCount: "{count} 次观测",
			filterTools: "过滤工具",
			ms: "ms",
			derivedNote: "连接状态/重连计数来自上游 mcp/status 事件；未观察到上游数据时连接字段显示为\"未知\"，其余为配置与工具注册表事实。",
			probes: "连通性探测",
			probeEmpty: "暂无探测记录。用 mcp_probe 工具发起一次探测。",
			probeRunning: "运行中",
			probeCompleted: "完成",
			probeFailed: "失败",
			probeKilled: "已取消",
			probeStopping: "取消中",
			probeUnknown: "未知",
			probeNow: "探测",
			probeReachable: "可达",
			probeUnreachable: "不可达",
			probeFailedAction: "探测失败",
			patchHint: "本控制台以\"追加操作\"方式写入 profile patch 层（永不改写既有内容），每次写入前自动备份。",
			openPatchFile: "打开 MCP 配置文件",
			probeAll: "探测全部",
			restartAll: "重启全部 manager 服务器",
			restartAllConfirm: "重启当前可见的所有 manager-owned 服务器？它们的连接与工具会短暂中断。",
			copyDiagnostics: "复制诊断摘要",
			diagnosticsCopied: "诊断摘要已复制（不含配置值）。",
			openPatchDone: "已打开 {file}。",
			openPatchFileFailed: "打开 MCP 配置文件失败：{message}",
			openPatchFileUnknown: "未找到可打开的 MCP 配置文件——profile 层与全局层（$DSH_HOME/cordis.patch.yml）均不存在。",
			health: "健康诊断",
			healthSuggestions: "自愈建议",
			healthNone: "未发现已知故障模式——可观测事实一切正常。",
			healthPending: "进程退出码 / stderr 尾部：待官方支持（官方 client 尚未暴露进程诊断）。",
			exitCode: "退出码",
			stderrTail: "stderr 尾部",
			diag_commandNotFound: "配置的命令不存在——安装对应包或修正可执行文件路径。",
			diag_commandSpawnFailed: "服务器进程启动失败或已退出——检查命令行、参数与服务器自身日志。",
			diag_connectionRefused: "服务器拒绝连接——先启动服务器，或检查 URL 中的主机/端口。",
			diag_connectionDropped: "连接中途断开——服务器可能崩溃或重启。",
			diag_timeout: "请求超时——服务器可能过载或 URL 错误；调用慢时可调整 toolCallTimeoutMs。",
			diag_dns: "主机名无法解析——检查 URL 中的域名与网络。",
			diag_auth401: "服务器拒绝了凭据（HTTP 401）——检查 Authorization 头或 token。",
			diag_auth403: "服务器拒绝访问（HTTP 403）——凭据有效但缺少权限。",
			diag_path404: "端点路径返回 404——检查 URL 路径（例如 /mcp）。",
			diag_rateLimit: "服务器限流——等待，或降低重连/请求频率。",
			diag_permission: "权限错误——检查文件权限、PATH 与命令是否可执行。",
			diag_reconnectExhausted: "重连预算已耗尽、客户端放弃——先修复根因，再重载该行（web 面板热重载 cordis.patch.yml）或重启。",
			diag_reconnectWaiting: "客户端正在退避等待重连——会自动重试；修复根因即可终止循环。",
			diag_reconnectDisabled: "连接已断开且自动重连已关闭——修复根因后重启服务器。",
			diag_waitingCredentials: "某个 ${credential:…} 引用缺值——补充凭据后服务器会自动重试。",
			diag_oauthMissing: "该服务器尚未保存 OAuth 授权——请在 MCP 账户流程中授权。",
			diag_oauthExpired: "已保存的 OAuth 授权已过期且无法刷新——请重新授权。",
			diag_oauthBinding: "已保存的 OAuth 授权与当前 URL 或 OAuth 配置不再匹配——请重新授权。",
			diag_oauthRejected: "授权服务器或 MCP 服务器拒绝了令牌——请重新授权。",
			diag_oauthScope: "服务器要求当前授权缺少的 scope——请按要求的 scope 重新授权。",
			diag_cleanupFailed: "旧连接的清理没有完成——请先重启 Host 再重试。",
			diag_generationUnclosed: "传输关闭或本地清理未确认——请先重启 Host 再重试。",
			diag_entryFailed: "cordis 行挂载失败——查看 loader 诊断，修复该行后重载。",
			diagCodeFallback: "建议",
			addServer: "添加服务器",
			editServer: "编辑",
			removeServer: "删除（停用）",
			removeConfirm: "删除 = 追加 `- id:` + `disabled: true` 覆盖操作（patch 词汇表没有 remove）。行保留在文件中，可随时重新启用。",
			editorTitleAdd: "添加 MCP 服务器",
			editorTitleEdit: "编辑 {name}",
			managerEditorTitleAdd: "添加 MCP manager 服务器",
			managerEditorTitleEdit: "编辑 MCP manager 服务器 {name}",
			managerWriteHint: "保存通过官方 @deepseek-ai/dsh-settings 的路径操作写入 manager 的 config.servers，保留其他服务器与继承项；官方配置编辑器负责校验、加锁与回滚。",
			managerPreviewTarget: "Settings 命名空间 {namespace}，修订号 {revision}",
			previewManagerChange: "生成变更预览",
			writeManager: "通过 Settings 写入",
			managerWriteDone: "已写入 manager 设置（{namespace}）。",
			serverNameRequired: "serverName 不能为空。",
			commandRequired: "stdio 服务器需要 command。",
			urlRequired: "streamable-http 服务器需要 URL。",
			positiveInteger: "{field} 必须是正整数。",
			oauthKeyRequired: "OAuth credentialKey 必须以 mcp-client/ 开头。",
			fieldServerName: "serverName（命名空间）",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args（每行一个参数）",
			fieldCwd: "cwd（可选）",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs（每次调用超时）",
			fieldFailFast: "failOnStartupError（启动失败即挂载失败）",
			fieldReconnectEnabled: "自动重连",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs（启动预算）",
			fieldCloseTimeout: "closeTimeoutMs（关闭预算）",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "启用 OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId（可选）",
			fieldOAuthScope: "oauth.scope（可选）",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs（可选）",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs（可选）",
			fieldToolLoading: "toolLoading（工具加载方式）",
			toolLoadingDefault: "宿主默认（eager）",
			toolLoadingEager: "eager（启动即注册工具）",
			toolLoadingOnDemand: "on-demand（按需加载，工具不进列表直到 agent 加载）",
			fieldEnv: "env（环境变量）",
			credentialTemplateHint: "值可写成 ${credential:NAME}，由 manager 通过官方 credentials 服务展开；面板预览始终打码。",
			credentialHelper: "保存一个凭据供模板引用",
			credentialHelperHint: "通过官方 credentials 服务写入。保存后，把 ${credential:REF} 填进 env/header 的值即可；面板只显示引用名，不显示值。",
			credentialRef: "凭据引用名（POSIX 标识符）",
			credentialValue: "凭据值",
			storeCredential: "保存凭据",
			credentialStored: "已保存 {ref}；请使用 ${credential:{ref}}。",
			fieldHeaders: "headers（请求头）",
			keyColumn: "键",
			valueColumn: "值",
			unchanged: "（未改动 = 保留原值）",
			addRow: "添加一行",
			removeRow: "删除",
			save: "保存",
			cancel: "取消",
			previewPatch: "生成 patch 片段",
			copyPatch: "复制片段",
			patchCopied: "已复制到剪贴板。",
			copyFailed: "复制失败（剪贴板不可用）：{message}",
			patchFor: "将追加到 {file}：",
			patchFileUnknown: "无法确定 profile patch 文件路径（无 baseUrl）——只能复制片段。",
			writeToProfile: "写入 profile",
			confirmWrite: "确认写入",
			writeRequiresConfirm: "请核对上面的片段再写入；服务端仍会校验一次性 token 与 consent gate（有运行中 agent 时走 ctx.approval，否则需 allowUnattendedWrites）。",
			writeDone: "已写入 {file}（备份：{backup}）。web 面板热重载 cordis.patch.yml；其他面板重启生效。",
			writeFailed: "写入失败：{message}",
			previewStale: "表单在预览后已被修改：请重新生成片段后再写入。",
			writeDisabled: "写入默认关闭（config.writeEnabled: false）——只能复制片段；要写入需显式设置 writeEnabled: true。",
			approvalHarness: "审批通道：ctx.approval",
			approvalUnattended: "审批通道：无人值守写入（allowUnattendedWrites）",
			trial: "工具试用台",
			trialHint: "通过官方工具管线调用（权限与审批生效）；结果只显示在本页，不会进入模型上下文。",
			trialServer: "服务器",
			trialTool: "工具",
			trialArgs: "参数（JSON）",
			trialRun: "调用",
			trialRunning: "调用中…",
			trialResult: "结果（规范 JSON 与 render）",
			trialDuration: "耗时 {ms} ms",
			trialHistory: "最近试用（{count}）",
			trialTruncated: "结果超过显示上限，已截断。",
			trialApprovalNote: "审批类调用需要当前会话处于开启轮次；否则 fail-closed 拒绝。",
			trialDisabled: "试用台已被禁用（config.trialEnabled: false）。",
			trialNoTools: "该服务器没有已注册工具——服务器可能未连接或同步失败。",
			trialNotLoaded: "manager 报告有 {count} 个工具，但当前尚未加载（on-demand）。请先在 agent 会话中加载，再进行试用调用。",
			trialSchema: "输入 schema",
			trialOutputSchema: "输出 schema",
			trialSchemaHint: "来自官方工具定义的只读 schema",
			trialExample: "填充示例参数",
			trialArgsInvalid: "参数必须是合法 JSON。",
			capabilities: "能力一览",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "待官方支持——官方 client 尚未桥接该能力（prompt 模板与资源订阅仍待上游）。",
			resources: "资源（只读浏览）",
			resourceHint: "经官方 list_mcp_resources / list_mcp_resource_templates / read_mcp_resource 工具只读浏览；结果只显示在本页，不会进入模型上下文。",
			resourceList: "列出",
			resourceTemplates: "模板",
			resourceRead: "读取",
			resourceUri: "资源 URI",
			resourceEmpty: "没有返回资源条目（或该服务器未提供资源）。",
			"failure_gave-up": "重连预算已耗尽",
			"failure_reconnect-disabled": "自动重连关闭",
			"failure_unclosed-generation": "旧连接清理未确认",
			failure_load: "挂载失败",
			failure_cleanup: "清理失败",
			waitingReason_missing: "尚未保存授权",
			waitingReason_expired: "授权已过期",
			waitingReason_binding: "授权与当前配置不匹配",
			waitingReason_rejected: "令牌被拒绝",
			waitingReason_scope: "缺少所需 scope",
			authPhase_starting: "正在准备授权",
			"authPhase_waiting-browser": "等待浏览器完成授权",
			authPhase_exchanging: "正在交换令牌",
			authPhase_committing: "正在保存授权",
			authPhase_authorized: "已授权",
			authPhase_cancelled: "授权已取消",
			authPhase_failed: "授权失败",
			oauthOpen: "打开授权页面",
			oauthCancel: "取消授权",
			oauthAuthorize: "授权",
			oauthReauthorize: "重新授权",
			oauthSignOut: "退出授权",
			oauthSignOutConfirm: "删除本地 OAuth 授权记录？之后可以重新授权。"
		};
		/** English dictionary checked against the Chinese key set. */
		const en = {
			tab: "MCP",
			loading: "Reading MCP status…",
			error: "MCP status is temporarily unavailable.",
			retry: "Retry",
			empty: "This profile configures no MCP servers (neither @deepseek-ai/dsh-mcp-manager servers nor @deepseek-ai/dsh-mcp-client rows).",
			emptyManagerUnreadable: "This profile composes an MCP manager, but this panel cannot read its server API (incompatible manager version) — use the host MCP settings or upgrade this plugin.",
			source: "Source",
			sourceManager: "MCP manager",
			sourceLoader: "@deepseek-ai/dsh-mcp-client row",
			sourceRegistry: "tool namespace (no config row)",
			managerManaged: "Managed by @deepseek-ai/dsh-mcp-manager: configuration changes travel through the official manager Settings path.",
			addManagerServer: "Add manager server",
			addStandaloneServer: "Add standalone client row",
			disableServer: "Disable",
			enableServer: "Enable",
			managerRemoveConfirm: "Remove this server from the manager config.servers dictionary? Its configuration is removed; its OAuth grant is not automatically deleted.",
			restart: "Restart",
			restartRunning: "Restarting…",
			restartFailed: "Restart failed: {message}",
			servers: "Servers",
			summary: "{total} servers: {connected} connected, {errored} with errors",
			filterServers: "Filter servers",
			noMatch: "No servers match the filter.",
			expandAll: "Expand all",
			collapseAll: "Collapse all",
			tools: "Tools",
			noTools: "No tools registered",
			noLoadedTools: "{count} tools are advertised by the manager but none are loaded yet (on-demand).",
			advertisedTools: "Tool names reported by the manager probe ({count})",
			contextCost: "Loaded tool definitions",
			contextCostValue: "about {chars} characters (roughly {tokens} tokens)",
			status: "Status",
			statusUnknown: "Unknown",
			statusDisabled: "Disabled",
			statusFailed: "Mount failed",
			statusConnecting: "Connecting",
			statusConnected: "Connected",
			statusWaiting: "Reconnect waiting",
			statusWaitingCredentials: "Waiting for credentials",
			statusWaitingAuthorization: "Waiting for authorization",
			statusConnectionFailed: "Connection failed",
			statusExhausted: "Reconnect gave up",
			statusDisposed: "Disposed",
			reconnects: "Reconnects",
			lastError: "Last error",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Configured",
			removedRecord: "Removed (cleanup incomplete)",
			failure: "Failure",
			waitingReason: "Waiting reason",
			authorization: "OAuth authorization",
			retryIn: "Retry in",
			attempt: "Attempt",
			lastEvent: "Last event",
			history: "Status history",
			historyCount: "{count} observations",
			filterTools: "Filter tools",
			ms: "ms",
			derivedNote: "Connection status and reconnect counts come from the upstream mcp/status seam; without observed upstream data, connection fields read \"unknown\" and the rest are config and tool-registry facts.",
			probes: "Connectivity probes",
			probeEmpty: "No probes yet. Start one with the mcp_probe tool.",
			probeRunning: "Running",
			probeCompleted: "Completed",
			probeFailed: "Failed",
			probeKilled: "Killed",
			probeStopping: "Stopping",
			probeUnknown: "Unknown",
			probeNow: "Probe",
			probeReachable: "Reachable",
			probeUnreachable: "Unreachable",
			probeFailedAction: "Probe failed",
			patchHint: "This console writes the profile patch layer by APPENDING operations (existing content is never rewritten), and backs up the file before every write.",
			openPatchFile: "Open MCP config file",
			probeAll: "Probe all",
			restartAll: "Restart all manager servers",
			restartAllConfirm: "Restart every visible manager-owned server? Their connections and tools will briefly drop.",
			copyDiagnostics: "Copy diagnostics",
			diagnosticsCopied: "Diagnostic summary copied (no config values).",
			openPatchDone: "Opened {file}.",
			openPatchFileFailed: "Failed to open the MCP config file: {message}",
			openPatchFileUnknown: "No MCP config file to open — neither the profile patch layer nor the global layer ($DSH_HOME/cordis.patch.yml) exists.",
			health: "Health diagnostics",
			healthSuggestions: "Self-heal suggestions",
			healthNone: "No known failure pattern detected from the observable facts.",
			healthPending: "Exit code / stderr tail: pending upstream support (the official client does not expose process diagnostics yet).",
			exitCode: "Exit code",
			stderrTail: "stderr tail",
			diag_commandNotFound: "The configured command was not found — install the package or fix the executable path.",
			diag_commandSpawnFailed: "The server process failed to start or exited — check the command line, its arguments, and the server's own logs.",
			diag_connectionRefused: "The server refused the connection — start the server or check the host/port in the URL.",
			diag_connectionDropped: "The connection dropped mid-session — the server may have crashed or restarted.",
			diag_timeout: "A request timed out — the server may be overloaded, or the URL may be wrong. Check toolCallTimeoutMs if calls are slow.",
			diag_dns: "The server hostname did not resolve — check the DNS name in the URL and the network.",
			diag_auth401: "The server rejected the credentials (HTTP 401) — check the Authorization header or token.",
			diag_auth403: "The server denied access (HTTP 403) — the credential is valid but lacks permission.",
			diag_path404: "The endpoint path returned 404 — check the URL path (e.g. /mcp).",
			diag_rateLimit: "The server rate-limited the client — wait, or reduce the reconnect/request rate.",
			diag_permission: "A permission error occurred — check file permissions, PATH access, and whether the command is executable.",
			diag_reconnectExhausted: "The reconnect budget is exhausted and the client has given up — fix the root cause, then reload the row (the web surface hot-reloads cordis.patch.yml edits) or restart.",
			diag_reconnectWaiting: "The client is waiting in reconnect backoff — it will retry automatically; fix the root cause to stop the cycle.",
			diag_reconnectDisabled: "The connection is down and automatic reconnect is disabled — fix the cause, then restart the server.",
			diag_waitingCredentials: "A ${credential:…} reference has no value — add the credential and the server retries automatically.",
			diag_oauthMissing: "This server has no saved OAuth grant — authorize it in the MCP account flow.",
			diag_oauthExpired: "The saved OAuth grant expired and cannot refresh — authorize the server again.",
			diag_oauthBinding: "The saved OAuth grant no longer matches the server URL or OAuth settings — authorize it again.",
			diag_oauthRejected: "The authorization server or MCP server rejected the token — authorize it again.",
			diag_oauthScope: "The server requires a scope the saved grant lacks — authorize it again with the requested scope.",
			diag_cleanupFailed: "Cleanup of the old connection did not complete — restart the Host before trying again.",
			diag_generationUnclosed: "Transport closure or local cleanup was not confirmed — restart the Host before trying again.",
			diag_entryFailed: "The cordis row failed to mount — read the loader diagnostics, then fix the row and reload.",
			diagCodeFallback: "Suggestion",
			addServer: "Add server",
			editServer: "Edit",
			removeServer: "Remove (disable)",
			removeConfirm: "Removal = appending an `- id:` + `disabled: true` override operation (the patch vocabulary has no remove). The row stays in the file and can be re-enabled anytime.",
			editorTitleAdd: "Add MCP server",
			editorTitleEdit: "Edit {name}",
			managerEditorTitleAdd: "Add MCP manager server",
			managerEditorTitleEdit: "Edit MCP manager server {name}",
			managerWriteHint: "Saving writes through the official @deepseek-ai/dsh-settings path operations into the manager config.servers, retaining other servers and inherited entries. The official configuration editor owns validation, locking, and rollback.",
			managerPreviewTarget: "Settings namespace {namespace}, revision {revision}",
			previewManagerChange: "Review manager change",
			writeManager: "Write through Settings",
			managerWriteDone: "Manager settings written ({namespace}).",
			serverNameRequired: "serverName is required.",
			commandRequired: "A stdio server needs a command.",
			urlRequired: "A streamable-http server needs a URL.",
			positiveInteger: "{field} must be a positive integer.",
			oauthKeyRequired: "The OAuth credentialKey must start with mcp-client/.",
			fieldServerName: "serverName (namespace)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (one argument per line)",
			fieldCwd: "cwd (optional)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (per-call timeout)",
			fieldFailFast: "failOnStartupError (fail the mount on startup errors)",
			fieldReconnectEnabled: "Auto reconnect",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (startup budget)",
			fieldCloseTimeout: "closeTimeoutMs (cleanup budget)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "Enable OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (optional)",
			fieldOAuthScope: "oauth.scope (optional)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (optional)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (optional)",
			fieldToolLoading: "toolLoading (tool loading policy)",
			toolLoadingDefault: "host default (eager)",
			toolLoadingEager: "eager (register tools on startup)",
			toolLoadingOnDemand: "on-demand (keep tools out of lists until an agent loads them)",
			fieldEnv: "env (environment variables)",
			credentialTemplateHint: "Values may use ${credential:NAME}; the manager expands them through the official credentials service. Previews always mask them.",
			credentialHelper: "Store a credential for a template",
			credentialHelperHint: "Stored through the official credentials service. After saving, put ${credential:REF} in the env/header value; the panel shows only the reference, never the value.",
			credentialRef: "Credential reference (POSIX identifier)",
			credentialValue: "Credential value",
			storeCredential: "Store credential",
			credentialStored: "Stored {ref}; use ${credential:{ref}} in env/headers.",
			fieldHeaders: "headers (request headers)",
			keyColumn: "Key",
			valueColumn: "Value",
			unchanged: "(unchanged = keep the original value)",
			addRow: "Add a row",
			removeRow: "Remove",
			save: "Save",
			cancel: "Cancel",
			previewPatch: "Generate patch fragment",
			copyPatch: "Copy fragment",
			patchCopied: "Copied to the clipboard.",
			copyFailed: "Copy failed (clipboard unavailable): {message}",
			patchFor: "Will be appended to {file}:",
			patchFileUnknown: "The profile patch path is unknown (no baseUrl) — the fragment can only be copied.",
			writeToProfile: "Write to profile",
			confirmWrite: "Confirm write",
			writeRequiresConfirm: "Review the fragment above before writing; the server still checks the one-time token and its consent gate (ctx.approval with a running agent, otherwise allowUnattendedWrites).",
			writeDone: "Written to {file} (backup: {backup}). The web surface hot-reloads cordis.patch.yml edits; other surfaces restart.",
			writeFailed: "Write failed: {message}",
			previewStale: "The form changed after the preview: generate the fragment again before writing.",
			writeDisabled: "Writes are off by default (config.writeEnabled: false) — the fragment can only be copied; enable writes explicitly with writeEnabled: true.",
			approvalHarness: "Approval channel: ctx.approval",
			approvalUnattended: "Approval channel: unattended write (allowUnattendedWrites)",
			trial: "Tool trial console",
			trialHint: "Calls run through the official tool pipeline (permission policy and approval stay in force); results are shown only here and never enter model context.",
			trialServer: "Server",
			trialTool: "Tool",
			trialArgs: "Arguments (JSON)",
			trialRun: "Call",
			trialRunning: "Calling…",
			trialResult: "Result (canonical JSON and render)",
			trialDuration: "{ms} ms",
			trialHistory: "Recent trial calls ({count})",
			trialTruncated: "The result exceeded the display cap and was truncated.",
			trialApprovalNote: "Approval-style calls need the current session to be inside an open turn; otherwise they fail closed.",
			trialDisabled: "The trial console is disabled (config.trialEnabled: false).",
			trialNoTools: "This server has no registered tools — it may be disconnected or its sync failed.",
			trialNotLoaded: "{count} tools are advertised by the manager but none are loaded yet (on-demand). Load them in an agent session before trial-calling.",
			trialSchema: "Input schema",
			trialOutputSchema: "Output schema",
			trialSchemaHint: "read-only schema from the official tool definition",
			trialExample: "Fill example arguments",
			trialArgsInvalid: "Arguments must be valid JSON.",
			capabilities: "Capabilities",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "Pending upstream support — the official client does not bridge this capability yet (prompt templates and resource subscriptions remain deferred).",
			resources: "Resources (read-only browse)",
			resourceHint: "Read-only browse through the official list_mcp_resources / list_mcp_resource_templates / read_mcp_resource tools; results are shown only here and never enter model context.",
			resourceList: "List",
			resourceTemplates: "Templates",
			resourceRead: "Read",
			resourceUri: "Resource URI",
			resourceEmpty: "No resource entries returned (or this server exposes none).",
			"failure_gave-up": "Reconnect budget exhausted",
			"failure_reconnect-disabled": "Automatic reconnect is disabled",
			"failure_unclosed-generation": "Previous generation cleanup unconfirmed",
			failure_load: "Load failed",
			failure_cleanup: "Cleanup failed",
			waitingReason_missing: "No saved authorization",
			waitingReason_expired: "Authorization expired",
			waitingReason_binding: "Authorization no longer matches configuration",
			waitingReason_rejected: "Token rejected",
			waitingReason_scope: "Required scope missing",
			authPhase_starting: "Preparing authorization",
			"authPhase_waiting-browser": "Waiting for the browser",
			authPhase_exchanging: "Exchanging the code for tokens",
			authPhase_committing: "Saving the authorization",
			authPhase_authorized: "Authorized",
			authPhase_cancelled: "Authorization cancelled",
			authPhase_failed: "Authorization failed",
			oauthOpen: "Open authorization page",
			oauthCancel: "Cancel authorization",
			oauthAuthorize: "Authorize",
			oauthReauthorize: "Authorize again",
			oauthSignOut: "Sign out",
			oauthSignOutConfirm: "Delete the local OAuth grant? You can authorize again later."
		};
		//#endregion
		//#region src/client/locales-ja.ts
		/** Japanese dictionary for the MCP management console. */
		const ja = {
			tab: "MCP",
			loading: "MCP の状態を読み込んでいます…",
			error: "MCP の状態を一時的に取得できません。",
			retry: "再試行",
			empty: "このプロファイルには MCP サーバーが設定されていません（@deepseek-ai/dsh-mcp-manager のサーバーも @deepseek-ai/dsh-mcp-client の行もありません）。",
			emptyManagerUnreadable: "このプロファイルには MCP manager が組み込まれていますが、このパネルからはそのサーバー API を読み取れません（manager のバージョンが非互換）— ホストの MCP 設定で確認するか、このプラグインをアップグレードしてください。",
			source: "データソース",
			sourceManager: "MCP manager",
			sourceLoader: "@deepseek-ai/dsh-mcp-client の行",
			sourceRegistry: "ツール名前空間（設定行なし）",
			managerManaged: "@deepseek-ai/dsh-mcp-manager が管理しています。設定の変更は公式の manager Settings パス経由で書き込まれます。",
			addManagerServer: "manager サーバーを追加",
			addStandaloneServer: "スタンドアロンの client 行を追加",
			disableServer: "無効化",
			enableServer: "有効化",
			managerRemoveConfirm: "manager の config.servers からこのサーバーを削除しますか？設定は削除されますが、OAuth の認可記録は自動では削除されません。",
			restart: "再起動",
			restartRunning: "再起動中…",
			restartFailed: "再起動に失敗しました：{message}",
			servers: "サーバー",
			summary: "サーバー {total} 台：接続済み {connected}、エラー {errored}",
			filterServers: "サーバーをフィルター",
			noMatch: "一致するサーバーがありません。",
			expandAll: "すべて展開",
			collapseAll: "すべて折りたたむ",
			tools: "ツール",
			noTools: "登録されたツールはありません",
			noLoadedTools: "manager は {count} 個のツールを報告していますが、まだ読み込まれていません（on-demand）。",
			advertisedTools: "manager プローブが返したツール名（{count}）",
			contextCost: "読み込み済みのツール定義",
			contextCostValue: "約 {chars} 文字（概算 {tokens} tokens）",
			status: "状態",
			statusUnknown: "不明",
			statusDisabled: "無効",
			statusFailed: "マウント失敗",
			statusConnecting: "接続中",
			statusConnected: "接続済み",
			statusWaiting: "再接続待機中",
			statusWaitingCredentials: "認証情報待ち",
			statusWaitingAuthorization: "認可待ち",
			statusConnectionFailed: "接続失敗",
			statusExhausted: "再接続を断念",
			statusDisposed: "破棄済み",
			reconnects: "再接続",
			lastError: "直近のエラー",
			none: "—",
			fiber: "Cordis fiber",
			configured: "設定済み",
			removedRecord: "削除済み（クリーンアップ未完了）",
			failure: "失敗理由",
			waitingReason: "待機理由",
			authorization: "OAuth 認可",
			retryIn: "再試行まで",
			attempt: "試行",
			lastEvent: "最後のイベント",
			history: "状態履歴",
			historyCount: "{count} 件の観測",
			filterTools: "ツールをフィルター",
			ms: "ms",
			derivedNote: "接続状態と再接続回数は上流の mcp/status イベントに由来します。上流データが観測されていない場合、接続系のフィールドは「不明」と表示され、それ以外は設定とツールレジストリの事実です。",
			probes: "接続性プローブ",
			probeEmpty: "プローブ記録はまだありません。mcp_probe ツールで一度実行してください。",
			probeRunning: "実行中",
			probeCompleted: "完了",
			probeFailed: "失敗",
			probeKilled: "中止済み",
			probeStopping: "中止中",
			probeUnknown: "不明",
			probeNow: "プローブ",
			probeReachable: "到達可能",
			probeUnreachable: "到達不可",
			probeFailedAction: "プローブ失敗",
			patchHint: "このコンソールは profile patch レイヤーに「追記操作」として書き込みます（既存の内容は書き換えません）。書き込みのたびに自動でバックアップを作成します。",
			openPatchFile: "MCP 設定ファイルを開く",
			probeAll: "すべてプローブ",
			restartAll: "すべての manager サーバーを再起動",
			restartAllConfirm: "表示中すべての manager 管理サーバーを再起動しますか？接続とツールが一時的に利用できなくなります。",
			copyDiagnostics: "診断サマリーをコピー",
			diagnosticsCopied: "診断サマリーをコピーしました（設定値は含みません）。",
			openPatchDone: "{file} を開きました。",
			openPatchFileFailed: "MCP 設定ファイルを開けませんでした：{message}",
			openPatchFileUnknown: "開ける MCP 設定ファイルが見つかりません — profile レイヤーもグローバルレイヤー（$DSH_HOME/cordis.patch.yml）も存在しません。",
			health: "ヘルス診断",
			healthSuggestions: "自動復旧の提案",
			healthNone: "観測できる事実からは既知の障害パターンは検出されませんでした。",
			healthPending: "終了コード / stderr の末尾：公式対応待ち（公式 client はまだプロセス診断を公開していません）。",
			exitCode: "終了コード",
			stderrTail: "stderr 末尾",
			diag_commandNotFound: "設定されたコマンドが見つかりません — パッケージをインストールするか、実行ファイルのパスを修正してください。",
			diag_commandSpawnFailed: "サーバープロセスの起動に失敗したか、すでに終了しています — コマンドライン、引数、サーバー自身のログを確認してください。",
			diag_connectionRefused: "サーバーが接続を拒否しました — 先にサーバーを起動するか、URL のホスト/ポートを確認してください。",
			diag_connectionDropped: "セッションの途中で接続が切れました — サーバーがクラッシュまたは再起動した可能性があります。",
			diag_timeout: "リクエストがタイムアウトしました — サーバーが過負荷か、URL が誤っている可能性があります。呼び出しが遅い場合は toolCallTimeoutMs を調整してください。",
			diag_dns: "サーバーのホスト名を解決できません — URL のドメインとネットワークを確認してください。",
			diag_auth401: "サーバーが認証情報を拒否しました（HTTP 401） — Authorization ヘッダーまたはトークンを確認してください。",
			diag_auth403: "サーバーがアクセスを拒否しました（HTTP 403） — 認証情報は有効ですが権限が不足しています。",
			diag_path404: "エンドポイントのパスが 404 を返しました — URL のパス（例：/mcp）を確認してください。",
			diag_rateLimit: "サーバーがレート制限をかけています — 待機するか、再接続/リクエストの頻度を下げてください。",
			diag_permission: "権限エラーが発生しました — ファイル権限、PATH、コマンドが実行可能かを確認してください。",
			diag_reconnectExhausted: "再接続の上限に達し、client が断念しました — 根本原因を修正したうえで、この行をリロードするか（Web サーフェスは cordis.patch.yml の編集をホットリロードします）再起動してください。",
			diag_reconnectWaiting: "client は再接続のバックオフ待機中です — 自動で再試行します。根本原因を修正すればループが止まります。",
			diag_reconnectDisabled: "接続が切断され、自動再接続が無効です — 原因を修正してからサーバーを再起動してください。",
			diag_waitingCredentials: "${credential:…} の参照に値がありません — 認証情報を追加するとサーバーが自動で再試行します。",
			diag_oauthMissing: "このサーバーには保存された OAuth 認可がありません — MCP アカウントのフローで認可してください。",
			diag_oauthExpired: "保存された OAuth 認可の有効期限が切れ、更新できません — サーバーを再認可してください。",
			diag_oauthBinding: "保存された OAuth 認可が現在の URL または OAuth 設定と一致しなくなりました — 再認可してください。",
			diag_oauthRejected: "認可サーバーまたは MCP サーバーがトークンを拒否しました — 再認可してください。",
			diag_oauthScope: "サーバーが、保存された認可にない scope を要求しています — 要求された scope で再認可してください。",
			diag_cleanupFailed: "旧接続のクリーンアップが完了しませんでした — 先に Host を再起動してから再試行してください。",
			diag_generationUnclosed: "トランスポートのクローズまたはローカルのクリーンアップが確認できませんでした — 先に Host を再起動してから再試行してください。",
			diag_entryFailed: "cordis 行のマウントに失敗しました — loader の診断を確認し、該当行を修正してリロードしてください。",
			diagCodeFallback: "提案",
			addServer: "サーバーを追加",
			editServer: "編集",
			removeServer: "削除（無効化）",
			removeConfirm: "削除 = `- id:` と `disabled: true` のオーバーライド操作を追記することです（patch の語彙に remove はありません）。行はファイルに残り、いつでも再度有効化できます。",
			editorTitleAdd: "MCP サーバーを追加",
			editorTitleEdit: "{name} を編集",
			managerEditorTitleAdd: "MCP manager サーバーを追加",
			managerEditorTitleEdit: "MCP manager サーバー {name} を編集",
			managerWriteHint: "保存は公式の @deepseek-ai/dsh-settings パス操作を経由して manager の config.servers に書き込まれ、他のサーバーと継承項目は保持されます。検証、ロック、ロールバックは公式の設定エディターが担当します。",
			managerPreviewTarget: "Settings 名前空間 {namespace}、リビジョン {revision}",
			previewManagerChange: "変更プレビューを生成",
			writeManager: "Settings 経由で書き込む",
			managerWriteDone: "manager 設定を書き込みました（{namespace}）。",
			serverNameRequired: "serverName は必須です。",
			commandRequired: "stdio サーバーには command が必要です。",
			urlRequired: "streamable-http サーバーには URL が必要です。",
			positiveInteger: "{field} は正の整数である必要があります。",
			oauthKeyRequired: "OAuth の credentialKey は mcp-client/ で始まる必要があります。",
			fieldServerName: "serverName（名前空間）",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args（1 行に 1 引数）",
			fieldCwd: "cwd（任意）",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs（呼び出しごとのタイムアウト）",
			fieldFailFast: "failOnStartupError（起動エラーでマウントを失敗させる）",
			fieldReconnectEnabled: "自動再接続",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs（起動予算）",
			fieldCloseTimeout: "closeTimeoutMs（クローズ予算）",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "OAuth を有効化",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId（任意）",
			fieldOAuthScope: "oauth.scope（任意）",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs（任意）",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs（任意）",
			fieldToolLoading: "toolLoading（ツールの読み込み方式）",
			toolLoadingDefault: "ホスト既定（eager）",
			toolLoadingEager: "eager（起動時にツールを登録）",
			toolLoadingOnDemand: "on-demand（必要時に読み込み、agent が読み込むまでツールは一覧に表示されない）",
			fieldEnv: "env（環境変数）",
			credentialTemplateHint: "値には ${credential:NAME} を書けます。manager が公式の credentials サービス経由で展開します。プレビューは常にマスクされます。",
			credentialHelper: "テンプレート用の認証情報を保存",
			credentialHelperHint: "公式の credentials サービス経由で保存します。保存後、env/header の値に ${credential:REF} を入力してください。パネルには参照名だけが表示され、値は表示されません。",
			credentialRef: "認証情報の参照名（POSIX 識別子）",
			credentialValue: "認証情報の値",
			storeCredential: "認証情報を保存",
			credentialStored: "{ref} を保存しました。env/headers では ${credential:{ref}} を使用してください。",
			fieldHeaders: "headers（リクエストヘッダー）",
			keyColumn: "キー",
			valueColumn: "値",
			unchanged: "（変更なし = 元の値を保持）",
			addRow: "行を追加",
			removeRow: "削除",
			save: "保存",
			cancel: "キャンセル",
			previewPatch: "patch フラグメントを生成",
			copyPatch: "フラグメントをコピー",
			patchCopied: "クリップボードにコピーしました。",
			copyFailed: "コピーに失敗しました（クリップボードが利用不可）：{message}",
			patchFor: "{file} に追記します：",
			patchFileUnknown: "profile patch ファイルのパスを特定できません（baseUrl なし）— フラグメントのコピーのみ可能です。",
			writeToProfile: "profile に書き込む",
			confirmWrite: "書き込みを確認",
			writeRequiresConfirm: "書き込む前に上のフラグメントを確認してください。サーバー側でもワンタイムトークンと consent gate を検証します（実行中の agent がある場合は ctx.approval、それ以外は allowUnattendedWrites が必要です）。",
			writeDone: "{file} に書き込みました（バックアップ：{backup}）。Web サーフェスは cordis.patch.yml をホットリロードします。その他のサーフェスは再起動が必要です。",
			writeFailed: "書き込みに失敗しました：{message}",
			previewStale: "プレビュー後にフォームが変更されました。書き込む前にフラグメントを再生成してください。",
			writeDisabled: "書き込みは既定で無効です（config.writeEnabled: false）— フラグメントのコピーのみ可能です。書き込むには writeEnabled: true を明示的に設定してください。",
			approvalHarness: "承認チャネル：ctx.approval",
			approvalUnattended: "承認チャネル：無人書き込み（allowUnattendedWrites）",
			trial: "ツール試用コンソール",
			trialHint: "公式のツールパイプライン経由で呼び出します（権限と承認は有効のままです）。結果はこのページにのみ表示され、モデルのコンテキストには入りません。",
			trialServer: "サーバー",
			trialTool: "ツール",
			trialArgs: "引数（JSON）",
			trialRun: "呼び出す",
			trialRunning: "呼び出し中…",
			trialResult: "結果（正規 JSON と render）",
			trialDuration: "{ms} ms",
			trialHistory: "最近の試行呼び出し（{count}）",
			trialTruncated: "結果が表示上限を超えたため、切り詰めました。",
			trialApprovalNote: "承認を伴う呼び出しは、現在のセッションが開いているターン内にある必要があります。条件を満たさない場合は fail-closed として拒否されます。",
			trialDisabled: "試用コンソールは無効です（config.trialEnabled: false）。",
			trialNoTools: "このサーバーには登録されたツールがありません — 接続されていないか、同期に失敗した可能性があります。",
			trialNotLoaded: "manager は {count} 個のツールを報告していますが、まだ読み込まれていません（on-demand）。試用する前に agent セッションで読み込んでください。",
			trialSchema: "入力スキーマ",
			trialOutputSchema: "出力スキーマ",
			trialSchemaHint: "公式のツール定義からの読み取り専用スキーマ",
			trialExample: "サンプル引数を入力",
			trialArgsInvalid: "引数は有効な JSON である必要があります。",
			capabilities: "ケイパビリティ",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "公式対応待ち — 公式 client はまだこのケイパビリティをブリッジしていません（prompt テンプレートとリソース購読は上流待ちです）。",
			resources: "リソース（読み取り専用で閲覧）",
			resourceHint: "公式の list_mcp_resources / list_mcp_resource_templates / read_mcp_resource ツールで読み取り専用に閲覧します。結果はこのページにのみ表示され、モデルのコンテキストには入りません。",
			resourceList: "一覧",
			resourceTemplates: "テンプレート",
			resourceRead: "読み取る",
			resourceUri: "リソース URI",
			resourceEmpty: "リソース項目が返されませんでした（またはこのサーバーはリソースを提供していません）。",
			"failure_gave-up": "再接続の上限に達しました",
			"failure_reconnect-disabled": "自動再接続が無効です",
			"failure_unclosed-generation": "旧世代のクリーンアップが未確認",
			failure_load: "マウント失敗",
			failure_cleanup: "クリーンアップ失敗",
			waitingReason_missing: "認可が未保存",
			waitingReason_expired: "認可の有効期限切れ",
			waitingReason_binding: "認可が現在の設定と不一致",
			waitingReason_rejected: "トークンが拒否されました",
			waitingReason_scope: "必要な scope が不足",
			authPhase_starting: "認可を準備中",
			"authPhase_waiting-browser": "ブラウザでの認可待ち",
			authPhase_exchanging: "トークンを交換中",
			authPhase_committing: "認可を保存中",
			authPhase_authorized: "認可済み",
			authPhase_cancelled: "認可がキャンセルされました",
			authPhase_failed: "認可に失敗しました",
			oauthOpen: "認可ページを開く",
			oauthCancel: "認可をキャンセル",
			oauthAuthorize: "認可する",
			oauthReauthorize: "再認可",
			oauthSignOut: "認可を解除",
			oauthSignOutConfirm: "ローカルの OAuth 認可記録を削除しますか？後で再認可できます。"
		};
		//#endregion
		//#region src/client/locales-es.ts
		/** Spanish dictionary for the MCP management console. */
		const es = {
			tab: "MCP",
			loading: "Leyendo el estado de MCP…",
			error: "El estado de MCP no está disponible temporalmente.",
			retry: "Reintentar",
			empty: "Este perfil no tiene servidores MCP configurados (ni servidores de @deepseek-ai/dsh-mcp-manager ni filas de @deepseek-ai/dsh-mcp-client).",
			emptyManagerUnreadable: "Este perfil incluye un manager MCP, pero este panel no puede leer su API de servidores (versión de manager incompatible): usa la configuración MCP del host o actualiza este plugin.",
			source: "Origen",
			sourceManager: "MCP manager",
			sourceLoader: "fila de @deepseek-ai/dsh-mcp-client",
			sourceRegistry: "espacio de nombres de herramientas (sin fila de configuración)",
			managerManaged: "Gestionado por @deepseek-ai/dsh-mcp-manager: los cambios de configuración se realizan a través de la ruta oficial de Settings del manager.",
			addManagerServer: "Agregar servidor del MCP manager",
			addStandaloneServer: "Agregar fila de client independiente",
			disableServer: "Desactivar",
			enableServer: "Activar",
			managerRemoveConfirm: "¿Quitar este servidor del diccionario config.servers del manager? Se elimina su configuración, pero la autorización OAuth no se borra automáticamente.",
			restart: "Reiniciar",
			restartRunning: "Reiniciando…",
			restartFailed: "No se pudo reiniciar: {message}",
			servers: "Servidores",
			summary: "{total} servidores: {connected} conectados, {errored} con errores",
			filterServers: "Filtrar servidores",
			noMatch: "Ningún servidor coincide con el filtro.",
			expandAll: "Expandir todo",
			collapseAll: "Contraer todo",
			tools: "Herramientas",
			noTools: "No hay herramientas registradas",
			noLoadedTools: "El manager anuncia {count} herramientas, pero aún no hay ninguna cargada (on-demand).",
			advertisedTools: "Nombres de herramientas informados por la sonda del manager ({count})",
			contextCost: "Definiciones de herramientas cargadas",
			contextCostValue: "unos {chars} caracteres (aproximadamente {tokens} tokens)",
			status: "Estado",
			statusUnknown: "Desconocido",
			statusDisabled: "Desactivado",
			statusFailed: "Error al montar",
			statusConnecting: "Conectando",
			statusConnected: "Conectado",
			statusWaiting: "Esperando reconexión",
			statusWaitingCredentials: "Esperando credenciales",
			statusWaitingAuthorization: "Esperando autorización",
			statusConnectionFailed: "Error de conexión",
			statusExhausted: "Reconexión agotada",
			statusDisposed: "Desmontado",
			reconnects: "Reconexiones",
			lastError: "Último error",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Configurado",
			removedRecord: "Eliminado (limpieza incompleta)",
			failure: "Fallo",
			waitingReason: "Motivo de la espera",
			authorization: "Autorización OAuth",
			retryIn: "Reintento en",
			attempt: "Intento",
			lastEvent: "Último evento",
			history: "Historial de estado",
			historyCount: "{count} observaciones",
			filterTools: "Filtrar herramientas",
			ms: "ms",
			derivedNote: "El estado de conexión y los recuentos de reconexión provienen de los eventos mcp/status del upstream; si no se observan datos del upstream, los campos de conexión se muestran como \"desconocido\" y el resto son datos de configuración y del registro de herramientas.",
			probes: "Sondeos de conectividad",
			probeEmpty: "Aún no hay sondeos. Inicia uno con la herramienta mcp_probe.",
			probeRunning: "En ejecución",
			probeCompleted: "Completado",
			probeFailed: "Fallido",
			probeKilled: "Cancelado",
			probeStopping: "Cancelando",
			probeUnknown: "Desconocido",
			probeNow: "Sondear",
			probeReachable: "Alcanzable",
			probeUnreachable: "Inalcanzable",
			probeFailedAction: "El sondeo falló",
			patchHint: "Esta consola escribe la capa de patch del perfil AGREGANDO operaciones (nunca reescribe el contenido existente) y hace una copia de seguridad del archivo antes de cada escritura.",
			openPatchFile: "Abrir archivo de configuración de MCP",
			probeAll: "Sondear todos",
			restartAll: "Reiniciar todos los servidores del MCP manager",
			restartAllConfirm: "¿Reiniciar todos los servidores visibles administrados por el manager? Sus conexiones y herramientas se interrumpirán brevemente.",
			copyDiagnostics: "Copiar diagnósticos",
			diagnosticsCopied: "Resumen de diagnóstico copiado (sin valores de configuración).",
			openPatchDone: "Se abrió {file}.",
			openPatchFileFailed: "No se pudo abrir el archivo de configuración de MCP: {message}",
			openPatchFileUnknown: "No hay archivo de configuración de MCP que abrir: no existe la capa de patch del perfil ni la capa global ($DSH_HOME/cordis.patch.yml).",
			health: "Diagnóstico de estado",
			healthSuggestions: "Sugerencias de autocorrección",
			healthNone: "No se detectaron patrones de fallo conocidos a partir de los datos observables.",
			healthPending: "Código de salida / final de stderr: pendiente de soporte upstream (el client oficial aún no expone diagnósticos del proceso).",
			exitCode: "Código de salida",
			stderrTail: "Últimas líneas de stderr",
			diag_commandNotFound: "No se encontró el comando configurado: instala el paquete o corrige la ruta del ejecutable.",
			diag_commandSpawnFailed: "El proceso del servidor no pudo iniciarse o terminó: revisa la línea de comandos, sus argumentos y los propios registros del servidor.",
			diag_connectionRefused: "El servidor rechazó la conexión: inicia el servidor o revisa el host/puerto en la URL.",
			diag_connectionDropped: "La conexión se interrumpió a mitad de la sesión: puede que el servidor se haya bloqueado o reiniciado.",
			diag_timeout: "Una solicitud agotó el tiempo de espera: el servidor puede estar sobrecargado o la URL puede ser incorrecta. Si las llamadas son lentas, ajusta toolCallTimeoutMs.",
			diag_dns: "No se pudo resolver el nombre de host del servidor: revisa el dominio en la URL y la red.",
			diag_auth401: "El servidor rechazó las credenciales (HTTP 401): revisa el encabezado Authorization o el token.",
			diag_auth403: "El servidor denegó el acceso (HTTP 403): la credencial es válida pero no tiene permisos.",
			diag_path404: "La ruta del endpoint devolvió 404: revisa la ruta de la URL (por ejemplo, /mcp).",
			diag_rateLimit: "El servidor aplicó un límite de solicitudes al client: espera o reduce la frecuencia de reconexión/solicitudes.",
			diag_permission: "Se produjo un error de permisos: revisa los permisos de archivos, el acceso a PATH y si el comando es ejecutable.",
			diag_reconnectExhausted: "El presupuesto de reconexión se agotó y el client desistió: corrige la causa raíz, luego vuelve a cargar la fila (la interfaz web recarga en caliente los cambios de cordis.patch.yml) o reinicia.",
			diag_reconnectWaiting: "El client está en espera de reconexión (backoff): reintentará automáticamente; corrige la causa raíz para detener el ciclo.",
			diag_reconnectDisabled: "La conexión está caída y la reconexión automática está desactivada: corrige la causa y reinicia el servidor.",
			diag_waitingCredentials: "Una referencia ${credential:…} no tiene valor: agrega la credencial y el servidor reintentará automáticamente.",
			diag_oauthMissing: "Este servidor no tiene una autorización OAuth guardada: autorízalo en el flujo de cuenta MCP.",
			diag_oauthExpired: "La autorización OAuth guardada venció y no se puede renovar: vuelve a autorizar el servidor.",
			diag_oauthBinding: "La autorización OAuth guardada ya no coincide con la URL ni con la configuración de OAuth del servidor: vuelve a autorizarlo.",
			diag_oauthRejected: "El servidor de autorización o el servidor MCP rechazó el token: vuelve a autorizar.",
			diag_oauthScope: "El servidor requiere un scope que la autorización guardada no incluye: vuelve a autorizar con el scope solicitado.",
			diag_cleanupFailed: "No se completó la limpieza de la conexión anterior: reinicia el Host antes de volver a intentarlo.",
			diag_generationUnclosed: "No se confirmó el cierre del transporte ni la limpieza local: reinicia el Host antes de volver a intentarlo.",
			diag_entryFailed: "La fila de cordis no se pudo montar: revisa los diagnósticos del loader y, tras corregir la fila, vuelve a cargarla.",
			diagCodeFallback: "Sugerencia",
			addServer: "Agregar servidor",
			editServer: "Editar",
			removeServer: "Quitar (desactivar)",
			removeConfirm: "Quitar = agregar una operación de anulación `- id:` + `disabled: true` (el vocabulario del patch no tiene remove). La fila permanece en el archivo y se puede reactivar en cualquier momento.",
			editorTitleAdd: "Agregar servidor MCP",
			editorTitleEdit: "Editar {name}",
			managerEditorTitleAdd: "Agregar servidor del MCP manager",
			managerEditorTitleEdit: "Editar servidor del MCP manager {name}",
			managerWriteHint: "Al guardar se escribe mediante las operaciones de ruta oficiales de @deepseek-ai/dsh-settings en config.servers del manager, conservando los demás servidores y las entradas heredadas. El editor de configuración oficial se encarga de la validación, el bloqueo y la reversión.",
			managerPreviewTarget: "Espacio de nombres de Settings {namespace}, revisión {revision}",
			previewManagerChange: "Revisar cambio del manager",
			writeManager: "Escribir mediante Settings",
			managerWriteDone: "Configuración del manager escrita ({namespace}).",
			serverNameRequired: "serverName es obligatorio.",
			commandRequired: "Un servidor stdio requiere el campo command.",
			urlRequired: "Un servidor streamable-http necesita una URL.",
			positiveInteger: "{field} debe ser un entero positivo.",
			oauthKeyRequired: "La credencial OAuth credentialKey debe comenzar con mcp-client/.",
			fieldServerName: "serverName (espacio de nombres)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (un argumento por línea)",
			fieldCwd: "cwd (opcional)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (tiempo de espera por llamada)",
			fieldFailFast: "failOnStartupError (marcar el montaje como fallido ante errores de inicio)",
			fieldReconnectEnabled: "Reconexión automática",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (presupuesto de inicio)",
			fieldCloseTimeout: "closeTimeoutMs (presupuesto de cierre)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "Activar OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (opcional)",
			fieldOAuthScope: "oauth.scope (opcional)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (opcional)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (opcional)",
			fieldToolLoading: "toolLoading (política de carga de herramientas)",
			toolLoadingDefault: "valor predeterminado del host (eager)",
			toolLoadingEager: "eager (registrar las herramientas al iniciar)",
			toolLoadingOnDemand: "on-demand (mantener las herramientas fuera de las listas hasta que un agente las cargue)",
			fieldEnv: "env (variables de entorno)",
			credentialTemplateHint: "Los valores pueden usar ${credential:NAME}; el manager los expande mediante el servicio oficial de credenciales. Las vistas previas siempre los enmascaran.",
			credentialHelper: "Guardar una credencial para la plantilla",
			credentialHelperHint: "Se guarda mediante el servicio oficial de credenciales. Después de guardarla, escribe ${credential:REF} en el valor de env/header; el panel muestra solo la referencia, nunca el valor.",
			credentialRef: "Referencia de la credencial (identificador POSIX)",
			credentialValue: "Valor de la credencial",
			storeCredential: "Guardar credencial",
			credentialStored: "Se guardó {ref}; usa ${credential:{ref}} en env/headers.",
			fieldHeaders: "headers (encabezados de solicitud)",
			keyColumn: "Clave",
			valueColumn: "Valor",
			unchanged: "(sin cambios = conservar el valor original)",
			addRow: "Agregar fila",
			removeRow: "Quitar",
			save: "Guardar",
			cancel: "Cancelar",
			previewPatch: "Generar fragmento de patch",
			copyPatch: "Copiar fragmento",
			patchCopied: "Copiado al portapapeles.",
			copyFailed: "No se pudo copiar (portapapeles no disponible): {message}",
			patchFor: "Se agregará a {file}:",
			patchFileUnknown: "No se puede determinar la ruta del patch del perfil (sin baseUrl): solo se puede copiar el fragmento.",
			writeToProfile: "Escribir en el perfil",
			confirmWrite: "Confirmar escritura",
			writeRequiresConfirm: "Revisa el fragmento anterior antes de escribir; el servidor seguirá comprobando el token de un solo uso y la compuerta de consentimiento (ctx.approval si hay un agente en ejecución; de lo contrario, allowUnattendedWrites).",
			writeDone: "Se escribió en {file} (copia de seguridad: {backup}). La interfaz web recarga en caliente los cambios de cordis.patch.yml; las demás interfaces requieren reinicio.",
			writeFailed: "No se pudo escribir: {message}",
			previewStale: "El formulario cambió después de la vista previa: vuelve a generar el fragmento antes de escribir.",
			writeDisabled: "La escritura está desactivada de forma predeterminada (config.writeEnabled: false): solo se puede copiar el fragmento; para escribir, activa writeEnabled: true de forma explícita.",
			approvalHarness: "Canal de aprobación: ctx.approval",
			approvalUnattended: "Canal de aprobación: escritura desatendida (allowUnattendedWrites)",
			trial: "Consola de pruebas de herramientas",
			trialHint: "Las llamadas se realizan a través del pipeline oficial de herramientas (se aplican la política de permisos y la aprobación); los resultados solo se muestran aquí y nunca entran en el contexto del modelo.",
			trialServer: "Servidor",
			trialTool: "Herramienta",
			trialArgs: "Argumentos (JSON)",
			trialRun: "Llamar",
			trialRunning: "Llamando…",
			trialResult: "Resultado (JSON canónico y render)",
			trialDuration: "{ms} ms",
			trialHistory: "Llamadas de prueba recientes ({count})",
			trialTruncated: "El resultado superó el límite de visualización y se truncó.",
			trialApprovalNote: "Las llamadas que requieren aprobación necesitan que la sesión actual esté dentro de un turno abierto; de lo contrario, se rechazan de forma segura (fail-closed).",
			trialDisabled: "La consola de pruebas está desactivada (config.trialEnabled: false).",
			trialNoTools: "Este servidor no tiene herramientas registradas: puede estar desconectado o haber fallado la sincronización.",
			trialNotLoaded: "El manager anuncia {count} herramientas, pero aún no hay ninguna cargada (on-demand). Cárgalas en una sesión de agente antes de probarlas.",
			trialSchema: "Esquema de entrada",
			trialOutputSchema: "Esquema de salida",
			trialSchemaHint: "esquema de solo lectura de la definición oficial de la herramienta",
			trialExample: "Rellenar argumentos de ejemplo",
			trialArgsInvalid: "Los argumentos deben ser JSON válido.",
			capabilities: "Capacidades",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "Pendiente de soporte upstream: el client oficial aún no conecta esta capacidad (las plantillas de prompt y las suscripciones a recursos siguen pendientes).",
			resources: "Recursos (exploración de solo lectura)",
			resourceHint: "Exploración de solo lectura mediante las herramientas oficiales list_mcp_resources / list_mcp_resource_templates / read_mcp_resource; los resultados solo se muestran aquí y nunca entran en el contexto del modelo.",
			resourceList: "Listar",
			resourceTemplates: "Plantillas",
			resourceRead: "Leer",
			resourceUri: "URI del recurso",
			resourceEmpty: "No se devolvieron entradas de recursos (o el servidor no expone ninguna).",
			"failure_gave-up": "Presupuesto de reconexión agotado",
			"failure_reconnect-disabled": "Reconexión automática desactivada",
			"failure_unclosed-generation": "No se confirmó la limpieza de la generación anterior",
			failure_load: "No se pudo cargar",
			failure_cleanup: "No se pudo limpiar",
			waitingReason_missing: "Aún no hay autorización guardada",
			waitingReason_expired: "La autorización venció",
			waitingReason_binding: "La autorización ya no coincide con la configuración",
			waitingReason_rejected: "Token rechazado",
			waitingReason_scope: "Falta el scope requerido",
			authPhase_starting: "Preparando la autorización",
			"authPhase_waiting-browser": "Esperando al navegador",
			authPhase_exchanging: "Canjeando el código por tokens",
			authPhase_committing: "Guardando la autorización",
			authPhase_authorized: "Autorizado",
			authPhase_cancelled: "Autorización cancelada",
			authPhase_failed: "Falló la autorización",
			oauthOpen: "Abrir página de autorización",
			oauthCancel: "Cancelar autorización",
			oauthAuthorize: "Autorizar",
			oauthReauthorize: "Volver a autorizar",
			oauthSignOut: "Cerrar sesión",
			oauthSignOutConfirm: "¿Eliminar la autorización local de OAuth? Puedes volver a autorizar más tarde."
		};
		//#endregion
		//#region src/client/locales-fr.ts
		/** French dictionary for the MCP management console. */
		const fr = {
			tab: "MCP",
			loading: "Lecture de l'état MCP…",
			error: "L'état MCP est temporairement indisponible.",
			retry: "Réessayer",
			empty: "Ce profil ne configure aucun serveur MCP (aucun serveur @deepseek-ai/dsh-mcp-manager, aucune ligne @deepseek-ai/dsh-mcp-client).",
			emptyManagerUnreadable: "Ce profil inclut un MCP manager, mais ce panneau ne peut pas lire son API de serveurs (version du manager incompatible) — utilisez les paramètres MCP de l'hôte ou mettez ce plugin à jour.",
			source: "Source",
			sourceManager: "MCP manager",
			sourceLoader: "ligne @deepseek-ai/dsh-mcp-client",
			sourceRegistry: "espace de noms d'outils (aucune ligne de configuration)",
			managerManaged: "Géré par @deepseek-ai/dsh-mcp-manager : les modifications de configuration passent par le chemin Settings officiel du manager.",
			addManagerServer: "Ajouter un serveur manager",
			addStandaloneServer: "Ajouter une ligne client autonome",
			disableServer: "Désactiver",
			enableServer: "Activer",
			managerRemoveConfirm: "Supprimer ce serveur du dictionnaire config.servers du manager ? Sa configuration est supprimée ; son autorisation OAuth n'est pas supprimée automatiquement.",
			restart: "Redémarrer",
			restartRunning: "Redémarrage…",
			restartFailed: "Échec du redémarrage : {message}",
			servers: "Serveurs",
			summary: "{total} serveurs : {connected} connectés, {errored} en erreur",
			filterServers: "Filtrer les serveurs",
			noMatch: "Aucun serveur ne correspond au filtre.",
			expandAll: "Tout développer",
			collapseAll: "Tout réduire",
			tools: "Outils",
			noTools: "Aucun outil enregistré",
			noLoadedTools: "{count} outils annoncés par le manager, mais aucun n'est encore chargé (on-demand).",
			advertisedTools: "Noms d’outils annoncés par la sonde du manager ({count})",
			contextCost: "Définitions d'outils chargées",
			contextCostValue: "environ {chars} caractères (environ {tokens} tokens)",
			status: "Statut",
			statusUnknown: "Inconnu",
			statusDisabled: "Désactivé",
			statusFailed: "Échec du montage",
			statusConnecting: "Connexion en cours",
			statusConnected: "Connecté",
			statusWaiting: "Attente de reconnexion",
			statusWaitingCredentials: "En attente d'identifiants",
			statusWaitingAuthorization: "En attente d'autorisation",
			statusConnectionFailed: "Échec de la connexion",
			statusExhausted: "Reconnexion abandonnée",
			statusDisposed: "Déchargé",
			reconnects: "Reconnexions",
			lastError: "Dernière erreur",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Configuré",
			removedRecord: "Supprimé (nettoyage incomplet)",
			failure: "Échec",
			waitingReason: "Motif d'attente",
			authorization: "Autorisation OAuth",
			retryIn: "Nouvelle tentative dans",
			attempt: "Tentative",
			lastEvent: "Dernier événement",
			history: "Historique d'état",
			historyCount: "{count} observations",
			filterTools: "Filtrer les outils",
			ms: "ms",
			derivedNote: "L'état de connexion et le nombre de reconnexions proviennent des événements amonts mcp/status ; sans données amont observées, les champs de connexion affichent « inconnu » et le reste provient de la configuration et du registre d'outils.",
			probes: "Sondes de connectivité",
			probeEmpty: "Aucune sonde pour l'instant. Lancez-en une avec l'outil mcp_probe.",
			probeRunning: "En cours",
			probeCompleted: "Terminée",
			probeFailed: "Échec",
			probeKilled: "Annulée",
			probeStopping: "Annulation en cours",
			probeUnknown: "Inconnu",
			probeNow: "Sonder",
			probeReachable: "Joignable",
			probeUnreachable: "Injoignable",
			probeFailedAction: "Échec de la sonde",
			patchHint: "Cette console écrit la couche patch du profil en AJOUTANT des opérations (le contenu existant n'est jamais réécrit) et sauvegarde le fichier avant chaque écriture.",
			openPatchFile: "Ouvrir le fichier de configuration MCP",
			probeAll: "Tout sonder",
			restartAll: "Redémarrer tous les serveurs du manager",
			restartAllConfirm: "Redémarrer tous les serveurs visibles gérés par le manager ? Leurs connexions et outils seront brièvement interrompus.",
			copyDiagnostics: "Copier le résumé de diagnostic",
			diagnosticsCopied: "Résumé de diagnostic copié (sans valeurs de configuration).",
			openPatchDone: "{file} ouvert.",
			openPatchFileFailed: "Échec de l'ouverture du fichier de configuration MCP : {message}",
			openPatchFileUnknown: "Aucun fichier de configuration MCP à ouvrir — ni la couche patch du profil ni la couche globale ($DSH_HOME/cordis.patch.yml) n'existent.",
			health: "Diagnostics de santé",
			healthSuggestions: "Suggestions d'auto-réparation",
			healthNone: "Aucun mode de défaillance connu détecté à partir des faits observables.",
			healthPending: "Code de sortie / fin de stderr : en attente du support amont (le client officiel n'expose pas encore de diagnostics de processus).",
			exitCode: "Code de sortie",
			stderrTail: "Fin de stderr",
			diag_commandNotFound: "La commande configurée est introuvable — installez le paquet ou corrigez le chemin de l'exécutable.",
			diag_commandSpawnFailed: "Le processus serveur n'a pas démarré ou s'est arrêté — vérifiez la ligne de commande, ses arguments et les journaux du serveur.",
			diag_connectionRefused: "Le serveur a refusé la connexion — démarrez le serveur ou vérifiez l'hôte/le port dans l'URL.",
			diag_connectionDropped: "La connexion s'est interrompue en cours de session — le serveur a peut-être planté ou redémarré.",
			diag_timeout: "Une requête a expiré — le serveur est peut-être surchargé ou l'URL est incorrecte. Ajustez toolCallTimeoutMs si les appels sont lents.",
			diag_dns: "Le nom d'hôte du serveur ne s'est pas résolu — vérifiez le nom DNS dans l'URL et le réseau.",
			diag_auth401: "Le serveur a rejeté les identifiants (HTTP 401) — vérifiez l'en-tête Authorization ou le token.",
			diag_auth403: "Le serveur a refusé l'accès (HTTP 403) — l'identifiant est valide mais ne dispose pas des permissions requises.",
			diag_path404: "Le chemin du point de terminaison a renvoyé 404 — vérifiez le chemin de l'URL (par ex. /mcp).",
			diag_rateLimit: "Le serveur a limité le débit du client — attendez ou réduisez la fréquence des reconnexions/requêtes.",
			diag_permission: "Une erreur de permission s'est produite — vérifiez les permissions de fichiers, l'accès PATH et le caractère exécutable de la commande.",
			diag_reconnectExhausted: "Le budget de reconnexion est épuisé et le client a abandonné — corrigez la cause racine, puis rechargez la ligne (l'interface web recharge à chaud les modifications de cordis.patch.yml) ou redémarrez.",
			diag_reconnectWaiting: "Le client attend avant de retenter une reconnexion — il réessaiera automatiquement ; corrigez la cause racine pour arrêter la boucle.",
			diag_reconnectDisabled: "La connexion est coupée et la reconnexion automatique est désactivée — corrigez la cause, puis redémarrez le serveur.",
			diag_waitingCredentials: "Une référence ${credential:…} n'a pas de valeur — ajoutez l'identifiant et le serveur réessaiera automatiquement.",
			diag_oauthMissing: "Ce serveur n'a aucune autorisation OAuth enregistrée — autorisez-le dans le flux de compte MCP.",
			diag_oauthExpired: "L'autorisation OAuth enregistrée a expiré et ne peut pas être renouvelée — autorisez le serveur à nouveau.",
			diag_oauthBinding: "L'autorisation OAuth enregistrée ne correspond plus à l'URL ou aux paramètres OAuth du serveur — autorisez-le à nouveau.",
			diag_oauthRejected: "Le serveur d'autorisation ou le serveur MCP a rejeté le token — autorisez-le à nouveau.",
			diag_oauthScope: "Le serveur exige une portée (scope) absente de l'autorisation enregistrée — autorisez-le à nouveau avec la portée demandée.",
			diag_cleanupFailed: "Le nettoyage de l'ancienne connexion ne s'est pas terminé — redémarrez l'hôte avant de réessayer.",
			diag_generationUnclosed: "La fermeture du transport ou le nettoyage local n'a pas été confirmé — redémarrez l'hôte avant de réessayer.",
			diag_entryFailed: "La ligne cordis n'a pas pu être montée — consultez les diagnostics du loader, puis corrigez la ligne et rechargez.",
			diagCodeFallback: "Suggestion",
			addServer: "Ajouter un serveur",
			editServer: "Modifier",
			removeServer: "Supprimer (désactiver)",
			removeConfirm: "Suppression = ajout d'une opération de surcharge `- id:` + `disabled: true` (le vocabulaire du patch ne comporte pas de remove). La ligne reste dans le fichier et peut être réactivée à tout moment.",
			editorTitleAdd: "Ajouter un serveur MCP",
			editorTitleEdit: "Modifier {name}",
			managerEditorTitleAdd: "Ajouter un serveur MCP manager",
			managerEditorTitleEdit: "Modifier le serveur MCP manager {name}",
			managerWriteHint: "L'enregistrement écrit via les opérations de chemin officielles de @deepseek-ai/dsh-settings dans le config.servers du manager, en conservant les autres serveurs et les entrées héritées. L'éditeur de configuration officiel gère la validation, le verrouillage et le retour arrière.",
			managerPreviewTarget: "Espace de noms Settings {namespace}, révision {revision}",
			previewManagerChange: "Prévisualiser la modification du manager",
			writeManager: "Écrire via Settings",
			managerWriteDone: "Paramètres du manager écrits ({namespace}).",
			serverNameRequired: "serverName est obligatoire.",
			commandRequired: "Un serveur stdio doit définir le champ command.",
			urlRequired: "Un serveur streamable-http nécessite une URL.",
			positiveInteger: "{field} doit être un entier positif.",
			oauthKeyRequired: "La credentialKey OAuth doit commencer par mcp-client/.",
			fieldServerName: "serverName (espace de noms)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (un argument par ligne)",
			fieldCwd: "cwd (facultatif)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (délai par appel)",
			fieldFailFast: "failOnStartupError (fait échouer le montage si le démarrage échoue)",
			fieldReconnectEnabled: "Reconnexion automatique",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (budget de démarrage)",
			fieldCloseTimeout: "closeTimeoutMs (budget de fermeture)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "Activer OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (facultatif)",
			fieldOAuthScope: "oauth.scope (facultatif)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (facultatif)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (facultatif)",
			fieldToolLoading: "toolLoading (politique de chargement des outils)",
			toolLoadingDefault: "valeur par défaut de l'hôte (eager)",
			toolLoadingEager: "eager (enregistre les outils au démarrage)",
			toolLoadingOnDemand: "on-demand (garde les outils hors des listes jusqu'à ce qu'un agent les charge)",
			fieldEnv: "env (variables d'environnement)",
			credentialTemplateHint: "Les valeurs peuvent utiliser ${credential:NAME} ; le manager les développe via le service credentials officiel. Les aperçus les masquent toujours.",
			credentialHelper: "Enregistrer un identifiant pour le modèle",
			credentialHelperHint: "Enregistré via le service credentials officiel. Après l'enregistrement, placez ${credential:REF} dans la valeur env/header ; le panneau n'affiche que la référence, jamais la valeur.",
			credentialRef: "Référence de l'identifiant (identifiant POSIX)",
			credentialValue: "Valeur de l'identifiant",
			storeCredential: "Enregistrer l'identifiant",
			credentialStored: "{ref} enregistré ; utilisez ${credential:{ref}} dans env/headers.",
			fieldHeaders: "headers (en-têtes de requête)",
			keyColumn: "Clé",
			valueColumn: "Valeur",
			unchanged: "(inchangé = conserver la valeur d'origine)",
			addRow: "Ajouter une ligne",
			removeRow: "Supprimer",
			save: "Enregistrer",
			cancel: "Annuler",
			previewPatch: "Générer le fragment de patch",
			copyPatch: "Copier le fragment",
			patchCopied: "Copié dans le presse-papiers.",
			copyFailed: "Échec de la copie (presse-papiers indisponible) : {message}",
			patchFor: "Sera ajouté à {file} :",
			patchFileUnknown: "Le chemin du patch de profil est inconnu (pas de baseUrl) — le fragment peut seulement être copié.",
			writeToProfile: "Écrire dans le profil",
			confirmWrite: "Confirmer l'écriture",
			writeRequiresConfirm: "Vérifiez le fragment ci-dessus avant d'écrire ; le serveur vérifie toujours le token à usage unique et sa barrière de consentement (ctx.approval lorsqu'un agent est actif, sinon allowUnattendedWrites).",
			writeDone: "Écrit dans {file} (sauvegarde : {backup}). L'interface web recharge à chaud cordis.patch.yml ; les autres interfaces nécessitent un redémarrage.",
			writeFailed: "Échec de l'écriture : {message}",
			previewStale: "Le formulaire a changé après l'aperçu : générez à nouveau le fragment avant d'écrire.",
			writeDisabled: "Les écritures sont désactivées par défaut (config.writeEnabled: false) — seul le fragment peut être copié ; activez les écritures explicitement avec writeEnabled: true.",
			approvalHarness: "Canal d'approbation : ctx.approval",
			approvalUnattended: "Canal d'approbation : écriture sans surveillance (allowUnattendedWrites)",
			trial: "Console d'essai des outils",
			trialHint: "Les appels passent par le pipeline d'outils officiel (la politique de permissions et l'approbation restent appliquées) ; les résultats ne s'affichent qu'ici et n'entrent jamais dans le contexte du modèle.",
			trialServer: "Serveur",
			trialTool: "Outil",
			trialArgs: "Arguments (JSON)",
			trialRun: "Appeler",
			trialRunning: "Appel en cours…",
			trialResult: "Résultat (JSON canonique et rendu)",
			trialDuration: "{ms} ms",
			trialHistory: "Appels d’essai récents ({count})",
			trialTruncated: "Le résultat dépasse la limite d'affichage et a été tronqué.",
			trialApprovalNote: "Les appels avec approbation nécessitent que la session en cours soit dans un tour ouvert ; sinon, ils sont refusés (fail-closed).",
			trialDisabled: "La console d'essai est désactivée (config.trialEnabled: false).",
			trialNoTools: "Ce serveur n'a aucun outil enregistré — il est peut-être déconnecté ou sa synchronisation a échoué.",
			trialNotLoaded: "Le manager annonce {count} outils, mais aucun n'est encore chargé (on-demand). Chargez-les dans une session d'agent avant de procéder à l'essai.",
			trialSchema: "Schéma d'entrée",
			trialOutputSchema: "Schéma de sortie",
			trialSchemaHint: "schéma en lecture seule issu de la définition officielle de l'outil",
			trialExample: "Remplir des arguments d'exemple",
			trialArgsInvalid: "Les arguments doivent être un JSON valide.",
			capabilities: "Capacités",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "En attente du support amont — le client officiel ne prend pas encore en charge cette capacité (les modèles de prompts et les abonnements aux ressources restent différés).",
			resources: "Ressources (parcours en lecture seule)",
			resourceHint: "Parcours en lecture seule via les outils officiels list_mcp_resources / list_mcp_resource_templates / read_mcp_resource ; les résultats ne s'affichent qu'ici et n'entrent jamais dans le contexte du modèle.",
			resourceList: "Lister",
			resourceTemplates: "Modèles",
			resourceRead: "Lire",
			resourceUri: "URI de la ressource",
			resourceEmpty: "Aucune entrée de ressource renvoyée (ou ce serveur n'en expose aucune).",
			"failure_gave-up": "Budget de reconnexion épuisé",
			"failure_reconnect-disabled": "Reconnexion automatique désactivée",
			"failure_unclosed-generation": "Nettoyage de la génération précédente non confirmé",
			failure_load: "Échec du chargement",
			failure_cleanup: "Échec du nettoyage",
			waitingReason_missing: "Aucune autorisation enregistrée",
			waitingReason_expired: "Autorisation expirée",
			waitingReason_binding: "L'autorisation ne correspond plus à la configuration",
			waitingReason_rejected: "Token rejeté",
			waitingReason_scope: "Portée requise manquante",
			authPhase_starting: "Préparation de l'autorisation",
			"authPhase_waiting-browser": "En attente du navigateur",
			authPhase_exchanging: "Échange du code contre des tokens",
			authPhase_committing: "Enregistrement de l'autorisation",
			authPhase_authorized: "Autorisé",
			authPhase_cancelled: "Autorisation annulée",
			authPhase_failed: "Échec de l'autorisation",
			oauthOpen: "Ouvrir la page d'autorisation",
			oauthCancel: "Annuler l'autorisation",
			oauthAuthorize: "Autoriser",
			oauthReauthorize: "Réautoriser",
			oauthSignOut: "Se déconnecter",
			oauthSignOutConfirm: "Supprimer l'autorisation OAuth locale ? Vous pourrez l'autoriser à nouveau plus tard."
		};
		//#endregion
		//#region src/client/locales-de.ts
		/** German dictionary for the MCP management console. */
		const de = {
			tab: "MCP",
			loading: "MCP-Status wird gelesen…",
			error: "Der MCP-Status ist vorübergehend nicht verfügbar.",
			retry: "Wiederholen",
			empty: "Dieses Profil konfiguriert keine MCP-Server (weder @deepseek-ai/dsh-mcp-manager-Server noch @deepseek-ai/dsh-mcp-client-Zeilen).",
			emptyManagerUnreadable: "Dieses Profil bindet einen MCP-Manager ein, aber dieses Panel kann seine Server-API nicht lesen (inkompatible Manager-Version) – nutzen Sie die MCP-Einstellungen des Hosts oder aktualisieren Sie dieses Plugin.",
			source: "Quelle",
			sourceManager: "MCP-Manager",
			sourceLoader: "@deepseek-ai/dsh-mcp-client-Zeile",
			sourceRegistry: "Tool-Namespace (keine Konfigurationszeile)",
			managerManaged: "Verwaltet von @deepseek-ai/dsh-mcp-manager: Konfigurationsänderungen laufen über den offiziellen Settings-Pfad des Managers.",
			addManagerServer: "Manager-Server hinzufügen",
			addStandaloneServer: "Eigenständige Client-Zeile hinzufügen",
			disableServer: "Deaktivieren",
			enableServer: "Aktivieren",
			managerRemoveConfirm: "Diesen Server aus dem config.servers-Dictionary des Managers entfernen? Seine Konfiguration wird entfernt; die OAuth-Berechtigung wird nicht automatisch gelöscht.",
			restart: "Neu starten",
			restartRunning: "Wird neu gestartet…",
			restartFailed: "Neustart fehlgeschlagen: {message}",
			servers: "Server",
			summary: "{total} Server: {connected} verbunden, {errored} mit Fehlern",
			filterServers: "Server filtern",
			noMatch: "Keine Server entsprechen dem Filter.",
			expandAll: "Alle ausklappen",
			collapseAll: "Alle einklappen",
			tools: "Tools",
			noTools: "Keine Tools registriert",
			noLoadedTools: "Der Manager meldet {count} Tools, aber noch keines ist geladen (on-demand).",
			advertisedTools: "Vom Manager-Probe gemeldete Werkzeugnamen ({count})",
			contextCost: "Geladene Tool-Definitionen",
			contextCostValue: "etwa {chars} Zeichen (grob {tokens} Tokens)",
			status: "Status",
			statusUnknown: "Unbekannt",
			statusDisabled: "Deaktiviert",
			statusFailed: "Einbindung fehlgeschlagen",
			statusConnecting: "Verbindet",
			statusConnected: "Verbunden",
			statusWaiting: "Wartet auf Wiederverbindung",
			statusWaitingCredentials: "Wartet auf Anmeldedaten",
			statusWaitingAuthorization: "Wartet auf Autorisierung",
			statusConnectionFailed: "Verbindung fehlgeschlagen",
			statusExhausted: "Wiederverbindung aufgegeben",
			statusDisposed: "Freigegeben",
			reconnects: "Wiederverbindungen",
			lastError: "Letzter Fehler",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Konfiguriert",
			removedRecord: "Entfernt (Bereinigung unvollständig)",
			failure: "Fehler",
			waitingReason: "Wartegrund",
			authorization: "OAuth-Autorisierung",
			retryIn: "Wiederholung in",
			attempt: "Versuch",
			lastEvent: "Letztes Ereignis",
			history: "Statusverlauf",
			historyCount: "{count} Beobachtungen",
			filterTools: "Tools filtern",
			ms: "ms",
			derivedNote: "Verbindungsstatus und Wiederverbindungszähler stammen aus der Upstream-Schnittstelle mcp/status; ohne beobachtete Upstream-Daten lauten die Verbindungsfelder „Unbekannt“, und alles Übrige sind Fakten aus Konfiguration und Tool-Registry.",
			probes: "Konnektivitätsprüfungen",
			probeEmpty: "Noch keine Prüfungen. Starten Sie eine mit dem Tool mcp_probe.",
			probeRunning: "Läuft",
			probeCompleted: "Abgeschlossen",
			probeFailed: "Fehlgeschlagen",
			probeKilled: "Abgebrochen",
			probeStopping: "Wird abgebrochen",
			probeUnknown: "Unbekannt",
			probeNow: "Prüfen",
			probeReachable: "Erreichbar",
			probeUnreachable: "Nicht erreichbar",
			probeFailedAction: "Prüfung fehlgeschlagen",
			patchHint: "Diese Konsole schreibt in die Patch-Schicht des Profils, indem sie Operationen anhängt (vorhandene Inhalte werden niemals neu geschrieben), und sichert die Datei vor jedem Schreibvorgang.",
			openPatchFile: "MCP-Konfigurationsdatei öffnen",
			probeAll: "Alle prüfen",
			restartAll: "Alle Manager-Server neu starten",
			restartAllConfirm: "Alle sichtbaren Server im Besitz des Managers neu starten? Ihre Verbindungen und Tools werden kurz unterbrochen.",
			copyDiagnostics: "Diagnose kopieren",
			diagnosticsCopied: "Diagnoseübersicht kopiert (ohne Konfigurationswerte).",
			openPatchDone: "{file} wurde geöffnet.",
			openPatchFileFailed: "MCP-Konfigurationsdatei konnte nicht geöffnet werden: {message}",
			openPatchFileUnknown: "Keine MCP-Konfigurationsdatei zum Öffnen – weder die Patch-Schicht des Profils noch die globale Schicht ($DSH_HOME/cordis.patch.yml) existiert.",
			health: "Zustandsdiagnose",
			healthSuggestions: "Empfehlungen zur Selbstbehebung",
			healthNone: "Anhand der beobachtbaren Fakten wurde kein bekanntes Fehlermuster erkannt.",
			healthPending: "Exit-Code / stderr-Ende: wartet auf Upstream-Unterstützung (der offizielle Client gibt Prozessdiagnosen noch nicht frei).",
			exitCode: "Exit-Code",
			stderrTail: "stderr-Ende",
			diag_commandNotFound: "Der konfigurierte Befehl wurde nicht gefunden – installieren Sie das Paket oder korrigieren Sie den Pfad zur ausführbaren Datei.",
			diag_commandSpawnFailed: "Der Serverprozess konnte nicht gestartet werden oder wurde beendet – prüfen Sie die Befehlszeile, ihre Argumente und die Logs des Servers.",
			diag_connectionRefused: "Der Server hat die Verbindung abgelehnt – starten Sie den Server oder prüfen Sie Host/Port in der URL.",
			diag_connectionDropped: "Die Verbindung brach mittendrin ab – der Server ist möglicherweise abgestürzt oder neu gestartet.",
			diag_timeout: "Eine Anfrage hat das Zeitlimit überschritten – der Server ist möglicherweise überlastet oder die URL ist falsch. Prüfen Sie toolCallTimeoutMs, wenn Aufrufe langsam sind.",
			diag_dns: "Der Hostname des Servers konnte nicht aufgelöst werden – prüfen Sie den DNS-Namen in der URL und das Netzwerk.",
			diag_auth401: "Der Server hat die Anmeldedaten abgelehnt (HTTP 401) – prüfen Sie den Authorization-Header oder das Token.",
			diag_auth403: "Der Server hat den Zugriff verweigert (HTTP 403) – die Anmeldedaten sind gültig, aber die Berechtigung fehlt.",
			diag_path404: "Der Endpunktpfad lieferte 404 – prüfen Sie den URL-Pfad (z. B. /mcp).",
			diag_rateLimit: "Der Server hat die Anfragen des Clients gedrosselt – warten Sie oder verringern Sie die Rate für Wiederverbindungen und Anfragen.",
			diag_permission: "Ein Berechtigungsfehler ist aufgetreten – prüfen Sie Dateiberechtigungen, den PATH-Zugriff und ob der Befehl ausführbar ist.",
			diag_reconnectExhausted: "Das Wiederverbindungsbudget ist erschöpft und der Client hat aufgegeben – beheben Sie die Ursache und laden Sie dann die Zeile neu (die Web-Oberfläche lädt Änderungen an cordis.patch.yml per Hot-Reload) oder starten Sie neu.",
			diag_reconnectWaiting: "Der Client wartet beim Wiederverbindungs-Backoff – er versucht es automatisch erneut; beheben Sie die Ursache, um den Zyklus zu beenden.",
			diag_reconnectDisabled: "Die Verbindung ist getrennt und die automatische Wiederverbindung ist deaktiviert – beheben Sie die Ursache und starten Sie den Server dann neu.",
			diag_waitingCredentials: "Eine Referenz ${credential:…} hat keinen Wert – ergänzen Sie die Anmeldedaten, dann versucht der Server es automatisch erneut.",
			diag_oauthMissing: "Für diesen Server ist keine OAuth-Berechtigung gespeichert – autorisieren Sie ihn im MCP-Kontoablauf.",
			diag_oauthExpired: "Die gespeicherte OAuth-Berechtigung ist abgelaufen und kann nicht erneuert werden – autorisieren Sie den Server erneut.",
			diag_oauthBinding: "Die gespeicherte OAuth-Berechtigung passt nicht mehr zur Server-URL oder den OAuth-Einstellungen – autorisieren Sie den Server erneut.",
			diag_oauthRejected: "Der Autorisierungsserver oder MCP-Server hat das Token abgelehnt – autorisieren Sie erneut.",
			diag_oauthScope: "Der Server verlangt einen Scope, der der gespeicherten Berechtigung fehlt – autorisieren Sie erneut mit dem angeforderten Scope.",
			diag_cleanupFailed: "Die Bereinigung der alten Verbindung wurde nicht abgeschlossen – starten Sie den Host neu und versuchen Sie es dann erneut.",
			diag_generationUnclosed: "Der Transportabschluss oder die lokale Bereinigung wurde nicht bestätigt – starten Sie den Host neu und versuchen Sie es dann erneut.",
			diag_entryFailed: "Die Cordis-Zeile konnte nicht eingebunden werden – lesen Sie die Loader-Diagnose, beheben Sie die Zeile und laden Sie neu.",
			diagCodeFallback: "Empfehlung",
			addServer: "Server hinzufügen",
			editServer: "Bearbeiten",
			removeServer: "Entfernen (deaktivieren)",
			removeConfirm: "Entfernen = Anhängen der Override-Operation `- id:` + `disabled: true` (das Patch-Vokabular kennt kein `remove`). Die Zeile bleibt in der Datei und kann jederzeit wieder aktiviert werden.",
			editorTitleAdd: "MCP-Server hinzufügen",
			editorTitleEdit: "{name} bearbeiten",
			managerEditorTitleAdd: "MCP-Manager-Server hinzufügen",
			managerEditorTitleEdit: "MCP-Manager-Server {name} bearbeiten",
			managerWriteHint: "Beim Speichern wird über die Pfadoperationen des offiziellen @deepseek-ai/dsh-settings in die config.servers des Managers geschrieben; andere Server und geerbte Einträge bleiben erhalten. Validierung, Sperren und Rollback übernimmt der offizielle Konfigurationseditor.",
			managerPreviewTarget: "Settings-Namespace {namespace}, Revision {revision}",
			previewManagerChange: "Manager-Änderung überprüfen",
			writeManager: "Über Settings schreiben",
			managerWriteDone: "Manager-Einstellungen geschrieben ({namespace}).",
			serverNameRequired: "serverName ist erforderlich.",
			commandRequired: "Ein stdio-Server benötigt einen Befehl.",
			urlRequired: "Ein streamable-http-Server benötigt eine URL.",
			positiveInteger: "{field} muss eine positive ganze Zahl sein.",
			oauthKeyRequired: "oauth.credentialKey muss mit mcp-client/ beginnen.",
			fieldServerName: "serverName (Namespace)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (ein Argument pro Zeile)",
			fieldCwd: "cwd (optional)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (Zeitlimit pro Aufruf)",
			fieldFailFast: "failOnStartupError (Startfehler lassen die Einbindung fehlschlagen)",
			fieldReconnectEnabled: "Automatische Wiederverbindung",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (Startbudget)",
			fieldCloseTimeout: "closeTimeoutMs (Bereinigungsbudget)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "OAuth aktivieren",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (optional)",
			fieldOAuthScope: "oauth.scope (optional)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (optional)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (optional)",
			fieldToolLoading: "toolLoading (Tool-Ladestrategie)",
			toolLoadingDefault: "Host-Standard (eager)",
			toolLoadingEager: "eager (Tools beim Start registrieren)",
			toolLoadingOnDemand: "on-demand (Tools bleiben aus Listen, bis ein Agent sie lädt)",
			fieldEnv: "env (Umgebungsvariablen)",
			credentialTemplateHint: "Werte können ${credential:NAME} verwenden; der Manager löst sie über den offiziellen Credentials-Dienst auf. Vorschauen maskieren sie stets.",
			credentialHelper: "Anmeldedaten für eine Vorlage speichern",
			credentialHelperHint: "Wird über den offiziellen Credentials-Dienst gespeichert. Nach dem Speichern tragen Sie ${credential:REF} als env/Header-Wert ein; das Panel zeigt nur die Referenz, nie den Wert.",
			credentialRef: "Referenzname der Anmeldedaten (POSIX-Bezeichner)",
			credentialValue: "Wert der Anmeldedaten",
			storeCredential: "Anmeldedaten speichern",
			credentialStored: "{ref} gespeichert; verwenden Sie ${credential:{ref}} in env/headers.",
			fieldHeaders: "headers (Anfrage-Header)",
			keyColumn: "Schlüssel",
			valueColumn: "Wert",
			unchanged: "(unverändert = ursprünglichen Wert behalten)",
			addRow: "Zeile hinzufügen",
			removeRow: "Entfernen",
			save: "Speichern",
			cancel: "Abbrechen",
			previewPatch: "Patch-Fragment erzeugen",
			copyPatch: "Fragment kopieren",
			patchCopied: "In die Zwischenablage kopiert.",
			copyFailed: "Kopieren fehlgeschlagen (Zwischenablage nicht verfügbar): {message}",
			patchFor: "Wird an {file} angehängt:",
			patchFileUnknown: "Der Pfad zur Profil-Patch-Datei ist unbekannt (keine baseUrl) – das Fragment kann nur kopiert werden.",
			writeToProfile: "Ins Profil schreiben",
			confirmWrite: "Schreiben bestätigen",
			writeRequiresConfirm: "Prüfen Sie das Fragment oben vor dem Schreiben; der Server prüft weiterhin das Einmal-Token und sein Consent-Gate (ctx.approval bei laufendem Agenten, sonst allowUnattendedWrites).",
			writeDone: "{file} geschrieben (Backup: {backup}). Die Web-Oberfläche lädt Änderungen an cordis.patch.yml per Hot-Reload; andere Oberflächen müssen neu gestartet werden.",
			writeFailed: "Schreiben fehlgeschlagen: {message}",
			previewStale: "Das Formular wurde nach der Vorschau geändert: Erzeugen Sie das Fragment vor dem Schreiben erneut.",
			writeDisabled: "Schreibvorgänge sind standardmäßig deaktiviert (config.writeEnabled: false) – das Fragment kann nur kopiert werden; aktivieren Sie Schreibvorgänge explizit mit writeEnabled: true.",
			approvalHarness: "Genehmigungskanal: ctx.approval",
			approvalUnattended: "Genehmigungskanal: unbeaufsichtigter Schreibvorgang (allowUnattendedWrites)",
			trial: "Tool-Testkonsole",
			trialHint: "Aufrufe laufen über die offizielle Tool-Pipeline (Berechtigungsrichtlinie und Genehmigung bleiben aktiv); Ergebnisse werden nur hier angezeigt und gelangen nie in den Modellkontext.",
			trialServer: "Server",
			trialTool: "Tool",
			trialArgs: "Argumente (JSON)",
			trialRun: "Aufrufen",
			trialRunning: "Wird aufgerufen…",
			trialResult: "Ergebnis (kanonisches JSON und Render)",
			trialDuration: "{ms} ms",
			trialHistory: "Letzte Testaufrufe ({count})",
			trialTruncated: "Das Ergebnis hat die Anzeigegrenze überschritten und wurde gekürzt.",
			trialApprovalNote: "Genehmigungspflichtige Aufrufe erfordern, dass die aktuelle Sitzung in einem offenen Turn liegt; andernfalls wird der Aufruf fail-closed abgelehnt.",
			trialDisabled: "Die Testkonsole ist deaktiviert (config.trialEnabled: false).",
			trialNoTools: "Dieser Server hat keine registrierten Tools – er ist möglicherweise nicht verbunden oder seine Synchronisierung ist fehlgeschlagen.",
			trialNotLoaded: "Der Manager meldet {count} Tools, aber noch keines ist geladen (on-demand). Laden Sie sie in einer Agentensitzung, bevor Sie sie testweise aufrufen.",
			trialSchema: "Eingabe-Schema",
			trialOutputSchema: "Ausgabeschema",
			trialSchemaHint: "schreibgeschütztes Schema aus der offiziellen Tool-Definition",
			trialExample: "Beispielargumente einfügen",
			trialArgsInvalid: "Argumente müssen gültiges JSON sein.",
			capabilities: "Fähigkeiten",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "Wartet auf Upstream-Unterstützung – der offizielle Client bindet diese Fähigkeit noch nicht an (Prompt-Vorlagen und Resource-Abonnements stehen noch aus).",
			resources: "Resources (schreibgeschützte Ansicht)",
			resourceHint: "Schreibgeschützte Ansicht über die offiziellen Tools list_mcp_resources / list_mcp_resource_templates / read_mcp_resource; Ergebnisse werden nur hier angezeigt und gelangen nie in den Modellkontext.",
			resourceList: "Auflisten",
			resourceTemplates: "Vorlagen",
			resourceRead: "Lesen",
			resourceUri: "Resource-URI",
			resourceEmpty: "Keine Resource-Einträge zurückgegeben (oder dieser Server stellt keine bereit).",
			"failure_gave-up": "Wiederverbindungsbudget erschöpft",
			"failure_reconnect-disabled": "Automatische Wiederverbindung ist deaktiviert",
			"failure_unclosed-generation": "Bereinigung der vorherigen Generation nicht bestätigt",
			failure_load: "Laden fehlgeschlagen",
			failure_cleanup: "Bereinigung fehlgeschlagen",
			waitingReason_missing: "Keine gespeicherte Autorisierung",
			waitingReason_expired: "Autorisierung abgelaufen",
			waitingReason_binding: "Autorisierung passt nicht mehr zur Konfiguration",
			waitingReason_rejected: "Token abgelehnt",
			waitingReason_scope: "Erforderlicher Scope fehlt",
			authPhase_starting: "Autorisierung wird vorbereitet",
			"authPhase_waiting-browser": "Warten auf den Browser",
			authPhase_exchanging: "Code wird gegen Tokens getauscht",
			authPhase_committing: "Autorisierung wird gespeichert",
			authPhase_authorized: "Autorisiert",
			authPhase_cancelled: "Autorisierung abgebrochen",
			authPhase_failed: "Autorisierung fehlgeschlagen",
			oauthOpen: "Autorisierungsseite öffnen",
			oauthCancel: "Autorisierung abbrechen",
			oauthAuthorize: "Autorisieren",
			oauthReauthorize: "Erneut autorisieren",
			oauthSignOut: "Abmelden",
			oauthSignOutConfirm: "Lokale OAuth-Berechtigung löschen? Sie können den Server später erneut autorisieren."
		};
		//#endregion
		//#region src/client/locales-ru.ts
		/** Russian dictionary for the MCP management console. */
		const ru = {
			tab: "MCP",
			loading: "Чтение состояния MCP…",
			error: "Состояние MCP временно недоступно.",
			retry: "Повторить",
			empty: "В этом профиле не настроено ни одного MCP-сервера (нет ни серверов @deepseek-ai/dsh-mcp-manager, ни строк @deepseek-ai/dsh-mcp-client).",
			emptyManagerUnreadable: "В этом профиле используется MCP manager, но панель не может прочитать его server API (несовместимая версия manager) — воспользуйтесь настройками MCP в хосте или обновите плагин.",
			source: "Источник",
			sourceManager: "MCP manager",
			sourceLoader: "строка @deepseek-ai/dsh-mcp-client",
			sourceRegistry: "пространство имён инструментов (без строки конфигурации)",
			managerManaged: "Управляется через @deepseek-ai/dsh-mcp-manager: изменения конфигурации проходят через официальный путь Settings менеджера.",
			addManagerServer: "Добавить сервер manager",
			addStandaloneServer: "Добавить отдельную строку client",
			disableServer: "Отключить",
			enableServer: "Включить",
			managerRemoveConfirm: "Удалить этот сервер из словаря config.servers менеджера? Его конфигурация будет удалена, но OAuth-разрешение автоматически не удаляется.",
			restart: "Перезапустить",
			restartRunning: "Перезапуск…",
			restartFailed: "Не удалось перезапустить: {message}",
			servers: "Серверы",
			summary: "Всего серверов: {total}, подключено: {connected}, с ошибками: {errored}",
			filterServers: "Фильтр серверов",
			noMatch: "Нет серверов, подходящих под фильтр.",
			expandAll: "Развернуть все",
			collapseAll: "Свернуть все",
			tools: "Инструменты",
			noTools: "Инструменты не зарегистрированы",
			noLoadedTools: "manager сообщает о {count} инструментах, но ни один ещё не загружен (on-demand).",
			advertisedTools: "Имена инструментов из пробы менеджера ({count})",
			contextCost: "Загруженные определения инструментов",
			contextCostValue: "около {chars} символов (примерно {tokens} токенов)",
			status: "Статус",
			statusUnknown: "Неизвестно",
			statusDisabled: "Отключён",
			statusFailed: "Ошибка монтирования",
			statusConnecting: "Подключение",
			statusConnected: "Подключён",
			statusWaiting: "Ожидание переподключения",
			statusWaitingCredentials: "Ожидание учётных данных",
			statusWaitingAuthorization: "Ожидание авторизации",
			statusConnectionFailed: "Не удалось подключиться",
			statusExhausted: "Переподключение прекращено",
			statusDisposed: "Размонтирован",
			reconnects: "Переподключения",
			lastError: "Последняя ошибка",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Настроен",
			removedRecord: "Удалён (очистка не завершена)",
			failure: "Причина сбоя",
			waitingReason: "Причина ожидания",
			authorization: "Авторизация OAuth",
			retryIn: "Повтор через",
			attempt: "Попытка",
			lastEvent: "Последнее событие",
			history: "История статусов",
			historyCount: "Наблюдений: {count}",
			filterTools: "Фильтр инструментов",
			ms: "мс",
			derivedNote: "Статус соединения и счётчики переподключений берутся из вышестоящего события mcp/status; если наблюдений нет, поля соединения показывают «неизвестно», а остальное — факты конфигурации и реестра инструментов.",
			probes: "Проверки доступности",
			probeEmpty: "Проверок пока нет. Запустите одну с помощью инструмента mcp_probe.",
			probeRunning: "Выполняется",
			probeCompleted: "Завершена",
			probeFailed: "Ошибка",
			probeKilled: "Прервана",
			probeStopping: "Остановка…",
			probeUnknown: "Неизвестно",
			probeNow: "Проверить",
			probeReachable: "Доступен",
			probeUnreachable: "Недоступен",
			probeFailedAction: "Проверка не удалась",
			patchHint: "Консоль записывает слой patch профиля, только ДОБАВЛЯЯ операции (существующее содержимое никогда не переписывается), и перед каждой записью делает резервную копию файла.",
			openPatchFile: "Открыть файл конфигурации MCP",
			probeAll: "Проверить все",
			restartAll: "Перезапустить все серверы manager",
			restartAllConfirm: "Перезапустить все видимые серверы, управляемые manager? Их соединения и инструменты ненадолго пропадут.",
			copyDiagnostics: "Копировать диагностику",
			diagnosticsCopied: "Сводка диагностики скопирована (без значений конфигурации).",
			openPatchDone: "Открыт {file}.",
			openPatchFileFailed: "Не удалось открыть файл конфигурации MCP: {message}",
			openPatchFileUnknown: "Нет файла конфигурации MCP для открытия — отсутствуют и слой patch профиля, и глобальный слой ($DSH_HOME/cordis.patch.yml).",
			health: "Диагностика состояния",
			healthSuggestions: "Рекомендации по самовосстановлению",
			healthNone: "По наблюдаемым фактам известных шаблонов сбоев не выявлено.",
			healthPending: "Код выхода / хвост stderr: ожидается поддержка (официальный client пока не раскрывает диагностику процесса).",
			exitCode: "Код выхода",
			stderrTail: "Хвост stderr",
			diag_commandNotFound: "Настроенная команда не найдена — установите соответствующий пакет или исправьте путь к исполняемому файлу.",
			diag_commandSpawnFailed: "Процесс сервера не запустился или завершился — проверьте командную строку, аргументы и собственные логи сервера.",
			diag_connectionRefused: "Сервер отклонил соединение — сначала запустите сервер или проверьте хост/порт в URL.",
			diag_connectionDropped: "Соединение разорвалось в процессе работы — сервер мог упасть или перезапуститься.",
			diag_timeout: "Запрос превысил время ожидания — сервер может быть перегружен или URL неверен; при медленных вызовах настройте toolCallTimeoutMs.",
			diag_dns: "Имя хоста сервера не разрешается — проверьте домен в URL и сеть.",
			diag_auth401: "Сервер отклонил учётные данные (HTTP 401) — проверьте заголовок Authorization или токен.",
			diag_auth403: "Сервер запретил доступ (HTTP 403) — учётные данные действительны, но не хватает прав.",
			diag_path404: "Путь конечной точки вернул 404 — проверьте путь в URL (например, /mcp).",
			diag_rateLimit: "Сервер ограничил частоту запросов — подождите или снизьте частоту переподключений/запросов.",
			diag_permission: "Ошибка прав доступа — проверьте права на файлы, доступ к PATH и исполняемость команды.",
			diag_reconnectExhausted: "Бюджет переподключений исчерпан, client сдался — сначала устраните первопричину, затем перезагрузите строку (веб-панель горячо перезагружает cordis.patch.yml) или перезапустите систему.",
			diag_reconnectWaiting: "Client находится в режиме ожидания переподключения с задержкой — повторит автоматически; устраните причину, чтобы остановить цикл.",
			diag_reconnectDisabled: "Соединение разорвано и автоматическое переподключение отключено — устраните причину и перезапустите сервер.",
			diag_waitingCredentials: "У ссылки ${credential:…} нет значения — добавьте учётные данные, и сервер автоматически повторит попытку.",
			diag_oauthMissing: "Для этого сервера не сохранено OAuth-разрешение — авторизуйте его в потоке учётной записи MCP.",
			diag_oauthExpired: "Сохранённое OAuth-разрешение истекло и не может обновиться — авторизуйте сервер заново.",
			diag_oauthBinding: "Сохранённое OAuth-разрешение больше не соответствует URL сервера или настройкам OAuth — авторизуйте его заново.",
			diag_oauthRejected: "Сервер авторизации или MCP-сервер отклонил токен — авторизуйте заново.",
			diag_oauthScope: "Сервер требует scope, отсутствующий в сохранённом разрешении — авторизуйте заново с запрошенным scope.",
			diag_cleanupFailed: "Очистка старого соединения не завершена — сначала перезапустите Host, затем повторите попытку.",
			diag_generationUnclosed: "Закрытие транспорта или локальная очистка не подтверждены — сначала перезапустите Host, затем повторите попытку.",
			diag_entryFailed: "Строка cordis не смонтировалась — посмотрите диагностику loader, исправьте строку и перезагрузите.",
			diagCodeFallback: "Рекомендация",
			addServer: "Добавить сервер",
			editServer: "Изменить",
			removeServer: "Удалить (отключить)",
			removeConfirm: "Удаление = добавление операции переопределения `- id:` + `disabled: true` (в словаре patch нет remove). Строка остаётся в файле, её можно включить снова в любой момент.",
			editorTitleAdd: "Добавить MCP-сервер",
			editorTitleEdit: "Изменить {name}",
			managerEditorTitleAdd: "Добавить сервер MCP manager",
			managerEditorTitleEdit: "Изменить сервер MCP manager {name}",
			managerWriteHint: "Сохранение выполняется официальными операциями пути @deepseek-ai/dsh-settings в config.servers менеджера с сохранением остальных серверов и унаследованных записей. Официальный редактор конфигурации отвечает за проверку, блокировку и откат.",
			managerPreviewTarget: "Пространство имён Settings {namespace}, ревизия {revision}",
			previewManagerChange: "Просмотреть изменение manager",
			writeManager: "Записать через Settings",
			managerWriteDone: "Настройки manager записаны ({namespace}).",
			serverNameRequired: "serverName обязателен.",
			commandRequired: "Для stdio-сервера нужна команда (command).",
			urlRequired: "Для streamable-http сервера нужен URL.",
			positiveInteger: "{field} должно быть положительным целым числом.",
			oauthKeyRequired: "OAuth credentialKey должен начинаться с mcp-client/.",
			fieldServerName: "serverName (пространство имён)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (по одному аргументу в строке)",
			fieldCwd: "cwd (необязательно)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (таймаут на вызов)",
			fieldFailFast: "failOnStartupError (сбой запуска ведёт к сбою монтирования)",
			fieldReconnectEnabled: "Автопереподключение",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (бюджет запуска)",
			fieldCloseTimeout: "closeTimeoutMs (бюджет закрытия)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "Включить OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (необязательно)",
			fieldOAuthScope: "oauth.scope (необязательно)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (необязательно)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (необязательно)",
			fieldToolLoading: "toolLoading (режим загрузки инструментов)",
			toolLoadingDefault: "по умолчанию хоста (eager)",
			toolLoadingEager: "eager (регистрировать инструменты при запуске)",
			toolLoadingOnDemand: "on-demand (загружать по требованию; инструменты не попадают в списки, пока агент их не загрузит)",
			fieldEnv: "env (переменные окружения)",
			credentialTemplateHint: "В значениях можно использовать ${credential:NAME}; manager раскрывает их через официальный сервис credentials. В предпросмотре они всегда маскируются.",
			credentialHelper: "Сохранить учётные данные для шаблона",
			credentialHelperHint: "Сохраняется через официальный сервис credentials. После сохранения укажите ${credential:REF} в значении env/заголовка; панель показывает только ссылку, но не значение.",
			credentialRef: "Имя ссылки на учётные данные (идентификатор POSIX)",
			credentialValue: "Значение учётных данных",
			storeCredential: "Сохранить учётные данные",
			credentialStored: "Сохранено {ref}; используйте ${credential:{ref}} в env/headers.",
			fieldHeaders: "headers (заголовки запроса)",
			keyColumn: "Ключ",
			valueColumn: "Значение",
			unchanged: "(без изменений = сохранить исходное значение)",
			addRow: "Добавить строку",
			removeRow: "Удалить",
			save: "Сохранить",
			cancel: "Отмена",
			previewPatch: "Создать фрагмент patch",
			copyPatch: "Копировать фрагмент",
			patchCopied: "Скопировано в буфер обмена.",
			copyFailed: "Не удалось скопировать (буфер обмена недоступен): {message}",
			patchFor: "Будет добавлено в {file}:",
			patchFileUnknown: "Не удалось определить путь к patch-файлу профиля (нет baseUrl) — можно только скопировать фрагмент.",
			writeToProfile: "Записать в профиль",
			confirmWrite: "Подтвердить запись",
			writeRequiresConfirm: "Проверьте фрагмент выше перед записью; сервер всё равно проверит одноразовый токен и consent gate (при работающем агенте — ctx.approval, иначе требуется allowUnattendedWrites).",
			writeDone: "Записано в {file} (резервная копия: {backup}). Веб-панель горячо перезагружает cordis.patch.yml; остальным панелям нужен перезапуск.",
			writeFailed: "Не удалось записать: {message}",
			previewStale: "Форма изменилась после предпросмотра: создайте фрагмент заново перед записью.",
			writeDisabled: "Запись по умолчанию отключена (config.writeEnabled: false) — можно только скопировать фрагмент; для записи явно включите writeEnabled: true.",
			approvalHarness: "Канал подтверждения: ctx.approval",
			approvalUnattended: "Канал подтверждения: запись без подтверждения (allowUnattendedWrites)",
			trial: "Пробная консоль инструментов",
			trialHint: "Вызовы идут через официальный конвейер инструментов (права и подтверждения действуют); результаты видны только на этой странице и не попадают в контекст модели.",
			trialServer: "Сервер",
			trialTool: "Инструмент",
			trialArgs: "Аргументы (JSON)",
			trialRun: "Вызвать",
			trialRunning: "Вызов…",
			trialResult: "Результат (канонический JSON и render)",
			trialDuration: "{ms} мс",
			trialHistory: "Недавние пробные вызовы ({count})",
			trialTruncated: "Результат превысил лимит отображения и был обрезан.",
			trialApprovalNote: "Вызовам, требующим подтверждения, нужен открытый ход текущей сессии; иначе они отклоняются по принципу fail-closed.",
			trialDisabled: "Пробная консоль отключена (config.trialEnabled: false).",
			trialNoTools: "У этого сервера нет зарегистрированных инструментов — возможно, он не подключён или синхронизация не удалась.",
			trialNotLoaded: "manager сообщает о {count} инструментах, но ни один ещё не загружен (on-demand). Загрузите их в сессии агента, прежде чем выполнять пробный вызов.",
			trialSchema: "Входная схема",
			trialOutputSchema: "Схема вывода",
			trialSchemaHint: "схема только для чтения из официального определения инструмента",
			trialExample: "Заполнить примерными аргументами",
			trialArgsInvalid: "Аргументы должны быть корректным JSON.",
			capabilities: "Возможности",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "Ожидается поддержка — официальный client пока не транслирует эту возможность (шаблоны prompt и подписки на ресурсы по-прежнему отложены).",
			resources: "Ресурсы (просмотр только для чтения)",
			resourceHint: "Просмотр только для чтения через официальные инструменты list_mcp_resources / list_mcp_resource_templates / read_mcp_resource; результаты видны только на этой странице и не попадают в контекст модели.",
			resourceList: "Список",
			resourceTemplates: "Шаблоны",
			resourceRead: "Прочитать",
			resourceUri: "URI ресурса",
			resourceEmpty: "Ресурсы не вернулись (или сервер их не предоставляет).",
			"failure_gave-up": "Бюджет переподключений исчерпан",
			"failure_reconnect-disabled": "Автоматическое переподключение отключено",
			"failure_unclosed-generation": "Очистка предыдущего соединения не подтверждена",
			failure_load: "Ошибка монтирования",
			failure_cleanup: "Ошибка очистки",
			waitingReason_missing: "Авторизация не сохранена",
			waitingReason_expired: "Срок авторизации истёк",
			waitingReason_binding: "Авторизация не соответствует текущей конфигурации",
			waitingReason_rejected: "Токен отклонён",
			waitingReason_scope: "Не хватает требуемого scope",
			authPhase_starting: "Подготовка авторизации",
			"authPhase_waiting-browser": "Ожидание браузера",
			authPhase_exchanging: "Обмен кода на токены",
			authPhase_committing: "Сохранение авторизации",
			authPhase_authorized: "Авторизовано",
			authPhase_cancelled: "Авторизация отменена",
			authPhase_failed: "Авторизация не удалась",
			oauthOpen: "Открыть страницу авторизации",
			oauthCancel: "Отменить авторизацию",
			oauthAuthorize: "Авторизовать",
			oauthReauthorize: "Авторизовать заново",
			oauthSignOut: "Выйти из авторизации",
			oauthSignOutConfirm: "Удалить локальную запись OAuth-разрешения? Позже можно авторизоваться снова."
		};
		//#endregion
		//#region src/client/locales-pt.ts
		/** Portuguese dictionary for the MCP management console. */
		const pt = {
			tab: "MCP",
			loading: "Lendo o status do MCP…",
			error: "O status do MCP está temporariamente indisponível.",
			retry: "Tentar novamente",
			empty: "Este perfil não configura nenhum servidor MCP (nem servidores @deepseek-ai/dsh-mcp-manager, nem linhas @deepseek-ai/dsh-mcp-client).",
			emptyManagerUnreadable: "Este perfil compõe um MCP manager, mas este painel não consegue ler a API de servidores dele (versão do manager incompatível) — use as configurações de MCP do host ou atualize este plugin.",
			source: "Origem",
			sourceManager: "MCP manager",
			sourceLoader: "linha @deepseek-ai/dsh-mcp-client",
			sourceRegistry: "namespace de ferramentas (sem linha de configuração)",
			managerManaged: "Gerenciado por @deepseek-ai/dsh-mcp-manager: as mudanças de configuração passam pelo caminho oficial de Configurações do manager.",
			addManagerServer: "Adicionar servidor do manager",
			addStandaloneServer: "Adicionar linha de cliente independente",
			disableServer: "Desativar",
			enableServer: "Ativar",
			managerRemoveConfirm: "Remover este servidor do dicionário config.servers do manager? A configuração dele é removida; a autorização OAuth não é excluída automaticamente.",
			restart: "Reiniciar",
			restartRunning: "Reiniciando…",
			restartFailed: "Falha ao reiniciar: {message}",
			servers: "Servidores",
			summary: "{total} servidores: {connected} conectados, {errored} com erros",
			filterServers: "Filtrar servidores",
			noMatch: "Nenhum servidor corresponde ao filtro.",
			expandAll: "Expandir tudo",
			collapseAll: "Recolher tudo",
			tools: "Ferramentas",
			noTools: "Nenhuma ferramenta registrada",
			noLoadedTools: "O manager anuncia {count} ferramentas, mas nenhuma está carregada ainda (on-demand).",
			advertisedTools: "Nomes de ferramentas informados pela sondagem do manager ({count})",
			contextCost: "Definições de ferramentas carregadas",
			contextCostValue: "cerca de {chars} caracteres (aproximadamente {tokens} tokens)",
			status: "Status",
			statusUnknown: "Desconhecido",
			statusDisabled: "Desativado",
			statusFailed: "Falha ao montar",
			statusConnecting: "Conectando",
			statusConnected: "Conectado",
			statusWaiting: "Aguardando reconexão",
			statusWaitingCredentials: "Aguardando credenciais",
			statusWaitingAuthorization: "Aguardando autorização",
			statusConnectionFailed: "Falha na conexão",
			statusExhausted: "Desistiu de reconectar",
			statusDisposed: "Descartado",
			reconnects: "Reconexões",
			lastError: "Último erro",
			none: "—",
			fiber: "Cordis fiber",
			configured: "Configurado",
			removedRecord: "Removido (limpeza incompleta)",
			failure: "Falha",
			waitingReason: "Motivo da espera",
			authorization: "Autorização OAuth",
			retryIn: "Nova tentativa em",
			attempt: "Tentativa",
			lastEvent: "Último evento",
			history: "Histórico de status",
			historyCount: "{count} observações",
			filterTools: "Filtrar ferramentas",
			ms: "ms",
			derivedNote: "O status da conexão e as contagens de reconexão vêm da interface mcp/status do upstream; sem dados observados do upstream, os campos de conexão aparecem como \"desconhecido\" e o restante vem de fatos de configuração e do registro de ferramentas.",
			probes: "Sondas de conectividade",
			probeEmpty: "Nenhuma sonda ainda. Inicie uma com a ferramenta mcp_probe.",
			probeRunning: "Executando",
			probeCompleted: "Concluída",
			probeFailed: "Falhou",
			probeKilled: "Cancelada",
			probeStopping: "Cancelando",
			probeUnknown: "Desconhecido",
			probeNow: "Sondar",
			probeReachable: "Alcançável",
			probeUnreachable: "Inalcançável",
			probeFailedAction: "A sonda falhou",
			patchHint: "Este console grava a camada de patch do perfil ACRESCENTANDO operações (o conteúdo existente nunca é reescrito) e faz backup do arquivo antes de cada gravação.",
			openPatchFile: "Abrir arquivo de configuração do MCP",
			probeAll: "Sondar todos",
			restartAll: "Reiniciar todos os servidores do manager",
			restartAllConfirm: "Reiniciar todos os servidores visíveis gerenciados pelo manager? As conexões e ferramentas deles ficarão indisponíveis por um instante.",
			copyDiagnostics: "Copiar diagnósticos",
			diagnosticsCopied: "Resumo de diagnóstico copiado (sem valores de configuração).",
			openPatchDone: "Aberto: {file}.",
			openPatchFileFailed: "Falha ao abrir o arquivo de configuração do MCP: {message}",
			openPatchFileUnknown: "Nenhum arquivo de configuração do MCP para abrir — nem a camada de patch do perfil nem a camada global ($DSH_HOME/cordis.patch.yml) existe.",
			health: "Diagnóstico de saúde",
			healthSuggestions: "Sugestões de autocorreção",
			healthNone: "Nenhum padrão de falha conhecido detectado nos fatos observáveis.",
			healthPending: "Código de saída / fim do stderr: aguardando suporte oficial (o cliente oficial ainda não expõe diagnósticos de processo).",
			exitCode: "Código de saída",
			stderrTail: "Fim do stderr",
			diag_commandNotFound: "O comando configurado não foi encontrado — instale o pacote ou corrija o caminho do executável.",
			diag_commandSpawnFailed: "O processo do servidor falhou ao iniciar ou já encerrou — verifique a linha de comando, os argumentos e os logs do próprio servidor.",
			diag_connectionRefused: "O servidor recusou a conexão — inicie o servidor ou verifique o host/porta na URL.",
			diag_connectionDropped: "A conexão caiu no meio da sessão — o servidor pode ter travado ou reiniciado.",
			diag_timeout: "Uma requisição atingiu o tempo limite — o servidor pode estar sobrecarregado ou a URL pode estar errada; se as chamadas estiverem lentas, verifique toolCallTimeoutMs.",
			diag_dns: "O nome do host do servidor não foi resolvido — verifique o nome DNS na URL e a rede.",
			diag_auth401: "O servidor rejeitou as credenciais (HTTP 401) — verifique o cabeçalho Authorization ou o token.",
			diag_auth403: "O servidor negou o acesso (HTTP 403) — a credencial é válida, mas não tem permissão.",
			diag_path404: "O caminho do endpoint retornou 404 — verifique o caminho da URL (por exemplo, /mcp).",
			diag_rateLimit: "O servidor limitou a taxa do cliente — aguarde ou reduza a frequência de reconexão/requisições.",
			diag_permission: "Ocorreu um erro de permissão — verifique as permissões de arquivo, o acesso ao PATH e se o comando é executável.",
			diag_reconnectExhausted: "O orçamento de reconexão se esgotou e o cliente desistiu — corrija a causa raiz e depois recarregue a linha (a interface web recarrega cordis.patch.yml automaticamente) ou reinicie.",
			diag_reconnectWaiting: "O cliente está em espera para reconectar (backoff) — ele tentará novamente de forma automática; corrija a causa raiz para interromper o ciclo.",
			diag_reconnectDisabled: "A conexão caiu e a reconexão automática está desativada — corrija a causa e reinicie o servidor.",
			diag_waitingCredentials: "Uma referência ${credential:…} está sem valor — adicione a credencial e o servidor tentará novamente de forma automática.",
			diag_oauthMissing: "Este servidor não tem autorização OAuth salva — autorize-o no fluxo de conta do MCP.",
			diag_oauthExpired: "A autorização OAuth salva expirou e não pode ser renovada — autorize o servidor novamente.",
			diag_oauthBinding: "A autorização OAuth salva não corresponde mais à URL ou às configurações de OAuth do servidor — autorize-o novamente.",
			diag_oauthRejected: "O servidor de autorização ou o servidor MCP rejeitou o token — autorize novamente.",
			diag_oauthScope: "O servidor exige um escopo que a autorização salva não possui — autorize novamente com o escopo solicitado.",
			diag_cleanupFailed: "A limpeza da conexão antiga não foi concluída — reinicie o Host antes de tentar novamente.",
			diag_generationUnclosed: "O fechamento do transporte ou a limpeza local não foi confirmado — reinicie o Host antes de tentar novamente.",
			diag_entryFailed: "A linha cordis falhou ao montar — leia os diagnósticos do loader, corrija a linha e recarregue.",
			diagCodeFallback: "Sugestão",
			addServer: "Adicionar servidor",
			editServer: "Editar",
			removeServer: "Remover (desativar)",
			removeConfirm: "Remover = acrescentar uma operação de substituição `- id:` + `disabled: true` (o vocabulário de patch não tem remove). A linha permanece no arquivo e pode ser reativada a qualquer momento.",
			editorTitleAdd: "Adicionar servidor MCP",
			editorTitleEdit: "Editar {name}",
			managerEditorTitleAdd: "Adicionar servidor do MCP manager",
			managerEditorTitleEdit: "Editar servidor do MCP manager {name}",
			managerWriteHint: "A gravação usa as operações de caminho do pacote oficial @deepseek-ai/dsh-settings para gravar em config.servers do manager, preservando outros servidores e entradas herdadas. O editor de configuração oficial cuida da validação, bloqueio e reversão.",
			managerPreviewTarget: "Namespace de Configurações {namespace}, revisão {revision}",
			previewManagerChange: "Revisar alteração do manager",
			writeManager: "Gravar via Configurações",
			managerWriteDone: "Configurações do manager gravadas ({namespace}).",
			serverNameRequired: "serverName é obrigatório.",
			commandRequired: "Um servidor stdio precisa de um comando (command).",
			urlRequired: "Um servidor streamable-http precisa de uma URL.",
			positiveInteger: "{field} deve ser um número inteiro positivo.",
			oauthKeyRequired: "O credentialKey do OAuth deve começar com mcp-client/.",
			fieldServerName: "serverName (namespace)",
			fieldTransport: "transport",
			fieldCommand: "command",
			fieldArgs: "args (um argumento por linha)",
			fieldCwd: "cwd (opcional)",
			fieldUrl: "url",
			fieldTimeout: "toolCallTimeoutMs (tempo limite por chamada)",
			fieldFailFast: "failOnStartupError (falhar a montagem se houver erros de inicialização)",
			fieldReconnectEnabled: "Reconexão automática",
			fieldReconnectMaxAttempts: "reconnect.maxAttempts",
			fieldReconnectInitialDelay: "reconnect.initialDelayMs",
			fieldReconnectMaxDelay: "reconnect.maxDelayMs",
			fieldStartupTimeout: "startupTimeoutMs (orçamento de inicialização)",
			fieldCloseTimeout: "closeTimeoutMs (orçamento de encerramento)",
			fieldOAuth: "OAuth",
			fieldOAuthEnable: "Ativar OAuth",
			fieldOAuthCredentialKey: "oauth.credentialKey",
			fieldOAuthClientId: "oauth.clientId (opcional)",
			fieldOAuthScope: "oauth.scope (opcional)",
			fieldOAuthRequestTimeout: "oauth.requestTimeoutMs (opcional)",
			fieldOAuthAuthorizationTimeout: "oauth.authorizationTimeoutMs (opcional)",
			fieldToolLoading: "toolLoading (política de carregamento de ferramentas)",
			toolLoadingDefault: "padrão do host (eager)",
			toolLoadingEager: "eager (registrar ferramentas na inicialização)",
			toolLoadingOnDemand: "on-demand (manter ferramentas fora das listas até um agente carregá-las)",
			fieldEnv: "env (variáveis de ambiente)",
			credentialTemplateHint: "Os valores podem usar ${credential:NAME}; o manager os expande pelo serviço oficial de credenciais. As pré-visualizações sempre mascaram os valores.",
			credentialHelper: "Armazenar uma credencial para um template",
			credentialHelperHint: "Armazenada pelo serviço oficial de credenciais. Depois de salvar, coloque ${credential:REF} no valor de env/header; o painel mostra apenas a referência, nunca o valor.",
			credentialRef: "Referência da credencial (identificador POSIX)",
			credentialValue: "Valor da credencial",
			storeCredential: "Armazenar credencial",
			credentialStored: "{ref} armazenada; use ${credential:{ref}} em env/headers.",
			fieldHeaders: "headers (cabeçalhos da requisição)",
			keyColumn: "Chave",
			valueColumn: "Valor",
			unchanged: "(inalterado = manter o valor original)",
			addRow: "Adicionar linha",
			removeRow: "Remover",
			save: "Salvar",
			cancel: "Cancelar",
			previewPatch: "Gerar fragmento de patch",
			copyPatch: "Copiar fragmento",
			patchCopied: "Copiado para a área de transferência.",
			copyFailed: "Falha ao copiar (área de transferência indisponível): {message}",
			patchFor: "Será acrescentado a {file}:",
			patchFileUnknown: "O caminho do patch do perfil é desconhecido (sem baseUrl) — só é possível copiar o fragmento.",
			writeToProfile: "Gravar no perfil",
			confirmWrite: "Confirmar gravação",
			writeRequiresConfirm: "Revise o fragmento acima antes de gravar; o servidor ainda verifica o token de uso único e a barreira de consentimento (ctx.approval com um agente em execução; caso contrário, allowUnattendedWrites).",
			writeDone: "Gravado em {file} (backup: {backup}). A interface web recarrega cordis.patch.yml automaticamente; as outras interfaces exigem reinício.",
			writeFailed: "Falha ao gravar: {message}",
			previewStale: "O formulário mudou após a pré-visualização: gere o fragmento novamente antes de gravar.",
			writeDisabled: "A gravação está desativada por padrão (config.writeEnabled: false) — só é possível copiar o fragmento; para gravar, ative explicitamente com writeEnabled: true.",
			approvalHarness: "Canal de aprovação: ctx.approval",
			approvalUnattended: "Canal de aprovação: gravação sem supervisão (allowUnattendedWrites)",
			trial: "Console de testes de ferramentas",
			trialHint: "As chamadas passam pelo pipeline oficial de ferramentas (política de permissão e aprovação continuam valendo); os resultados aparecem apenas aqui e nunca entram no contexto do modelo.",
			trialServer: "Servidor",
			trialTool: "Ferramenta",
			trialArgs: "Argumentos (JSON)",
			trialRun: "Chamar",
			trialRunning: "Chamando…",
			trialResult: "Resultado (JSON canônico e render)",
			trialDuration: "{ms} ms",
			trialHistory: "Chamadas de teste recentes ({count})",
			trialTruncated: "O resultado excedeu o limite de exibição e foi truncado.",
			trialApprovalNote: "Chamadas do tipo aprovação exigem que a sessão atual esteja dentro de um turno aberto; caso contrário, a chamada é recusada (fail-closed).",
			trialDisabled: "O console de testes está desativado (config.trialEnabled: false).",
			trialNoTools: "Este servidor não tem ferramentas registradas — ele pode estar desconectado ou a sincronização falhou.",
			trialNotLoaded: "O manager anuncia {count} ferramentas, mas nenhuma está carregada ainda (on-demand). Carregue-as em uma sessão de agente antes de testá-las.",
			trialSchema: "Schema de entrada",
			trialOutputSchema: "Esquema de saída",
			trialSchemaHint: "schema somente leitura da definição oficial da ferramenta",
			trialExample: "Preencher argumentos de exemplo",
			trialArgsInvalid: "Os argumentos devem ser JSON válido.",
			capabilities: "Capacidades",
			capResources: "Resources",
			capPrompts: "Prompts",
			capPending: "Aguardando suporte oficial — o cliente oficial ainda não integra essa capacidade (templates de prompt e assinaturas de recursos continuam adiados).",
			resources: "Recursos (navegação somente leitura)",
			resourceHint: "Navegação somente leitura pelas ferramentas oficiais list_mcp_resources / list_mcp_resource_templates / read_mcp_resource; os resultados aparecem apenas aqui e nunca entram no contexto do modelo.",
			resourceList: "Listar",
			resourceTemplates: "Templates",
			resourceRead: "Ler",
			resourceUri: "URI do recurso",
			resourceEmpty: "Nenhum item de recurso retornado (ou este servidor não oferece nenhum).",
			"failure_gave-up": "Orçamento de reconexão esgotado",
			"failure_reconnect-disabled": "Reconexão automática desativada",
			"failure_unclosed-generation": "Limpeza da geração anterior não confirmada",
			failure_load: "Falha ao carregar",
			failure_cleanup: "Falha na limpeza",
			waitingReason_missing: "Nenhuma autorização salva",
			waitingReason_expired: "Autorização expirada",
			waitingReason_binding: "A autorização não corresponde mais à configuração",
			waitingReason_rejected: "Token rejeitado",
			waitingReason_scope: "Escopo necessário ausente",
			authPhase_starting: "Preparando a autorização",
			"authPhase_waiting-browser": "Aguardando o navegador",
			authPhase_exchanging: "Trocando o código por tokens",
			authPhase_committing: "Salvando a autorização",
			authPhase_authorized: "Autorizado",
			authPhase_cancelled: "Autorização cancelada",
			authPhase_failed: "Falha na autorização",
			oauthOpen: "Abrir página de autorização",
			oauthCancel: "Cancelar autorização",
			oauthAuthorize: "Autorizar",
			oauthReauthorize: "Autorizar novamente",
			oauthSignOut: "Sair",
			oauthSignOutConfirm: "Excluir o registro local de autorização OAuth? Você pode autorizar novamente mais tarde."
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/util.js
		function getEnumValues(entries) {
			const numericValues = Object.values(entries).filter((v) => typeof v === "number");
			return Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
		}
		function joinValues(array, separator = "|") {
			return array.map((val) => stringifyPrimitive(val)).join(separator);
		}
		function jsonStringifyReplacer(_, value) {
			if (typeof value === "bigint") return value.toString();
			return value;
		}
		var Cached = class {
			constructor(getter) {
				this._getter = getter;
				this._value = void 0;
			}
			get value() {
				const getter = this._getter;
				if (getter !== void 0) {
					this._value = getter();
					this._getter = void 0;
				}
				return this._value;
			}
		};
		function cached(getter) {
			return new Cached(getter);
		}
		function nullish(input) {
			return input === null || input === void 0;
		}
		function cleanRegex(source) {
			const start = source.startsWith("^") ? 1 : 0;
			const end = source.endsWith("$") ? source.length - 1 : source.length;
			return source.slice(start, end);
		}
		function floatSafeRemainder(val, step) {
			const ratio = val / step;
			const roundedRatio = Math.round(ratio);
			const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
			if (Math.abs(ratio - roundedRatio) < tolerance) return 0;
			return ratio - roundedRatio;
		}
		function assignProp(target, prop, value) {
			Object.defineProperty(target, prop, {
				value,
				writable: true,
				enumerable: true,
				configurable: true
			});
		}
		/**
		* Whichever object a def's `shape` currently answers from: the one the caller passed until the first read, the frozen copy after it.
		*
		* Its keys and descriptors read without invoking anything, which is what lets a discriminated union check its discriminator, and the cycle walk read a shape, without resolving a getter that references the schema being constructed. A def that answers `shape` from an accessor of its own has none.
		*/
		function rawShape(def) {
			const desc = Object.getOwnPropertyDescriptor(def, "shape");
			return desc?.get ? desc.get.raw : desc?.value;
		}
		function sourceShape(schema) {
			return rawShape(schema._zod.def) ?? schema._zod.def.shape;
		}
		function deferProp(target, key, getter) {
			Object.defineProperty(target, key, {
				get() {
					const value = getter();
					assignProp(this, key, value);
					return value;
				},
				enumerable: true,
				configurable: true
			});
		}
		function putProp(target, key, value) {
			if (key in target) assignProp(target, key, value);
			else target[key] = value;
		}
		/**
		* Copies `keys` of `source`'s shape onto `target`, each value passed through `wrap`.
		*
		* A key the source has resolved is copied through now, so the derived shape states it outright and nothing has to resolve it to learn what it holds. A key the source still defers stays deferred, and reads back through the source's own `shape`, so it resolves once and both shapes get that one schema.
		*/
		function mirrorShape(target, source, keys, wrap) {
			const raw = sourceShape(source);
			for (const key of keys) {
				const desc = Object.getOwnPropertyDescriptor(raw, key);
				if (!desc.enumerable) continue;
				if (desc.get) deferProp(target, key, () => {
					const value = source._zod.def.shape[key];
					return wrap ? wrap(value, key) : value;
				});
				else putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
			}
		}
		function mirrorProps(target, source) {
			for (const key of Reflect.ownKeys(source)) {
				const desc = Object.getOwnPropertyDescriptor(source, key);
				if (!desc.enumerable) continue;
				if (desc.get) deferProp(target, key, () => source[key]);
				else putProp(target, key, desc.value);
			}
		}
		function mergeDefs(...defs) {
			const mergedDescriptors = {};
			for (const def of defs) {
				const descriptors = Object.getOwnPropertyDescriptors(def);
				Object.assign(mergedDescriptors, descriptors);
			}
			return Object.defineProperties({}, mergedDescriptors);
		}
		function esc(str) {
			return JSON.stringify(str);
		}
		function slugify(input) {
			return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
		}
		const captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
		function isObject(data) {
			return typeof data === "object" && data !== null && !Array.isArray(data);
		}
		const allowsEval = /* @__PURE__*/ cached(() => {
			if (globalConfig.jitless) return false;
			if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) return false;
			try {
				new Function("");
				return true;
			} catch (_) {
				return false;
			}
		});
		function isPlainObject(o) {
			if (isObject(o) === false) return false;
			const ctor = o.constructor;
			if (ctor === void 0) return true;
			if (typeof ctor !== "function") return true;
			const prot = ctor.prototype;
			if (isObject(prot) === false) return false;
			if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) return false;
			return true;
		}
		function shallowClone(o) {
			if (isPlainObject(o)) return { ...o };
			if (Array.isArray(o)) return [...o];
			if (o instanceof Map) return new Map(o);
			if (o instanceof Set) return new Set(o);
			return o;
		}
		const propertyKeyTypes = /* @__PURE__*/ new Set([
			"string",
			"number",
			"symbol"
		]);
		function escapeRegex(str) {
			return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		}
		function clone(inst, def, params) {
			const cl = new inst._zod.constr(def ?? inst._zod.def);
			if (!def || params?.parent) cl._zod.parent = inst;
			return cl;
		}
		function normalizeParams(_params) {
			const params = _params;
			if (!params) return {};
			if (typeof params === "string") return { error: () => params };
			if (params?.message !== void 0) {
				if (params?.error !== void 0) throw new Error("Cannot specify both `message` and `error` params");
				params.error = params.message;
			}
			delete params.message;
			if (typeof params.error === "string") return {
				...params,
				error: () => params.error
			};
			return params;
		}
		function stringifyPrimitive(value) {
			if (typeof value === "bigint") return value.toString() + "n";
			if (typeof value === "string") return `"${value}"`;
			return `${value}`;
		}
		function optionalKeys(shape) {
			return Object.keys(shape).filter((k) => {
				return shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional";
			});
		}
		const NUMBER_FORMAT_RANGES = /*@__PURE__*/ (() => ({
			safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
			int32: [-2147483648, 2147483647],
			uint32: [0, 4294967295],
			float32: [-34028234663852886e22, 34028234663852886e22],
			float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
		}))();
		const BIGINT_FORMAT_RANGES = {
			int64: [/* @__PURE__*/ BigInt("-9223372036854775808"), /* @__PURE__*/ BigInt("9223372036854775807")],
			uint64: [/* @__PURE__*/ BigInt(0), /* @__PURE__*/ BigInt("18446744073709551615")]
		};
		function pick(schema, mask) {
			const currDef = schema._zod.def;
			const checks = currDef.checks;
			if (checks && checks.length > 0) throw new Error(".pick() cannot be used on object schemas containing refinements");
			const newShape = {};
			mirrorShape(newShape, schema, maskedKeys(schema, mask));
			return clone(schema, mergeDefs(currDef, {
				shape: newShape,
				checks: []
			}));
		}
		function maskedKeys(schema, mask) {
			const raw = sourceShape(schema);
			const keys = [];
			for (const key of Reflect.ownKeys(mask)) {
				if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) throw new Error(`Unrecognized key: "${String(key)}"`);
				if (mask[key]) keys.push(key);
			}
			return keys;
		}
		function omit(schema, mask) {
			const currDef = schema._zod.def;
			const checks = currDef.checks;
			if (checks && checks.length > 0) throw new Error(".omit() cannot be used on object schemas containing refinements");
			const omitted = new Set(maskedKeys(schema, mask));
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
			return clone(schema, mergeDefs(currDef, {
				shape: newShape,
				checks: []
			}));
		}
		function extend(schema, shape) {
			if (!isPlainObject(shape)) throw new Error("Invalid input to extend: expected a plain object");
			const checks = schema._zod.def.checks;
			if (checks && checks.length > 0) {
				const existingShape = sourceShape(schema);
				for (const key of Reflect.ownKeys(shape)) if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
			}
			return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
		}
		function extended(schema, shape) {
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
			mirrorProps(newShape, shape);
			return newShape;
		}
		function safeExtend(schema, shape) {
			if (!isPlainObject(shape)) throw new Error("Invalid input to safeExtend: expected a plain object");
			return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
		}
		function merge(a, b) {
			if (!b?._zod?.def) throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
			if (a._zod.def.checks?.length) throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
			const newShape = {};
			mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
			mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
			return clone(a, mergeDefs(a._zod.def, {
				shape: newShape,
				get catchall() {
					return b._zod.def.catchall;
				},
				checks: b._zod.def.checks ?? []
			}));
		}
		function partial(Class, schema, mask, name = "partial") {
			const checks = schema._zod.def.checks;
			if (checks && checks.length > 0) throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
			const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({
				type: "optional",
				innerType: value
			})));
			return clone(schema, mergeDefs(schema._zod.def, {
				shape: newShape,
				checks: []
			}));
		}
		function required(Class, schema, mask) {
			const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class({
				type: "nonoptional",
				innerType: value
			}));
			return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
		}
		function aborted(x, startIndex = 0) {
			if (x.aborted === true) return true;
			for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue !== true) return true;
			return false;
		}
		function explicitlyAborted(x, startIndex = 0) {
			if (x.aborted === true) return true;
			for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue === false) return true;
			return false;
		}
		function prefixIssues(path, issues) {
			return issues.map((iss) => {
				var _a;
				(_a = iss).path ?? (_a.path = []);
				iss.path.unshift(path);
				return iss;
			});
		}
		function unwrapMessage(message) {
			return typeof message === "string" ? message : message?.message;
		}
		/** The leading size checks of `defChecks` that set an upper bound, each paired with it. */
		function sizeCaps(defChecks) {
			const caps = [];
			for (const ch of defChecks ?? []) {
				const d = ch._zod.def;
				if (!/_(length|size)$|_equals$/.test(d.check)) break;
				const max = d.maximum ?? d.length ?? d.size;
				if (max >= 0) caps.push([max, ch]);
			}
			return caps;
		}
		function attachSchema(issues, start, inst) {
			var _a;
			for (let i = start; i < issues.length; i++) (_a = issues[i]).schema ?? (_a.schema = inst);
		}
		function finalizeIssue(iss, ctx, config) {
			var _a;
			const traits = iss.inst?._zod?.traits;
			if (traits?.has("$ZodType")) {
				if (traits.has("$ZodCheck")) (_a = iss).schema ?? (_a.schema = iss.inst);
				else iss.schema = iss.inst;
			}
			const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0;
			const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
			const full = {};
			for (const k of Object.keys(iss)) {
				if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__") continue;
				full[k] = iss[k];
			}
			full.path ?? (full.path = []);
			full.message = message;
			if (ctx?.reportInput) full.input = iss.input;
			return full;
		}
		const highSurrogate = /[\uD800-\uDBFF]/;
		function codePointLength(str) {
			const units = str.length;
			if (!highSurrogate.test(str)) return units;
			let count = units;
			for (let i = 0; i < units - 1; i++) if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
				count--;
				i++;
			}
			return count;
		}
		function getLengthableOrigin(input) {
			if (Array.isArray(input)) return "array";
			if (typeof input === "string") return "string";
			return "unknown";
		}
		function parsedType(data) {
			const t = typeof data;
			switch (t) {
				case "number": return Number.isNaN(data) ? "nan" : "number";
				case "object": {
					if (data === null) return "null";
					if (Array.isArray(data)) return "array";
					const obj = data;
					if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) return obj.constructor.name;
				}
			}
			return t;
		}
		function issue(...args) {
			const [iss, input, inst] = args;
			if (typeof iss === "string") return {
				message: iss,
				code: "custom",
				input,
				inst
			};
			return { ...iss };
		}
		/**
		* Installs a trait's members on its prototype. Each value builds that member for the instance on first read; the built value shadows the accessor as an own property, so a detached `const { parse } = schema` keeps working.
		*
		* Call this from a `proto` initializer, which runs once per prototype — never per instance.
		*/
		function members(proto, table) {
			for (const key in table) {
				const desc = Object.getOwnPropertyDescriptor(table, key);
				if (desc.get) Object.defineProperty(proto, key, {
					...desc,
					enumerable: false
				});
				else defineBound(proto, key, desc.value);
			}
		}
		/** Shadows a prototype member with an own value, so a getter that builds from the instance runs once. */
		function own(inst, key, value, enumerable = true) {
			Object.defineProperty(inst, key, {
				configurable: true,
				writable: true,
				enumerable,
				value
			});
			return value;
		}
		/** Like {@link own}, for a member that was never an own data property and has to stay out of `Object.keys`. */
		function hide(inst, key, value) {
			return own(inst, key, value, false);
		}
		/** Adds members a table derives from the instance: each builds on first read and shadows as own data, and assignment shadows the same way, as when these were own properties. */
		function derived(computes, table) {
			for (const key in computes) {
				const compute = computes[key];
				Object.defineProperty(table, key, {
					configurable: true,
					enumerable: true,
					get() {
						return own(this, key, compute(this));
					},
					set(value) {
						own(this, key, value);
					}
				});
			}
			return table;
		}
		function defineBound(proto, key, fn) {
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					return this == null ? fn : own(this, key, fn.bind(this));
				},
				set(value) {
					own(this, key, value);
				}
			});
		}
		/** Returns the prototype to install on, or `undefined` if this group is already installed on it. */
		function claim(inst, sentinel) {
			const proto = Object.getPrototypeOf(inst);
			return sentinel in proto ? void 0 : proto;
		}
		let installing;
		let broke = false;
		const breaker = {
			configurable: true,
			get() {
				broke = true;
			}
		};
		/**
		* Installs a lazily-derived internal on the `_zod` prototype of `inst`'s
		* constructor, computed from the internals object itself and cached there on
		* first read. One accessor per constructor rather than one per instance.
		*/
		function defineLazyInternal(inst, key, compute) {
			const proto = Object.getPrototypeOf(inst._zod);
			if (key in proto && installing !== inst._zod) {
				installing = void 0;
				return;
			}
			installing = inst._zod;
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					Object.defineProperty(this, key, breaker);
					const outer = broke;
					broke = false;
					try {
						const value = compute(this);
						if (broke) delete this[key];
						else Object.defineProperty(this, key, {
							configurable: true,
							writable: true,
							value
						});
						broke = broke || outer;
						return value;
					} catch (err) {
						delete this[key];
						broke = broke || outer;
						throw err;
					}
				},
				set(value) {
					Object.defineProperty(this, key, {
						configurable: true,
						writable: true,
						value
					});
				}
			});
		}
		/**
		* Installs `key` on `inst`'s prototype, computed by `make` on first read and cached there as an own
		* data property. One accessor per constructor rather than one per instance, because an own accessor
		* puts every instance after the first into v8 dictionary mode. The key doubles as the sentinel.
		*/
		function installLazyProp(inst, key, make, enumerable) {
			const proto = claim(inst, key);
			if (!proto) return;
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					const desc = {
						configurable: true,
						writable: true,
						enumerable,
						value: void 0
					};
					Object.defineProperty(this, key, desc);
					desc.value = make(this);
					Object.defineProperty(this, key, desc);
					return desc.value;
				},
				set(value) {
					Object.defineProperty(this, key, {
						configurable: true,
						writable: true,
						enumerable,
						value
					});
				}
			});
		}
		/** Marks the thunk `_catch` synthesises for a constant catch value. `Function.length` cannot tell that thunk from a user callback — rest and defaulted parameters both report arity 0 — and a user callback reads `ctx.error`, whose issues only finalize correctly against the caller's per-parse error map. Provenance can say what arity cannot. A plain string key rather than `Symbol.for`, whose call at module scope no bundler can prove pure — the same shape that anchored `urlCanParse` into every build. */
		const CONSTANT_CATCH = "~constantCatch";
		/** Wraps a constant catch value in a thunk tagged with {@link CONSTANT_CATCH}. */
		function constantCatch(value) {
			const fn = () => value;
			fn[CONSTANT_CATCH] = true;
			return fn;
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/core.js
		var _a$1;
		const _zodDesc = {
			value: void 0,
			enumerable: false
		};
		let _E = "captureStackTrace" in Error ? Error : null;
		function newError(Definition) {
			const E = _E;
			if (E) {
				const saved = E.stackTraceLimit;
				if (typeof saved === "number") {
					try {
						E.stackTraceLimit = 0;
					} catch {
						_E = null;
						return new Definition();
					}
					try {
						return new Definition();
					} finally {
						E.stackTraceLimit = saved;
					}
				}
			}
			return new Definition();
		}
		function $constructor(name, initializer, proto, params) {
			const zodProto = {};
			function Internals(def) {
				this.def = def;
				this.constr = _;
				this.traits = /* @__PURE__ */ new Set();
			}
			Internals.prototype = zodProto;
			const protoMembers = proto;
			const initialized = protoMembers && /* @__PURE__ */ new WeakSet();
			function init(inst, def) {
				if (!inst._zod) {
					_zodDesc.value = new Internals(def);
					try {
						Object.defineProperty(inst, "_zod", _zodDesc);
					} finally {
						_zodDesc.value = void 0;
					}
				} else if (inst._zod.traits.has(name)) return;
				inst._zod.traits.add(name);
				initializer(inst, def);
				if (initialized) {
					const own = Object.getPrototypeOf(inst);
					const ctorProto = inst._zod.constr.prototype;
					let up = own;
					while (up && up !== ctorProto) up = Object.getPrototypeOf(up);
					const target = up ?? own;
					if (!initialized.has(target)) {
						initialized.add(target);
						members(target, protoMembers);
					}
				}
				const proto = _.prototype;
				for (const k in proto) {
					if (!Object.prototype.hasOwnProperty.call(proto, k)) continue;
					if (!(k in inst)) inst[k] = proto[k].bind(inst);
				}
			}
			const Parent = params?.Parent ?? Object;
			class Definition extends Parent {}
			Object.defineProperty(Definition, "name", { value: name });
			function _(def) {
				const inst = params?.Parent ? newError(Definition) : this;
				init(inst, def);
				const deferred = inst._zod.deferred;
				if (deferred) {
					for (const fn of deferred) fn();
					inst._zod.deferred = void 0;
				}
				const pp = globalThis.__zod_globalConfig?.postProcessor;
				if (pp) pp(inst);
				return inst;
			}
			Object.defineProperty(_, "init", { value: init });
			Object.defineProperty(_, Symbol.hasInstance, { value: (inst) => {
				if (params?.Parent && inst instanceof params.Parent) return true;
				return inst?._zod?.traits?.has(name);
			} });
			Object.defineProperty(_, "name", { value: name });
			return _;
		}
		var $ZodAsyncError = class extends Error {
			constructor() {
				super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
			}
		};
		var $ZodEncodeError = class extends Error {
			constructor(name) {
				super(`Encountered unidirectional transform during encode: ${name}`);
				this.name = "ZodEncodeError";
			}
		};
		(_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
		const globalConfig = globalThis.__zod_globalConfig;
		function config(newConfig) {
			if (newConfig) Object.assign(globalConfig, newConfig);
			return globalConfig;
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/errors.js
		function _getMessage() {
			const internals = this._zod;
			internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
			return internals.message;
		}
		function _setMessage(value) {
			this._zod.message = value;
		}
		const _messageDesc = {
			get: _getMessage,
			set: _setMessage,
			enumerable: true,
			configurable: true
		};
		const _issuesDesc = {
			value: void 0,
			enumerable: false
		};
		const _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
		const initializer$1 = (inst, def) => {
			inst.name = "$ZodError";
			_issuesDesc.value = def;
			Object.defineProperty(inst, "issues", _issuesDesc);
			_issuesDesc.value = void 0;
			Object.defineProperty(inst, "message", _messageDesc);
			const proto = Object.getPrototypeOf(inst);
			if (!_installedToString.has(proto)) {
				_installedToString.add(proto);
				Object.defineProperty(proto, "toString", {
					configurable: true,
					enumerable: false,
					get() {
						const value = () => this.message;
						Object.defineProperty(this, "toString", {
							value,
							configurable: true,
							writable: true
						});
						return value;
					},
					set(value) {
						Object.defineProperty(this, "toString", {
							value,
							configurable: true,
							writable: true
						});
					}
				});
			}
		};
		const $ZodError = $constructor("$ZodError", initializer$1);
		$constructor("$ZodError", initializer$1, void 0, { Parent: Error });
		/** Get-or-create `obj[key]` as an own data property. A path segment naming an inherited member
		* ("toString", "constructor") would otherwise read through to the prototype, and assigning
		* "__proto__" would hit the setter instead of creating a key. */
		function node(obj, key, make) {
			if (!Object.prototype.hasOwnProperty.call(obj, key)) {
				if (key === "__proto__") Object.defineProperty(obj, key, {
					value: make(),
					writable: true,
					enumerable: true,
					configurable: true
				});
				else obj[key] = make();
			}
			return obj[key];
		}
		function flattenError(error, mapper = (issue) => issue.message) {
			const fieldErrors = {};
			const formErrors = [];
			for (const sub of error.issues) if (sub.path.length > 0) node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
			else formErrors.push(mapper(sub));
			return {
				formErrors,
				fieldErrors
			};
		}
		function formatError(error, mapper = (issue) => issue.message) {
			const fieldErrors = { _errors: [] };
			const processError = (error, path = []) => {
				for (const issue of error.issues) if (issue.code === "invalid_union" && issue.errors.length) issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
				else if (issue.code === "invalid_key") processError({ issues: issue.issues }, [...path, ...issue.path]);
				else if (issue.code === "invalid_element") processError({ issues: issue.issues }, [...path, ...issue.path]);
				else {
					const fullpath = [...path, ...issue.path];
					if (fullpath.length === 0) fieldErrors._errors.push(mapper(issue));
					else {
						let curr = fieldErrors;
						let i = 0;
						while (i < fullpath.length) {
							const el = fullpath[i];
							const terminal = i === fullpath.length - 1;
							if (el === "_errors") {
								if (terminal) curr._errors.push(mapper(issue));
								i++;
								continue;
							}
							if (!Object.prototype.hasOwnProperty.call(curr, el)) Object.defineProperty(curr, el, {
								value: { _errors: [] },
								enumerable: true,
								writable: true,
								configurable: true
							});
							const node = curr[el];
							if (terminal) node._errors.push(mapper(issue));
							curr = node;
							i++;
						}
					}
				}
			};
			processError(error);
			return fieldErrors;
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/parse.js
		function finalizeParams(callee, params) {
			return {
				callee: params?.callee ?? callee,
				Err: params?.Err
			};
		}
		const _parse = (_Err) => {
			const fn = (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					async: false
				} : { async: false };
				const result = schema._zod.run({
					value,
					issues: []
				}, ctx);
				if (result instanceof Promise) throw new $ZodAsyncError();
				if (result.issues.length) {
					const e = new ((_params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
					captureStackTrace(e, _params?.callee ?? fn);
					throw e;
				}
				return result.value;
			};
			return fn;
		};
		const _parseAsync = (_Err) => {
			const fn = async (schema, value, _ctx, params) => {
				const ctx = _ctx ? {
					..._ctx,
					async: true
				} : { async: true };
				let result = schema._zod.run({
					value,
					issues: []
				}, ctx);
				if (result instanceof Promise) result = await result;
				if (result.issues.length) {
					const e = new ((params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
					captureStackTrace(e, params?.callee ?? fn);
					throw e;
				}
				return result.value;
			};
			return fn;
		};
		const _safeParse = (_Err) => (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: false
			} : { async: false };
			const result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) throw new $ZodAsyncError();
			return result.issues.length ? failure(_Err, result.issues, ctx) : {
				success: true,
				data: result.value
			};
		};
		function failure(Err, issues, ctx) {
			let error;
			return {
				success: false,
				get error() {
					if (!error) {
						error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
						issues = void 0;
						ctx = void 0;
					}
					return error;
				},
				set error(e) {
					error = e;
					issues = void 0;
					ctx = void 0;
				}
			};
		}
		const _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: true
			} : { async: true };
			let result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) result = await result;
			return result.issues.length ? failure(_Err, result.issues, ctx) : {
				success: true,
				data: result.value
			};
		};
		const COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
		const COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
		const validate = ((schema, value, _ctx) => {
			const validator = schema._zod.bag.validator;
			if (validator !== void 0) {
				if (validator(value) !== COMPILE_INVALID) return true;
				if (validator.definite === true && _ctx === void 0) return false;
			}
			return validateFallback(schema, value, _ctx);
		});
		function validateFallback(schema, value, _ctx) {
			const ctx = _ctx ? {
				..._ctx,
				async: false,
				abortEarly: true
			} : {
				async: false,
				abortEarly: true
			};
			const fallbackRun = schema._zod.bag.fallbackRun;
			let result;
			if (fallbackRun) {
				ctx[COMPILE_FALLBACK] = true;
				result = fallbackRun({
					value,
					issues: []
				}, ctx);
			} else result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) throw new $ZodAsyncError();
			return result.issues.length === 0;
		}
		const validateAsync$1 = async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: true,
				abortEarly: true
			} : {
				async: true,
				abortEarly: true
			};
			let result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) result = await result;
			return result.issues.length === 0;
		};
		const _encode = (_Err) => {
			const parse = _parse(_Err);
			const fn = (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					direction: "backward"
				} : { direction: "backward" };
				return parse(schema, value, ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _decode = (_Err) => {
			const parse = _parse(_Err);
			const fn = (schema, value, _ctx, _params) => {
				return parse(schema, value, _ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _encodeAsync = (_Err) => {
			const parseAsync = _parseAsync(_Err);
			const fn = async (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					direction: "backward"
				} : { direction: "backward" };
				return await parseAsync(schema, value, ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _decodeAsync = (_Err) => {
			const parseAsync = _parseAsync(_Err);
			const fn = async (schema, value, _ctx, _params) => {
				return await parseAsync(schema, value, _ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _safeEncode = (_Err) => (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				direction: "backward"
			} : { direction: "backward" };
			return _safeParse(_Err)(schema, value, ctx);
		};
		const _safeDecode = (_Err) => (schema, value, _ctx) => {
			return _safeParse(_Err)(schema, value, _ctx);
		};
		const _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				direction: "backward"
			} : { direction: "backward" };
			return _safeParseAsync(_Err)(schema, value, ctx);
		};
		const _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
			return _safeParseAsync(_Err)(schema, value, _ctx);
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/regexes.js
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link cuid2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const cuid = /^[cC][0-9a-z]{6,}$/;
		const cuid2 = /^[0-9a-z]+$/;
		const ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
		const xid = /^[0-9a-vA-V]{20}$/;
		const ksuid = /^[A-Za-z0-9]{27}$/;
		const nanoid = /^[a-zA-Z0-9_-]{21}$/;
		function nanoidOfLength(length) {
			return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
		}
		/** ISO 8601-1 duration regex. Does not support the 8601-2 extensions like negative durations or fractional/negative components. */
		const duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
		/** A regex for any UUID-like identifier: 8-4-4-4-12 hex pattern */
		const guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
		/** Returns a regex for validating an RFC 9562/4122 UUID.
		*
		* @param version Optionally specify a version 1-8. If no version is specified, all versions are supported. */
		const uuid = (version) => {
			if (!version) return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
			return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
		};
		/** Practical email validation */
		const email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
		const _emoji$1 = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
		function emoji() {
			return new RegExp(_emoji$1, "u");
		}
		const ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
		const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
		const cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
		const cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
		const base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
		const base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
		const httpProtocol = /^https?$/;
		const e164 = /^\+[1-9]\d{6,14}$/;
		const dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
		/** Anchors a pattern source. The interpolation lives here rather than at the call site because
		* esbuild will not drop a `@__PURE__` call whose own argument interpolates a variable, but it
		* will drop `anchor(dateSource)`. Keeping it inline pinned `date` into every bundle. */
		function anchor(source) {
			return new RegExp(`^${source}$`);
		}
		const date = /*@__PURE__*/ anchor(dateSource);
		function timeSource(args) {
			const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
			return typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
		}
		function time(args) {
			return new RegExp(`^${timeSource(args)}$`);
		}
		function datetime(args) {
			const opts = ["Z"];
			if (args.offset) opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
			const qualified = `${timeSource({
				precision: args.precision,
				seconds: true
			})}(?:${opts.join("|")})`;
			const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
			return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
		}
		const anyString = /^[\s\S]{0,}$/;
		const integer = /^-?\d+$/;
		const number$1 = /^-?\d+(?:\.\d+)?$/;
		const boolean$1 = /^(?:true|false)$/i;
		const _null$2 = /^null$/i;
		const lowercase = /^[^A-Z]*$/;
		const uppercase = /^[^a-z]*$/;
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/checks.js
		const $ZodCheck = /*@__PURE__*/ $constructor("$ZodCheck", (inst, def) => {
			var _a;
			inst._zod ?? (inst._zod = {});
			inst._zod.def = def;
			(_a = inst._zod).onattach ?? (_a.onattach = []);
		});
		/** Default `when` for length-based checks: run only on non-nullish values with a `length`. */
		const _whenHasLength = (payload) => {
			const val = payload.value;
			return !nullish(val) && val.length !== void 0;
		};
		const numericOriginMap = {
			number: "number",
			bigint: "bigint",
			object: "date"
		};
		const $ZodCheckLessThan = /*@__PURE__*/ $constructor("$ZodCheckLessThan", (inst, def) => {
			$ZodCheck.init(inst, def);
			const origin = numericOriginMap[typeof def.value];
			inst._zod.check = (payload) => {
				if (def.inclusive ? payload.value <= def.value : payload.value < def.value) return;
				payload.issues.push({
					origin: numericOriginMap[typeof payload.value] ?? origin,
					code: "too_big",
					maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
					input: payload.value,
					inclusive: def.inclusive,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckGreaterThan = /*@__PURE__*/ $constructor("$ZodCheckGreaterThan", (inst, def) => {
			$ZodCheck.init(inst, def);
			const origin = numericOriginMap[typeof def.value];
			inst._zod.check = (payload) => {
				if (def.inclusive ? payload.value >= def.value : payload.value > def.value) return;
				payload.issues.push({
					origin: numericOriginMap[typeof payload.value] ?? origin,
					code: "too_small",
					minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
					input: payload.value,
					inclusive: def.inclusive,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMultipleOf = /*@__PURE__*/ $constructor("$ZodCheckMultipleOf", (inst, def) => {
			$ZodCheck.init(inst, def);
			inst._zod.check = (payload) => {
				if (typeof payload.value !== typeof def.value) throw new Error("Cannot mix number and bigint in multiple_of check.");
				if (typeof payload.value === "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0) return;
				payload.issues.push({
					origin: typeof payload.value,
					code: "not_multiple_of",
					divisor: def.value,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckNumberFormat = /*@__PURE__*/ $constructor("$ZodCheckNumberFormat", (inst, def) => {
			$ZodCheck.init(inst, def);
			def.format = def.format || "float64";
			const isInt = def.format?.includes("int");
			const origin = isInt ? "int" : "number";
			const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
			inst._zod.check = (payload) => {
				const input = payload.value;
				if (isInt) {
					if (!Number.isInteger(input)) {
						payload.issues.push({
							expected: origin,
							format: def.format,
							code: "invalid_type",
							continue: false,
							input,
							inst
						});
						return;
					}
					if (!Number.isSafeInteger(input)) {
						if (input > 0) payload.issues.push({
							input,
							code: "too_big",
							maximum: Number.MAX_SAFE_INTEGER,
							note: "Integers must be within the safe integer range.",
							inst,
							origin,
							inclusive: true,
							continue: !def.abort
						});
						else payload.issues.push({
							input,
							code: "too_small",
							minimum: Number.MIN_SAFE_INTEGER,
							note: "Integers must be within the safe integer range.",
							inst,
							origin,
							inclusive: true,
							continue: !def.abort
						});
						return;
					}
				}
				if (input < minimum) payload.issues.push({
					origin: "number",
					input,
					code: "too_small",
					minimum,
					inclusive: true,
					inst,
					continue: !def.abort
				});
				if (input > maximum) payload.issues.push({
					origin: "number",
					input,
					code: "too_big",
					maximum,
					inclusive: true,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMaxLength = /*@__PURE__*/ $constructor("$ZodCheckMaxLength", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				if ((typeof input === "string" && units > def.maximum ? codePointLength(input) : units) <= def.maximum) return;
				const origin = getLengthableOrigin(input);
				payload.issues.push({
					origin,
					code: "too_big",
					maximum: def.maximum,
					inclusive: true,
					input,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMinLength = /*@__PURE__*/ $constructor("$ZodCheckMinLength", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				if ((typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units) >= def.minimum) return;
				const origin = getLengthableOrigin(input);
				payload.issues.push({
					origin,
					code: "too_small",
					minimum: def.minimum,
					inclusive: true,
					input,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckLengthEquals = /*@__PURE__*/ $constructor("$ZodCheckLengthEquals", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
				if (length === def.length) return;
				const origin = getLengthableOrigin(input);
				const tooBig = length > def.length;
				payload.issues.push({
					origin,
					...tooBig ? {
						code: "too_big",
						maximum: def.length
					} : {
						code: "too_small",
						minimum: def.length
					},
					inclusive: true,
					exact: true,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckStringFormat = /*@__PURE__*/ $constructor("$ZodCheckStringFormat", (inst, def) => {
			var _a, _b;
			$ZodCheck.init(inst, def);
			if (def.pattern) (_a = inst._zod).check ?? (_a.check = (payload) => {
				def.pattern.lastIndex = 0;
				if (def.pattern.test(payload.value)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: def.format,
					input: payload.value,
					...def.pattern ? { pattern: def.pattern.toString() } : {},
					inst,
					continue: !def.abort
				});
			});
			else (_b = inst._zod).check ?? (_b.check = () => {});
		});
		const $ZodCheckRegex = /*@__PURE__*/ $constructor("$ZodCheckRegex", (inst, def) => {
			$ZodCheckStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				def.pattern.lastIndex = 0;
				if (def.pattern.test(payload.value)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "regex",
					input: payload.value,
					pattern: def.pattern.toString(),
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckLowerCase = /*@__PURE__*/ $constructor("$ZodCheckLowerCase", (inst, def) => {
			def.pattern ?? (def.pattern = lowercase);
			$ZodCheckStringFormat.init(inst, def);
		});
		const $ZodCheckUpperCase = /*@__PURE__*/ $constructor("$ZodCheckUpperCase", (inst, def) => {
			def.pattern ?? (def.pattern = uppercase);
			$ZodCheckStringFormat.init(inst, def);
		});
		const $ZodCheckIncludes = /*@__PURE__*/ $constructor("$ZodCheckIncludes", (inst, def) => {
			$ZodCheck.init(inst, def);
			const escapedRegex = escapeRegex(def.includes);
			def.pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
			inst._zod.check = (payload) => {
				if (payload.value.includes(def.includes, def.position)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "includes",
					includes: def.includes,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckStartsWith = /*@__PURE__*/ $constructor("$ZodCheckStartsWith", (inst, def) => {
			$ZodCheck.init(inst, def);
			const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
			def.pattern ?? (def.pattern = pattern);
			inst._zod.check = (payload) => {
				if (payload.value.startsWith(def.prefix)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "starts_with",
					prefix: def.prefix,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckEndsWith = /*@__PURE__*/ $constructor("$ZodCheckEndsWith", (inst, def) => {
			$ZodCheck.init(inst, def);
			const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
			def.pattern ?? (def.pattern = pattern);
			inst._zod.check = (payload) => {
				if (payload.value.endsWith(def.suffix)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "ends_with",
					suffix: def.suffix,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckOverwrite = /*@__PURE__*/ $constructor("$ZodCheckOverwrite", (inst, def) => {
			$ZodCheck.init(inst, def);
			inst._zod.check = (payload) => {
				payload.value = def.tx(payload.value);
			};
		});
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/doc.js
		var Doc = class {
			constructor(args = [], closed = {}) {
				this.content = [];
				this.indent = 0;
				this.args = args;
				this.closed = closed;
			}
			indented(fn) {
				this.indent += 1;
				try {
					fn(this);
				} finally {
					this.indent -= 1;
				}
			}
			write(arg) {
				if (typeof arg === "function") {
					arg(this, { execution: "sync" });
					arg(this, { execution: "async" });
					return;
				}
				const lines = arg.split("\n").filter((x) => x);
				const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
				const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
				for (const line of dedented) this.content.push(line);
			}
			compile() {
				const F = Function;
				const content = this?.content ?? [``];
				return new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {\n${content.join("\n")}\n};`)(...Object.values(this.closed));
			}
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/versions.js
		const version = {
			major: 4,
			minor: 6,
			patch: 6
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/schemas.js
		const $ZodType = /*@__PURE__*/ $constructor("$ZodType", (inst, def) => {
			var _a;
			inst ?? (inst = {});
			inst._zod.def = def;
			inst._zod.bag = inst._zod.bag || {};
			inst._zod.version = version;
			const defChecks = inst._zod.def.checks;
			const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
			for (const ch of checks) for (const fn of ch._zod.onattach) fn(inst);
			if (checks.length === 0) {
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred?.push(() => {
					inst._zod.run = inst._zod.parse;
				});
			} else {
				const runChecks = (payload, checks, ctx) => {
					if (payload.memo) return payload;
					let isAborted = aborted(payload);
					let asyncResult;
					for (const ch of checks) {
						if (ch._zod.def.when) {
							if (explicitlyAborted(payload)) continue;
							if (!ch._zod.def.when(payload)) continue;
						} else if (isAborted) continue;
						const currLen = payload.issues.length;
						const _ = ch._zod.check(payload);
						if (_ instanceof Promise && ctx?.async === false) throw new $ZodAsyncError();
						if (asyncResult || _ instanceof Promise) asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
							await _;
							if (payload.issues.length === currLen) return;
							attachSchema(payload.issues, currLen, inst);
							if (!isAborted) isAborted = aborted(payload, currLen);
						});
						else {
							if (payload.issues.length === currLen) continue;
							attachSchema(payload.issues, currLen, inst);
							if (!isAborted) isAborted = aborted(payload, currLen);
						}
					}
					if (asyncResult) return asyncResult.then(() => {
						return payload;
					});
					return payload;
				};
				const handleCanaryResult = (canary, payload, ctx) => {
					if (aborted(canary)) {
						canary.aborted = true;
						return canary;
					}
					const checkResult = runChecks(payload, checks, ctx);
					if (checkResult instanceof Promise) {
						if (ctx.async === false) throw new $ZodAsyncError();
						return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
					}
					return inst._zod.parse(checkResult, ctx);
				};
				inst._zod.run = (payload, ctx) => {
					if (ctx.skipChecks) return inst._zod.parse(payload, ctx);
					if (ctx.direction === "backward") {
						const canary = inst._zod.parse({
							value: payload.value,
							issues: []
						}, {
							...ctx,
							skipChecks: true
						});
						if (canary instanceof Promise) return canary.then((canary) => {
							return handleCanaryResult(canary, payload, ctx);
						});
						return handleCanaryResult(canary, payload, ctx);
					}
					const result = inst._zod.parse(payload, ctx);
					if (result instanceof Promise) {
						if (ctx.async === false) throw new $ZodAsyncError();
						return result.then((result) => runChecks(result, checks, ctx));
					}
					return runChecks(result, checks, ctx);
				};
			}
		}, {
			get "~standard"() {
				return hide(this, "~standard", standardProps(this));
			},
			set "~standard"(value) {
				own(this, "~standard", value);
			}
		});
		/** The Standard Schema surface for `inst`. Shared so wrappers can extend it without forcing it. */
		const toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
		async function validateAsync(inst, value) {
			const ctx = { async: true };
			return toStandardResult(await inst._zod.run({
				value,
				issues: []
			}, ctx), ctx);
		}
		function standardProps(inst) {
			return {
				validate: (value) => {
					const ctx = { async: false };
					try {
						const r = inst._zod.run({
							value,
							issues: []
						}, ctx);
						if (!(r instanceof Promise)) return toStandardResult(r, ctx);
					} catch (_) {}
					return validateAsync(inst, value);
				},
				vendor: "zod",
				version: 1
			};
		}
		const $ZodString = /*@__PURE__*/ $constructor("$ZodString", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = def.pattern ?? anyString;
			inst._zod.parse = (payload, _) => {
				if (def.coerce) try {
					payload.value = String(payload.value);
				} catch (_) {}
				if (typeof payload.value === "string") return payload;
				payload.issues.push({
					expected: "string",
					code: "invalid_type",
					input: payload.value,
					inst
				});
				return payload;
			};
		});
		const $ZodStringFormat = /*@__PURE__*/ $constructor("$ZodStringFormat", (inst, def) => {
			$ZodCheckStringFormat.init(inst, def);
			$ZodString.init(inst, def);
		});
		const $ZodGUID = /*@__PURE__*/ $constructor("$ZodGUID", (inst, def) => {
			def.pattern ?? (def.pattern = guid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodUUID = /*@__PURE__*/ $constructor("$ZodUUID", (inst, def) => {
			if (def.version) {
				const v = {
					v1: 1,
					v2: 2,
					v3: 3,
					v4: 4,
					v5: 5,
					v6: 6,
					v7: 7,
					v8: 8
				}[def.version];
				if (v === void 0) throw new Error(`Invalid UUID version: "${def.version}"`);
				def.pattern ?? (def.pattern = uuid(v));
			} else def.pattern ?? (def.pattern = uuid());
			$ZodStringFormat.init(inst, def);
		});
		const $ZodEmail = /*@__PURE__*/ $constructor("$ZodEmail", (inst, def) => {
			def.pattern ?? (def.pattern = email);
			$ZodStringFormat.init(inst, def);
		});
		function canParseURL(input) {
			try {
				if (typeof URL !== "undefined" && typeof URL.canParse === "function") return URL.canParse(input);
				new URL(input);
				return true;
			} catch {
				return false;
			}
		}
		function validateURL(trimmed, def) {
			if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) return canParseURL(trimmed) || 2;
			return parseURLObject(trimmed, def);
		}
		/** Parses a URL while preserving the non-normalizing HTTP guard. */
		function parseURLObject(trimmed, def) {
			if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) return 1;
			try {
				if (typeof URL !== "undefined") {
					const URLStatic = URL;
					if (typeof URLStatic.parse === "function") return URLStatic.parse(trimmed) ?? 2;
				}
				return new URL(trimmed);
			} catch {
				return 2;
			}
		}
		const asciiTabOrNewline = /[\t\n\r]/g;
		/** The URL parser deletes every ASCII tab, LF and CR from its input before it parses, so `new URL("https://exa\nmple.com")` reports on `example.com`. Applying the same deletion to the returned value closes the half of that divergence which can move the host; the parser's other rewrite, stripping C0 controls at the edges, cannot. */
		function stripTabAndNewline(value) {
			return value.replace(asciiTabOrNewline, "");
		}
		function urlHostnameOk(url, hostname) {
			hostname.lastIndex = 0;
			return hostname.test(url.hostname);
		}
		function urlProtocolOk(url, protocol) {
			protocol.lastIndex = 0;
			return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
		}
		const $ZodURL = /*@__PURE__*/ $constructor("$ZodURL", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				try {
					const trimmed = payload.value.trim();
					const url = validateURL(trimmed, def);
					if (url === 1) {
						payload.issues.push({
							code: "invalid_format",
							format: "url",
							note: "Invalid URL format",
							input: payload.value,
							inst,
							continue: !def.abort
						});
						return;
					}
					if (url === 2) {
						payload.issues.push({
							code: "invalid_format",
							format: "url",
							input: payload.value,
							inst,
							continue: !def.abort
						});
						return;
					}
					if (url === true) {
						payload.value = stripTabAndNewline(trimmed);
						return;
					}
					if (def.hostname && !urlHostnameOk(url, def.hostname)) payload.issues.push({
						code: "invalid_format",
						format: "url",
						note: "Invalid hostname",
						pattern: def.hostname.source,
						input: payload.value,
						inst,
						continue: !def.abort
					});
					if (def.protocol && !urlProtocolOk(url, def.protocol)) payload.issues.push({
						code: "invalid_format",
						format: "url",
						note: "Invalid protocol",
						pattern: def.protocol.source,
						input: payload.value,
						inst,
						continue: !def.abort
					});
					payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
					return;
				} catch (_) {
					payload.issues.push({
						code: "invalid_format",
						format: "url",
						input: payload.value,
						inst,
						continue: !def.abort
					});
				}
			};
		});
		const $ZodEmoji = /*@__PURE__*/ $constructor("$ZodEmoji", (inst, def) => {
			def.pattern ?? (def.pattern = emoji());
			$ZodStringFormat.init(inst, def);
		});
		const $ZodNanoID = /*@__PURE__*/ $constructor("$ZodNanoID", (inst, def) => {
			if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1)) throw new Error(`Invalid nanoid length: ${def.length}`);
			def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length));
			$ZodStringFormat.init(inst, def);
		});
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link $ZodCUID2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const $ZodCUID = /*@__PURE__*/ $constructor("$ZodCUID", (inst, def) => {
			def.pattern ?? (def.pattern = cuid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodCUID2 = /*@__PURE__*/ $constructor("$ZodCUID2", (inst, def) => {
			def.pattern ?? (def.pattern = cuid2);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodULID = /*@__PURE__*/ $constructor("$ZodULID", (inst, def) => {
			def.pattern ?? (def.pattern = ulid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodXID = /*@__PURE__*/ $constructor("$ZodXID", (inst, def) => {
			def.pattern ?? (def.pattern = xid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodKSUID = /*@__PURE__*/ $constructor("$ZodKSUID", (inst, def) => {
			def.pattern ?? (def.pattern = ksuid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODateTime = /*@__PURE__*/ $constructor("$ZodISODateTime", (inst, def) => {
			def.pattern ?? (def.pattern = datetime(def));
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODate = /*@__PURE__*/ $constructor("$ZodISODate", (inst, def) => {
			def.pattern ?? (def.pattern = date);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISOTime = /*@__PURE__*/ $constructor("$ZodISOTime", (inst, def) => {
			def.pattern ?? (def.pattern = time(def));
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODuration = /*@__PURE__*/ $constructor("$ZodISODuration", (inst, def) => {
			def.pattern ?? (def.pattern = duration);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodIPv4 = /*@__PURE__*/ $constructor("$ZodIPv4", (inst, def) => {
			def.pattern ?? (def.pattern = ipv4);
			$ZodStringFormat.init(inst, def);
		});
		/** An IPv6 address is written with hex digits, colons and dots, and nothing else. The guard is what makes the check below an IPv6 check: `new URL("http://[...]")` parses an authority, not an address, so `@` and `\` re-delimit it and `"::@1\\"` validates against the host `0.0.0.1`. The URL parser also deletes ASCII tab, LF and CR rather than failing, which is how `"::1\n"` validated as `::1`. */
		const ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
		function isValidIPv6(value) {
			if (!ipv6Alphabet.test(value)) return false;
			return canParseURL(`http://[${value}]`);
		}
		const $ZodIPv6 = /*@__PURE__*/ $constructor("$ZodIPv6", (inst, def) => {
			def.pattern ?? (def.pattern = ipv6);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (!isValidIPv6(payload.value)) payload.issues.push({
					code: "invalid_format",
					format: "ipv6",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCIDRv4 = /*@__PURE__*/ $constructor("$ZodCIDRv4", (inst, def) => {
			def.pattern ?? (def.pattern = cidrv4);
			$ZodStringFormat.init(inst, def);
		});
		function isValidCIDRv6(value) {
			const parts = value.split("/");
			if (parts.length !== 2) return false;
			const [address, prefix] = parts;
			if (!prefix) return false;
			const prefixNum = Number(prefix);
			if (`${prefixNum}` !== prefix) return false;
			if (prefixNum < 0 || prefixNum > 128) return false;
			return isValidIPv6(address);
		}
		const $ZodCIDRv6 = /*@__PURE__*/ $constructor("$ZodCIDRv6", (inst, def) => {
			def.pattern ?? (def.pattern = cidrv6);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (!isValidCIDRv6(payload.value)) payload.issues.push({
					code: "invalid_format",
					format: "cidrv6",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		function isValidBase64(data) {
			if (data === "") return true;
			if (/\s/.test(data)) return false;
			if (data.length % 4 !== 0) return false;
			try {
				atob(data);
				return true;
			} catch {
				return false;
			}
		}
		const base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
		const $ZodBase64 = /*@__PURE__*/ $constructor("$ZodBase64", (inst, def) => {
			def.pattern ?? (def.pattern = base64Charset);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidBase64(payload.value)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "base64",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const base64urlCharset = /^[A-Za-z0-9_-]*$/;
		function isValidBase64URL(data) {
			if (!base64urlCharset.test(data)) return false;
			const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
			return isValidBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
		}
		const $ZodBase64URL = /*@__PURE__*/ $constructor("$ZodBase64URL", (inst, def) => {
			def.pattern ?? (def.pattern = base64urlCharset);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidBase64URL(payload.value)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "base64url",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodE164 = /*@__PURE__*/ $constructor("$ZodE164", (inst, def) => {
			def.pattern ?? (def.pattern = e164);
			$ZodStringFormat.init(inst, def);
		});
		function isValidJWT(token, algorithm = null) {
			try {
				const tokensParts = token.split(".");
				if (tokensParts.length !== 3) return false;
				const [header] = tokensParts;
				if (!header) return false;
				const parsedHeader = JSON.parse(atob(header));
				if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT") return false;
				if (!parsedHeader.alg) return false;
				if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm)) return false;
				return true;
			} catch {
				return false;
			}
		}
		const $ZodJWT = /*@__PURE__*/ $constructor("$ZodJWT", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidJWT(payload.value, def.alg)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "jwt",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodNumber = /*@__PURE__*/ $constructor("$ZodNumber", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = number$1;
			inst._zod.parse = (payload, _ctx) => {
				if (def.coerce) try {
					payload.value = Number(payload.value);
				} catch (_) {}
				const input = payload.value;
				if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) return payload;
				const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : void 0 : void 0;
				payload.issues.push({
					expected: "number",
					code: "invalid_type",
					input,
					inst,
					...received ? { received } : {}
				});
				return payload;
			};
		});
		const $ZodNumberFormat = /*@__PURE__*/ $constructor("$ZodNumberFormat", (inst, def) => {
			$ZodCheckNumberFormat.init(inst, def);
			$ZodNumber.init(inst, def);
		});
		const $ZodBoolean = /*@__PURE__*/ $constructor("$ZodBoolean", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = boolean$1;
			inst._zod.parse = (payload, _ctx) => {
				if (def.coerce) try {
					payload.value = Boolean(payload.value);
				} catch (_) {}
				const input = payload.value;
				if (typeof input === "boolean") return payload;
				payload.issues.push({
					expected: "boolean",
					code: "invalid_type",
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodNull = /*@__PURE__*/ $constructor("$ZodNull", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = _null$2;
			inst._zod.values = /* @__PURE__ */ new Set([null]);
			inst._zod.parse = (payload, _ctx) => {
				const input = payload.value;
				if (input === null) return payload;
				payload.issues.push({
					expected: "null",
					code: "invalid_type",
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodUnknown = /*@__PURE__*/ $constructor("$ZodUnknown", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload) => payload;
		});
		const $ZodNever = /*@__PURE__*/ $constructor("$ZodNever", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, _ctx) => {
				payload.issues.push({
					expected: "never",
					code: "invalid_type",
					input: payload.value,
					inst
				});
				return payload;
			};
		});
		function capSize(inst, size) {
			const caps = sizeCaps(inst._zod.def.checks);
			if (!caps.length) return;
			const cap = Math.min(...caps.map((c) => c[0]));
			const parse = inst._zod.parse;
			inst._zod.parse = (payload, ctx) => {
				const n = size(payload.value);
				if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
					for (const [max, ch] of sizeCaps(inst._zod.def.checks)) if (n > max && ch._zod.def.when(payload)) {
						const start = payload.issues.length;
						ch._zod.check(payload);
						payload.issues[start].continue = false;
						attachSchema(payload.issues, start, inst);
						return payload;
					}
				}
				return parse(payload, ctx);
			};
		}
		const arraySize = (input) => Array.isArray(input) ? input.length : -1;
		function handleArrayResult(result, final, index) {
			if (result.issues.length) final.issues.push(...prefixIssues(index, result.issues));
			final.value[index] = result.value;
		}
		const $ZodArray = /*@__PURE__*/ $constructor("$ZodArray", (inst, def) => {
			$ZodType.init(inst, def);
			const memo = globalConfig.memoizer;
			memo?.attach(inst);
			inst._zod.parse = (payload, ctx) => {
				const input = payload.value;
				if (!Array.isArray(input)) {
					payload.issues.push({
						expected: "array",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
				const proms = [];
				const abortEarly = ctx?.abortEarly;
				for (let i = 0; i < input.length; i++) {
					const item = input[i];
					const result = def.element._zod.run({
						value: item,
						issues: []
					}, ctx);
					if (result instanceof Promise) proms.push(result.then((result) => handleArrayResult(result, payload, i)));
					else {
						handleArrayResult(result, payload, i);
						if (abortEarly && result.issues.length !== 0 && aborted(result)) break;
					}
				}
				if (proms.length) return Promise.all(proms).then(() => payload);
				return payload;
			};
			capSize(inst, arraySize);
		});
		function handlePropertyResult(result, final, key, input, optin, optout) {
			const isPresent = key in input;
			const isOptionalOut = optout === "optional";
			if (!isPresent && isOptionalOut && optin === "optional") return;
			if (result.issues.length) {
				if (optin !== void 0 && isOptionalOut && !isPresent) return;
				final.issues.push(...prefixIssues(key, result.issues));
			}
			if (!isPresent && optin === void 0) {
				if (!result.issues.length) final.issues.push({
					code: "invalid_type",
					expected: "nonoptional",
					input: void 0,
					path: [key]
				});
				return;
			}
			if (result.value === void 0) {
				if (isPresent || optin === "defaulted" && !isOptionalOut) final.value[key] = void 0;
			} else final.value[key] = result.value;
		}
		const NO_SYMBOL_KEYS = [];
		function normalizeDef(def) {
			const keys = Object.keys(def.shape);
			const ownSymbols = Object.getOwnPropertySymbols(def.shape);
			const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
			const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
			for (const k of allKeys) if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
			const okeys = optionalKeys(def.shape);
			return {
				...def,
				allKeys,
				symbolKeys,
				keySet: new Set(keys),
				numKeys: keys.length,
				optionalKeys: new Set(okeys)
			};
		}
		function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
			const unrecognized = [];
			const keySet = def.keySet;
			const _catchall = def.catchall._zod;
			const t = _catchall.def.type;
			const optin = _catchall.optin;
			const optout = _catchall.optout;
			let seen = 0;
			for (const key in input) {
				if (abortEarly && payload.issues.length !== seen) {
					if (aborted(payload, seen)) break;
					seen = payload.issues.length;
				}
				if (keySet.has(key)) continue;
				if (key === "__proto__") {
					if (t === "never") unrecognized.push(key);
					continue;
				}
				if (t === "never") {
					unrecognized.push(key);
					continue;
				}
				const r = _catchall.run({
					value: input[key],
					issues: []
				}, ctx);
				if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
				else handlePropertyResult(r, payload, key, input, optin, optout);
			}
			if (unrecognized.length) payload.issues.push({
				code: "unrecognized_keys",
				keys: unrecognized,
				input,
				inst,
				continue: true
			});
			if (!proms.length) return payload;
			return Promise.all(proms).then(() => {
				return payload;
			});
		}
		const $ZodObject = /*@__PURE__*/ $constructor("$ZodObject", (inst, def) => {
			$ZodType.init(inst, def);
			const desc = Object.getOwnPropertyDescriptor(def, "shape");
			const sh = desc?.get ? desc.get.raw : def.shape ?? {};
			if (sh) {
				const get = () => {
					const newSh = { ...sh };
					Object.defineProperty(def, "shape", { value: newSh });
					get.raw = newSh;
					return newSh;
				};
				get.raw = sh;
				Object.defineProperty(def, "shape", { get });
			}
			const _normalized = cached(() => normalizeDef(def));
			defineLazyInternal(inst, "propValues", (zod) => {
				const shape = zod.def.shape;
				const propValues = {};
				for (const key in shape) {
					const field = shape[key]._zod;
					if (field.values) {
						if (!Object.prototype.hasOwnProperty.call(propValues, key)) assignProp(propValues, key, /* @__PURE__ */ new Set());
						for (const v of field.values) propValues[key].add(v);
						if (field.optin !== void 0) propValues[key].add(void 0);
					}
				}
				return propValues;
			});
			const isObject$1 = isObject;
			const catchall = def.catchall;
			let value;
			const memo = globalConfig.memoizer;
			memo?.attach(inst);
			inst._zod.parse = (payload, ctx) => {
				value ?? (value = _normalized.value);
				const input = payload.value;
				if (!isObject$1(input)) {
					payload.issues.push({
						expected: "object",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
				const proms = [];
				const shape = value.shape;
				const abortEarly = ctx?.abortEarly;
				let seen = payload.issues.length;
				for (const key of value.allKeys) {
					if (abortEarly && payload.issues.length !== seen) {
						if (aborted(payload, seen)) break;
						seen = payload.issues.length;
					}
					if (key === "__proto__") continue;
					const el = shape[key];
					const optin = el._zod.optin;
					const optout = el._zod.optout;
					const r = el._zod.run({
						value: input[key],
						issues: []
					}, ctx);
					if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
					else handlePropertyResult(r, payload, key, input, optin, optout);
				}
				if (!catchall) return proms.length ? Promise.all(proms).then(() => payload) : payload;
				return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
			};
		});
		const $ZodObjectJIT = /*@__PURE__*/ $constructor("$ZodObjectJIT", (inst, def) => {
			$ZodObject.init(inst, def);
			const superParse = inst._zod.parse;
			const _normalized = cached(() => normalizeDef(def));
			const memo = globalConfig.memoizer;
			const generateFastpass = (shape) => {
				const normalized = _normalized.value;
				const syms = normalized.symbolKeys;
				const doc = new Doc(["payload", "ctx"], {
					shape,
					inst,
					memo,
					syms
				});
				const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
				const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
				doc.write(`const input = payload.value;`);
				const ids = Object.create(null);
				let counter = 0;
				for (const key of normalized.allKeys) ids[key] = `key_${counter++}`;
				doc.write(memo ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
				for (const key of normalized.allKeys) {
					if (key === "__proto__") continue;
					const id = ids[key];
					const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
					const isPresent = `${k} in input`;
					const schema = shape[key];
					const optin = schema?._zod?.optin;
					const isOptionalIn = optin !== void 0;
					const isOptionalOut = schema?._zod?.optout === "optional";
					doc.write(`const ${id} = ${parseStr(k)};`);
					if (isOptionalIn && isOptionalOut) {
						const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
						doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
					} else if (!isOptionalIn) doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
					else {
						doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
						if (optin === "defaulted") doc.write(`newResult[${k}] = ${id}.value;`);
						else doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
					}
				}
				doc.write(`payload.value = newResult;`);
				doc.write(`return payload;`);
				return doc.compile();
			};
			let fastpass;
			const isObject$2 = isObject;
			const jit = !globalConfig.jitless;
			const fastEnabled = jit && allowsEval.value;
			const catchall = def.catchall;
			let value;
			inst._zod.parse = (payload, ctx) => {
				value ?? (value = _normalized.value);
				const input = payload.value;
				if (!isObject$2(input)) {
					payload.issues.push({
						expected: "object",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
					if (!fastpass) fastpass = generateFastpass(def.shape);
					payload = fastpass(payload, ctx);
					if (!catchall) return payload;
					return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
				}
				return superParse(payload, ctx);
			};
		});
		function handleUnionResults(results, final, inst, ctx) {
			for (const result of results) if (result.issues.length === 0) {
				final.value = result.value;
				return final;
			}
			const nonaborted = results.filter((r) => !aborted(r));
			if (nonaborted.length === 1) {
				final.value = nonaborted[0].value;
				return nonaborted[0];
			}
			final.issues.push({
				code: "invalid_union",
				input: final.value,
				inst,
				errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
			});
			return final;
		}
		const $ZodUnion = /*@__PURE__*/ $constructor("$ZodUnion", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0);
			defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
			defineLazyInternal(inst, "values", (zod) => {
				if (zod.def.options.every((o) => o._zod.values)) return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
			});
			defineLazyInternal(inst, "pattern", (zod) => {
				if (zod.def.options.every((o) => o._zod.pattern)) {
					const patterns = zod.def.options.map((o) => o._zod.pattern);
					return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
				}
			});
			const first = def.options.length === 1 ? def.options[0]._zod.run : null;
			inst._zod.parse = (payload, ctx) => {
				if (first) return first(payload, ctx);
				let async = false;
				const results = [];
				for (const option of def.options) {
					const result = option._zod.run({
						value: payload.value,
						issues: []
					}, ctx);
					if (result instanceof Promise) {
						results.push(result);
						async = true;
					} else {
						if (result.issues.length === 0) return result;
						results.push(result);
					}
				}
				if (!async) return handleUnionResults(results, payload, inst, ctx);
				return Promise.all(results).then((results) => {
					return handleUnionResults(results, payload, inst, ctx);
				});
			};
		});
		const $ZodIntersection = /*@__PURE__*/ $constructor("$ZodIntersection", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, ctx) => {
				const input = payload.value;
				const left = def.left._zod.run({
					value: input,
					issues: []
				}, ctx);
				const right = def.right._zod.run({
					value: input,
					issues: []
				}, ctx);
				if (left instanceof Promise || right instanceof Promise) return Promise.all([left, right]).then(([left, right]) => {
					return handleIntersectionResults(payload, left, right);
				});
				return handleIntersectionResults(payload, left, right);
			};
		});
		function mergeValues(a, b) {
			if (a === b) return {
				valid: true,
				data: a
			};
			if (a instanceof Date && b instanceof Date && +a === +b) return {
				valid: true,
				data: a
			};
			if (isPlainObject(a) && isPlainObject(b)) {
				const bKeys = Object.keys(b);
				const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
				const newObj = {
					...a,
					...b
				};
				if (Object.prototype.hasOwnProperty.call(newObj, "__proto__")) delete newObj.__proto__;
				for (const key of sharedKeys) {
					if (key === "__proto__") continue;
					const sharedValue = mergeValues(a[key], b[key]);
					if (!sharedValue.valid) return {
						valid: false,
						mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
					};
					newObj[key] = sharedValue.data;
				}
				return {
					valid: true,
					data: newObj
				};
			}
			if (Array.isArray(a) && Array.isArray(b)) {
				if (a.length !== b.length) return {
					valid: false,
					mergeErrorPath: []
				};
				const newArray = [];
				for (let index = 0; index < a.length; index++) {
					const itemA = a[index];
					const itemB = b[index];
					const sharedValue = mergeValues(itemA, itemB);
					if (!sharedValue.valid) return {
						valid: false,
						mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
					};
					newArray.push(sharedValue.data);
				}
				return {
					valid: true,
					data: newArray
				};
			}
			return {
				valid: false,
				mergeErrorPath: []
			};
		}
		function handleIntersectionResults(result, left, right) {
			const unrecKeys = /* @__PURE__ */ new Map();
			let unrecIssue;
			const keyIssues = /* @__PURE__ */ new Map();
			const collect = (iss, side) => {
				let keys;
				if (iss.code === "unrecognized_keys" && !iss.path?.length) {
					unrecIssue ?? (unrecIssue = iss);
					keys = iss.keys;
				} else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
					const k = String(iss.path[0]);
					if (!keyIssues.has(k)) keyIssues.set(k, iss);
					keys = [k];
				} else return false;
				for (const k of keys) {
					if (!unrecKeys.has(k)) unrecKeys.set(k, {});
					unrecKeys.get(k)[side] = true;
				}
				return true;
			};
			for (const iss of left.issues) if (!collect(iss, "l")) result.issues.push(iss);
			for (const iss of right.issues) if (!collect(iss, "r")) result.issues.push(iss);
			const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
			if (bothKeys.length) {
				const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
				if (aggregated.length) result.issues.push({
					...unrecIssue,
					keys: aggregated
				});
				for (const k of bothKeys) if (!aggregated.includes(k) && keyIssues.has(k)) result.issues.push(keyIssues.get(k));
			}
			const merged = mergeValues(left.value, right.value);
			if (!merged.valid) {
				if (aborted(result)) return result;
				throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
			}
			result.value = merged.data;
			return result;
		}
		const $ZodRecord = /*@__PURE__*/ $constructor("$ZodRecord", (inst, def) => {
			$ZodType.init(inst, def);
			const memo = globalConfig.memoizer;
			memo?.attach(inst);
			inst._zod.parse = (payload, ctx) => {
				const input = payload.value;
				if (!isPlainObject(input)) {
					payload.issues.push({
						expected: "record",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				const proms = [];
				const values = def.keyType._zod.values;
				if (values && !def.partial) {
					payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
					const recordKeys = /* @__PURE__ */ new Set();
					for (const key of values) if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
						recordKeys.add(typeof key === "number" ? key.toString() : key);
						if (key === "__proto__") continue;
						const keyResult = def.keyType._zod.run({
							value: key,
							issues: []
						}, ctx);
						if (keyResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
						if (keyResult.issues.length) {
							payload.issues.push({
								code: "invalid_key",
								origin: "record",
								issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
								input: key,
								path: [key],
								inst
							});
							continue;
						}
						const outKey = keyResult.value;
						if (outKey === "__proto__") continue;
						const result = def.valueType._zod.run({
							value: input[key],
							issues: []
						}, ctx);
						if (result instanceof Promise) proms.push(result.then((result) => {
							if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
							payload.value[outKey] = result.value;
						}));
						else {
							if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
							payload.value[outKey] = result.value;
						}
					}
					let unrecognized;
					for (const key in input) if (!recordKeys.has(key)) {
						if (def.mode === "loose") {
							if (key === "__proto__") continue;
							payload.value[key] = input[key];
						} else {
							unrecognized = unrecognized ?? [];
							unrecognized.push(key);
						}
					}
					if (unrecognized && unrecognized.length > 0) payload.issues.push({
						code: "unrecognized_keys",
						input,
						inst,
						keys: unrecognized,
						continue: true
					});
				} else {
					payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
					let unrecognized;
					for (const key of Reflect.ownKeys(input)) {
						if (key === "__proto__") continue;
						if (!Object.prototype.propertyIsEnumerable.call(input, key)) continue;
						let keyResult = def.keyType._zod.run({
							value: key,
							issues: []
						}, ctx);
						if (keyResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
						if (typeof key === "string" && number$1.test(key) && keyResult.issues.length) {
							const retryResult = def.keyType._zod.run({
								value: Number(key),
								issues: []
							}, ctx);
							if (retryResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
							if (retryResult.issues.length === 0) keyResult = retryResult;
						}
						if (keyResult.issues.length) {
							if (def.mode === "loose") payload.value[key] = input[key];
							else if (values) {
								unrecognized = unrecognized ?? [];
								unrecognized.push(key);
							} else payload.issues.push({
								code: "invalid_key",
								origin: "record",
								issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
								input: key,
								path: [key],
								inst
							});
							continue;
						}
						const outKey = keyResult.value;
						if (outKey === "__proto__") continue;
						const result = def.valueType._zod.run({
							value: input[key],
							issues: []
						}, ctx);
						if (result instanceof Promise) proms.push(result.then((result) => {
							if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
							payload.value[outKey] = result.value;
						}));
						else {
							if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
							payload.value[outKey] = result.value;
						}
					}
					if (unrecognized && unrecognized.length > 0) payload.issues.push({
						code: "unrecognized_keys",
						input,
						inst,
						keys: unrecognized,
						continue: true
					});
				}
				if (proms.length) return Promise.all(proms).then(() => payload);
				return payload;
			};
		});
		const $ZodEnum = /*@__PURE__*/ $constructor("$ZodEnum", (inst, def) => {
			$ZodType.init(inst, def);
			const values = getEnumValues(def.entries);
			const valuesSet = new Set(values);
			inst._zod.values = valuesSet;
			defineLazyInternal(inst, "pattern", (zod) => {
				const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
				return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
			});
			inst._zod.parse = (payload, _ctx) => {
				const input = payload.value;
				if (valuesSet.has(input)) return payload;
				payload.issues.push({
					code: "invalid_value",
					values,
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodLiteral = /*@__PURE__*/ $constructor("$ZodLiteral", (inst, def) => {
			$ZodType.init(inst, def);
			const values = new Set(def.values);
			inst._zod.values = values;
			defineLazyInternal(inst, "pattern", (zod) => {
				const vals = zod.def.values;
				return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
			});
			inst._zod.parse = (payload, _ctx) => {
				const input = payload.value;
				if (values.has(input)) return payload;
				payload.issues.push({
					code: "invalid_value",
					values: def.values,
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodTransform = /*@__PURE__*/ $constructor("$ZodTransform", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "optional";
			globalConfig.memoizer?.guard(inst);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
				const _out = def.transform(payload.value, payload);
				if (ctx.async) return (_out instanceof Promise ? _out : Promise.resolve(_out)).then((output) => {
					payload.value = output;
					return payload;
				});
				if (_out instanceof Promise) throw new $ZodAsyncError();
				payload.value = _out;
				return payload;
			};
		});
		function handleOptionalResult(payload, result) {
			payload.value = result.issues.length ? void 0 : result.value;
			return payload;
		}
		const $ZodOptional = /*@__PURE__*/ $constructor("$ZodOptional", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
			inst._zod.optout = "optional";
			defineLazyInternal(inst, "values", (zod) => {
				const values = zod.def.innerType._zod.values;
				return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
			});
			defineLazyInternal(inst, "pattern", (zod) => {
				const pattern = zod.def.innerType._zod.pattern;
				return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				if (payload.value === void 0) {
					if (def.innerType._zod.optin !== "defaulted") return payload;
					const result = def.innerType._zod.run({
						value: payload.value,
						issues: []
					}, ctx);
					if (result instanceof Promise) return result.then((result) => handleOptionalResult(payload, result));
					return handleOptionalResult(payload, result);
				}
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodExactOptional = /*@__PURE__*/ $constructor("$ZodExactOptional", (inst, def) => {
			$ZodOptional.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
			inst._zod.parse = (payload, ctx) => {
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodNullable = /*@__PURE__*/ $constructor("$ZodNullable", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
			defineLazyInternal(inst, "pattern", (zod) => {
				const pattern = zod.def.innerType._zod.pattern;
				return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
			});
			defineLazyInternal(inst, "values", (zod) => {
				return zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				if (payload.value === null) return payload;
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodDefault = /*@__PURE__*/ $constructor("$ZodDefault", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "defaulted";
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				if (payload.value === void 0) {
					payload.value = def.defaultValue;
					/**
					* $ZodDefault returns the default value immediately in forward direction.
					* It doesn't pass the default value into the validator ("prefault"). There's no reason to pass the default value through validation. The validity of the default is enforced by TypeScript statically. Otherwise, it's the responsibility of the user to ensure the default is valid. In the case of pipes with divergent in/out types, you can specify the default on the `in` schema of your ZodPipe to set a "prefault" for the pipe.   */
					return payload;
				}
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then((result) => handleDefaultResult(result, def));
				return handleDefaultResult(result, def);
			};
		});
		function handleDefaultResult(payload, def) {
			if (payload.value === void 0) payload.value = def.defaultValue;
			return payload;
		}
		const $ZodPrefault = /*@__PURE__*/ $constructor("$ZodPrefault", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "defaulted";
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				if (payload.value === void 0) payload.value = def.defaultValue;
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodNonOptional = /*@__PURE__*/ $constructor("$ZodNonOptional", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => {
				const v = zod.def.innerType._zod.values;
				return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then((result) => handleNonOptionalResult(result, inst));
				return handleNonOptionalResult(result, inst);
			};
		});
		function handleNonOptionalResult(payload, inst) {
			if (!payload.issues.length && payload.value === void 0) payload.issues.push({
				code: "invalid_type",
				expected: "nonoptional",
				input: payload.value,
				inst
			});
			return payload;
		}
		function handleCatchResult(payload, result, def, ctx) {
			if (!result.issues.length) {
				payload.value = result.value;
				if (result.memo) payload.memo = true;
				return payload;
			}
			payload.value = def.catchValue({
				...result,
				value: payload.value,
				error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) },
				input: payload.value
			});
			return payload;
		}
		const $ZodCatch = /*@__PURE__*/ $constructor("$ZodCatch", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				const result = def.innerType._zod.run({
					value: payload.value,
					issues: []
				}, ctx);
				if (result instanceof Promise) return result.then((result) => handleCatchResult(payload, result, def, ctx));
				return handleCatchResult(payload, result, def, ctx);
			};
		});
		const $ZodPipe = /*@__PURE__*/ $constructor("$ZodPipe", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
			defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
			defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") {
					const right = def.out._zod.run(payload, ctx);
					if (right instanceof Promise) return right.then((right) => handlePipeResult(right, def.in, ctx));
					return handlePipeResult(right, def.in, ctx);
				}
				const left = def.in._zod.run(payload, ctx);
				if (left instanceof Promise) return left.then((left) => handlePipeResult(left, def.out, ctx));
				return handlePipeResult(left, def.out, ctx);
			};
		});
		function handlePipeResult(left, next, ctx) {
			if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
				left.aborted = true;
				return left;
			}
			return next._zod.run({
				value: left.value,
				issues: left.issues
			}, ctx);
		}
		const $ZodReadonly = /*@__PURE__*/ $constructor("$ZodReadonly", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then(handleReadonlyResult);
				return handleReadonlyResult(result);
			};
		});
		function handleReadonlyResult(payload) {
			if (!payload.memo) payload.value = Object.freeze(payload.value);
			return payload;
		}
		const $ZodCustom = /*@__PURE__*/ $constructor("$ZodCustom", (inst, def) => {
			$ZodCheck.init(inst, def);
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, _) => {
				return payload;
			};
			inst._zod.check = (payload) => {
				const input = payload.value;
				const r = def.fn(input);
				if (r instanceof Promise) return r.then((r) => handleRefineResult(r, payload, input, inst));
				handleRefineResult(r, payload, input, inst);
			};
		});
		function handleRefineResult(result, payload, input, inst) {
			if (!result) {
				const _iss = {
					code: "custom",
					input,
					inst,
					path: [...inst._zod.def.path ?? []],
					continue: !inst._zod.def.abort
				};
				if (inst._zod.def.params) _iss.params = inst._zod.def.params;
				payload.issues.push(issue(_iss));
			}
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/memoizer.js
		var $ZodCyclicError = class extends Error {
			constructor() {
				super(`Cannot parse a reference cycle that closes through a transform`);
				this.name = "ZodCyclicError";
			}
		};
		/** Keyed off the context object every schema in one parse call already shares. */
		const STATE = "~memo";
		const NO_ISSUES = [];
		function isRef(value) {
			return value !== null && typeof value === "object";
		}
		function cloneIssues(issues) {
			return issues.map((iss) => iss.path ? {
				...iss,
				path: iss.path.slice()
			} : { ...iss });
		}
		const recursive = /*@__PURE__*/ new WeakMap();
		/** What the walk established, in order of certainty: ordered so the strongest answer among children wins. */
		const NONE = 0;
		const ASSUMED = 1;
		const PROVEN = 2;
		/** Whether this schema's subtree contains a cycle, so one parse can re-enter it. */
		function isRecursive(inst, stack, resolve) {
			const cached = recursive.get(inst);
			if (cached !== void 0) return cached ? PROVEN : NONE;
			if (stack.has(inst)) return PROVEN;
			stack.add(inst);
			let result = NONE;
			const check = (child) => {
				if (result !== PROVEN && child?._zod) {
					const answer = isRecursive(child, stack, resolve);
					if (answer > result) result = answer;
				}
			};
			const shape = (sh, spread) => {
				let answer = NONE;
				for (const key of Reflect.ownKeys(sh)) {
					const desc = Object.getOwnPropertyDescriptor(sh, key);
					if (spread && !desc.enumerable) continue;
					const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
					if (child > answer) answer = child;
				}
				return answer;
			};
			const merge = (answer) => {
				if (answer > result) result = answer;
			};
			const def = inst._zod.def;
			switch (def.type) {
				case "object": {
					const raw = rawShape(def);
					merge(raw ? shape(raw, true) : ASSUMED);
					check(def.catchall);
					break;
				}
				case "array":
					check(def.element);
					break;
				case "tuple":
					for (const el of def.items) check(el);
					check(def.rest);
					break;
				case "record":
				case "map":
					check(def.keyType);
					check(def.valueType);
					break;
				case "set":
					check(def.valueType);
					break;
				case "union":
					for (const el of def.options) check(el);
					break;
				case "intersection":
					check(def.left);
					check(def.right);
					break;
				case "optional":
				case "nullable":
				case "default":
				case "prefault":
				case "catch":
				case "readonly":
				case "nonoptional":
				case "promise":
				case "success":
					check(def.innerType);
					break;
				case "pipe":
					check(def.in);
					check(def.out);
					break;
				case "function":
					check(def.input);
					check(def.output);
					break;
				case "lazy": {
					const inner = def._cachedInner ?? (resolve ? inst._zod.innerType : void 0);
					merge(inner ? isRecursive(inner, stack, false) : ASSUMED);
					break;
				}
				case "template_literal":
				case "string":
				case "number":
				case "int":
				case "boolean":
				case "bigint":
				case "symbol":
				case "undefined":
				case "null":
				case "void":
				case "never":
				case "any":
				case "unknown":
				case "date":
				case "nan":
				case "enum":
				case "literal":
				case "file":
				case "transform":
				case "custom": break;
				default: for (const key in def) {
					const desc = Object.getOwnPropertyDescriptor(def, key);
					if (!desc || desc.get) continue;
					const value = desc.value;
					if (!value || typeof value !== "object") continue;
					if (value._zod) check(value);
					else if (Array.isArray(value)) for (const el of value) check(el);
				}
			}
			stack.delete(inst);
			return settle(inst, result);
		}
		/** An assumed answer must not outlive the resolution that settles it, so only a certain one is cached. */
		function settle(inst, answer) {
			if (answer !== ASSUMED) recursive.set(inst, answer === PROVEN);
			return answer;
		}
		function bucketFor(state, inst) {
			let bucket = state.buckets.get(inst);
			if (!bucket) {
				bucket = /* @__PURE__ */ new WeakMap();
				state.buckets.set(inst, bucket);
			}
			return bucket;
		}
		let handoff;
		const open = [];
		const memo = {
			alloc(_inst, payload, empty) {
				const bucket = handoff;
				if (!bucket) return empty;
				handoff = void 0;
				const entry = {
					value: empty,
					issues: null
				};
				bucket.set(payload.value, entry);
				open.push(entry);
				return empty;
			},
			guard(inst) {
				var _a;
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred.push(() => {
					const base = inst._zod.parse;
					const wrapped = (payload, ctx) => {
						if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value)) throw new $ZodCyclicError();
						return base(payload, ctx);
					};
					inst._zod.parse = wrapped;
					if (inst._zod.run === base) inst._zod.run = wrapped;
				});
			},
			attach(inst) {
				var _a;
				let isRecursiveInst;
				let rechecked = false;
				let lastCtx;
				let lastBucket;
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred.push(() => {
					const base = inst._zod.parse;
					const wrapped = (payload, ctx) => {
						if (isRecursiveInst === void 0) {
							const walked = isRecursive(inst, /* @__PURE__ */ new Set(), false);
							if (walked === NONE) {
								inst._zod.parse = base;
								if (inst._zod.run === wrapped) inst._zod.run = base;
								return base(payload, ctx);
							}
							if (walked === PROVEN || rechecked) isRecursiveInst = true;
							else rechecked = true;
						}
						const input = payload.value;
						if (!isRef(input)) return base(payload, ctx);
						let state = ctx[STATE];
						if (!state) {
							state = {
								buckets: /* @__PURE__ */ new WeakMap(),
								backEdges: void 0
							};
							ctx[STATE] = state;
						}
						let bucket;
						if (lastCtx === ctx) bucket = lastBucket;
						else {
							bucket = bucketFor(state, inst);
							lastCtx = ctx;
							lastBucket = bucket;
						}
						const hit = bucket.get(input);
						if (hit) {
							payload.value = hit.value;
							if (hit.issues) {
								if (hit.issues.length) payload.issues.push(...cloneIssues(hit.issues));
							} else {
								payload.memo = true;
								state.backEdges ?? (state.backEdges = /* @__PURE__ */ new WeakSet());
								state.backEdges.add(hit.value);
							}
							return payload;
						}
						handoff = bucket;
						const depth = open.length;
						const result = base(payload, ctx);
						handoff = void 0;
						const entry = open.length > depth ? open.pop() : void 0;
						if (result instanceof Promise) return result.then((r) => {
							if (entry) entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
							return r;
						});
						if (entry) entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
						return result;
					};
					inst._zod.parse = wrapped;
					if (inst._zod.run === base) inst._zod.run = wrapped;
				});
			}
		};
		/** The memoizer that gives containers cycle support. `zod` installs it by default; `zod/mini` opts in with `config({ memoizer: memoizer() })`. */
		function memoizer() {
			return memo;
		}
		/** Whether this value is a node a back-edge resolved to before it finished. */
		function isBackEdge(ctx, value) {
			const backEdges = ctx[STATE]?.backEdges;
			return backEdges !== void 0 && isRef(value) && backEdges.has(value);
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/locales/en.js
		const error = () => {
			const Sizable = {
				string: {
					unit: "characters",
					verb: "to have"
				},
				file: {
					unit: "bytes",
					verb: "to have"
				},
				array: {
					unit: "items",
					verb: "to have"
				},
				set: {
					unit: "items",
					verb: "to have"
				},
				map: {
					unit: "entries",
					verb: "to have"
				}
			};
			function getSizing(origin) {
				return Sizable[origin] ?? null;
			}
			const FormatDictionary = {
				regex: "input",
				email: "email address",
				url: "URL",
				emoji: "emoji",
				uuid: "UUID",
				uuidv4: "UUIDv4",
				uuidv6: "UUIDv6",
				nanoid: "nanoid",
				guid: "GUID",
				cuid: "cuid",
				cuid2: "cuid2",
				ulid: "ULID",
				xid: "XID",
				ksuid: "KSUID",
				datetime: "ISO datetime",
				date: "ISO date",
				time: "ISO time",
				duration: "ISO duration",
				ipv4: "IPv4 address",
				ipv6: "IPv6 address",
				mac: "MAC address",
				cidrv4: "IPv4 range",
				cidrv6: "IPv6 range",
				base64: "base64-encoded string",
				base64url: "base64url-encoded string",
				json_string: "JSON string",
				e164: "E.164 number",
				currency_code: "currency code",
				credit_card: "credit card number",
				iban: "IBAN",
				jwt: "JWT",
				template_literal: "input"
			};
			const TypeDictionary = { nan: "NaN" };
			function getTypeName(type, input) {
				if (type === "number" && typeof input === "number" && !Number.isFinite(input)) return String(input);
				return TypeDictionary[type] ?? type;
			}
			return (issue) => {
				switch (issue.code) {
					case "invalid_type": return `Invalid input: expected ${getTypeName(issue.expected)}, received ${getTypeName(parsedType(issue.input), issue.input)}`;
					case "invalid_value":
						if (issue.values.length === 1) return `Invalid input: expected ${stringifyPrimitive(issue.values[0])}`;
						return `Invalid option: expected one of ${joinValues(issue.values, "|")}`;
					case "too_big": {
						const adj = issue.exact ? "exactly " : issue.inclusive ? "<=" : "<";
						const sizing = getSizing(issue.origin);
						if (sizing) return `Too big: expected ${issue.origin ?? "value"} to have ${adj}${issue.maximum.toString()} ${sizing.unit ?? "elements"}`;
						return `Too big: expected ${issue.origin ?? "value"} to be ${adj}${issue.maximum.toString()}`;
					}
					case "too_small": {
						const adj = issue.exact ? "exactly " : issue.inclusive ? ">=" : ">";
						const sizing = getSizing(issue.origin);
						if (sizing) return `Too small: expected ${issue.origin} to have ${adj}${issue.minimum.toString()} ${sizing.unit}`;
						return `Too small: expected ${issue.origin} to be ${adj}${issue.minimum.toString()}`;
					}
					case "invalid_format": {
						const _issue = issue;
						if (_issue.format === "starts_with") return `Invalid string: must start with "${_issue.prefix}"`;
						if (_issue.format === "ends_with") return `Invalid string: must end with "${_issue.suffix}"`;
						if (_issue.format === "includes") return `Invalid string: must include "${_issue.includes}"`;
						if (_issue.format === "regex") return `Invalid string: must match pattern ${_issue.pattern}`;
						return `Invalid ${FormatDictionary[_issue.format] ?? issue.format}`;
					}
					case "not_multiple_of": return `Invalid number: must be a multiple of ${issue.divisor}`;
					case "unrecognized_keys": return `Unrecognized key${issue.keys.length > 1 ? "s" : ""}: ${joinValues(issue.keys, ", ")}`;
					case "invalid_key": return `Invalid key in ${issue.origin}`;
					case "invalid_union":
						if (issue.options && Array.isArray(issue.options) && issue.options.length > 0) return `Invalid discriminator value. Expected ${issue.options.map((o) => `'${o}'`).join(" | ")}`;
						if (issue.inclusive === false) return "Invalid input: more than one option matched";
						return "Invalid input";
					case "invalid_element": return `Invalid value in ${issue.origin}`;
					default: return `Invalid input`;
				}
			};
		};
		function en_default() {
			return { localeError: error() };
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/registries.js
		var _a;
		var $ZodRegistry = class {
			constructor() {
				this._map = /* @__PURE__ */ new WeakMap();
				this._idmap = /* @__PURE__ */ new Map();
			}
			add(schema, ..._meta) {
				const meta = _meta[0];
				this._map.set(schema, meta);
				if (meta && typeof meta === "object" && "id" in meta) this._idmap.set(meta.id, schema);
				return this;
			}
			clear() {
				this._map = /* @__PURE__ */ new WeakMap();
				this._idmap = /* @__PURE__ */ new Map();
				return this;
			}
			remove(schema) {
				const meta = this._map.get(schema);
				if (meta && typeof meta === "object" && "id" in meta) this._idmap.delete(meta.id);
				this._map.delete(schema);
				return this;
			}
			get(schema) {
				const p = schema._zod.parent;
				if (p) {
					const pm = { ...this.get(p) ?? {} };
					delete pm.id;
					const f = {
						...pm,
						...this._map.get(schema)
					};
					return Object.keys(f).length ? f : void 0;
				}
				return this._map.get(schema);
			}
			has(schema) {
				return this._map.has(schema);
			}
		};
		function registry() {
			return new $ZodRegistry();
		}
		(_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
		const globalRegistry = globalThis.__zod_globalRegistry;
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/api.js
		function snapshotChecks(def) {
			if (def.checks) def.checks = [...def.checks];
			return def;
		}
		// @__NO_SIDE_EFFECTS__
		function _string(Class, params) {
			return new Class(snapshotChecks({
				type: "string",
				...normalizeParams(params)
			}));
		}
		// @__NO_SIDE_EFFECTS__
		function _email(Class, params) {
			return new Class({
				type: "string",
				format: "email",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _guid(Class, params) {
			return new Class({
				type: "string",
				format: "guid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuid(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv4(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v4",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv6(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v6",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv7(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v7",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _url(Class, params) {
			return new Class({
				type: "string",
				format: "url",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _emoji(Class, params) {
			return new Class({
				type: "string",
				format: "emoji",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _nanoid(Class, params) {
			return new Class({
				type: "string",
				format: "nanoid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link _cuid2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		// @__NO_SIDE_EFFECTS__
		function _cuid(Class, params) {
			return new Class({
				type: "string",
				format: "cuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cuid2(Class, params) {
			return new Class({
				type: "string",
				format: "cuid2",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ulid(Class, params) {
			return new Class({
				type: "string",
				format: "ulid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _xid(Class, params) {
			return new Class({
				type: "string",
				format: "xid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ksuid(Class, params) {
			return new Class({
				type: "string",
				format: "ksuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ipv4(Class, params) {
			return new Class({
				type: "string",
				format: "ipv4",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ipv6(Class, params) {
			return new Class({
				type: "string",
				format: "ipv6",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cidrv4(Class, params) {
			return new Class({
				type: "string",
				format: "cidrv4",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cidrv6(Class, params) {
			return new Class({
				type: "string",
				format: "cidrv6",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _base64(Class, params) {
			return new Class({
				type: "string",
				format: "base64",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _base64url(Class, params) {
			return new Class({
				type: "string",
				format: "base64url",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _e164(Class, params) {
			return new Class({
				type: "string",
				format: "e164",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _jwt(Class, params) {
			return new Class({
				type: "string",
				format: "jwt",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDateTime(Class, params) {
			return new Class({
				type: "string",
				format: "datetime",
				check: "string_format",
				offset: false,
				local: false,
				precision: null,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDate(Class, params) {
			return new Class({
				type: "string",
				format: "date",
				check: "string_format",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoTime(Class, params) {
			return new Class({
				type: "string",
				format: "time",
				check: "string_format",
				precision: null,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDuration(Class, params) {
			return new Class({
				type: "string",
				format: "duration",
				check: "string_format",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _number(Class, params) {
			return new Class(snapshotChecks({
				type: "number",
				checks: [],
				...normalizeParams(params)
			}));
		}
		// @__NO_SIDE_EFFECTS__
		function _int(Class, params) {
			return new Class({
				type: "number",
				check: "number_format",
				abort: false,
				format: "safeint",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _boolean(Class, params) {
			return new Class({
				type: "boolean",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _null$1(Class, params) {
			return new Class({
				type: "null",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _unknown(Class) {
			return new Class({ type: "unknown" });
		}
		// @__NO_SIDE_EFFECTS__
		function _never(Class, params) {
			return new Class({
				type: "never",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lt(value, params) {
			return new $ZodCheckLessThan({
				check: "less_than",
				...normalizeParams(params),
				value,
				inclusive: false
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lte(value, params) {
			return new $ZodCheckLessThan({
				check: "less_than",
				...normalizeParams(params),
				value,
				inclusive: true
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _gt(value, params) {
			return new $ZodCheckGreaterThan({
				check: "greater_than",
				...normalizeParams(params),
				value,
				inclusive: false
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _gte(value, params) {
			return new $ZodCheckGreaterThan({
				check: "greater_than",
				...normalizeParams(params),
				value,
				inclusive: true
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _multipleOf(value, params) {
			return new $ZodCheckMultipleOf({
				check: "multiple_of",
				...normalizeParams(params),
				value
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _maxLength(maximum, params) {
			return new $ZodCheckMaxLength({
				check: "max_length",
				...normalizeParams(params),
				maximum
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _minLength(minimum, params) {
			return new $ZodCheckMinLength({
				check: "min_length",
				...normalizeParams(params),
				minimum
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _length(length, params) {
			return new $ZodCheckLengthEquals({
				check: "length_equals",
				...normalizeParams(params),
				length
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _regex(pattern, params) {
			return new $ZodCheckRegex({
				check: "string_format",
				format: "regex",
				...normalizeParams(params),
				pattern
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lowercase(params) {
			return new $ZodCheckLowerCase({
				check: "string_format",
				format: "lowercase",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uppercase(params) {
			return new $ZodCheckUpperCase({
				check: "string_format",
				format: "uppercase",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _includes(includes, params) {
			return new $ZodCheckIncludes({
				check: "string_format",
				format: "includes",
				...normalizeParams(params),
				includes
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _startsWith(prefix, params) {
			return new $ZodCheckStartsWith({
				check: "string_format",
				format: "starts_with",
				...normalizeParams(params),
				prefix
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _endsWith(suffix, params) {
			return new $ZodCheckEndsWith({
				check: "string_format",
				format: "ends_with",
				...normalizeParams(params),
				suffix
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _overwrite(tx) {
			return new $ZodCheckOverwrite({
				check: "overwrite",
				tx
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _normalize(form) {
			return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
		}
		// @__NO_SIDE_EFFECTS__
		function _trim() {
			return /* @__PURE__ */ _overwrite((input) => input.trim());
		}
		// @__NO_SIDE_EFFECTS__
		function _toLowerCase() {
			return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
		}
		// @__NO_SIDE_EFFECTS__
		function _toUpperCase() {
			return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
		}
		// @__NO_SIDE_EFFECTS__
		function _slugify() {
			return /* @__PURE__ */ _overwrite((input) => slugify(input));
		}
		// @__NO_SIDE_EFFECTS__
		function _array(Class, element, params) {
			return new Class({
				type: "array",
				element,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _refine(Class, fn, _params) {
			return new Class({
				type: "custom",
				check: "custom",
				fn,
				...normalizeParams(_params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _superRefine(fn, params) {
			const ch = /* @__PURE__ */ _check((payload) => {
				payload.addIssue = (issue$2) => {
					if (typeof issue$2 === "string") payload.issues.push(issue(issue$2, payload.value, ch._zod.def));
					else {
						const _issue = issue$2;
						if (_issue.fatal) _issue.continue = false;
						_issue.code ?? (_issue.code = "custom");
						if (!("input" in _issue)) _issue.input = payload.value;
						_issue.inst ?? (_issue.inst = ch);
						_issue.continue ?? (_issue.continue = !ch._zod.def.abort);
						payload.issues.push(issue(_issue));
					}
				};
				return fn(payload.value, payload);
			}, params);
			return ch;
		}
		// @__NO_SIDE_EFFECTS__
		function _check(fn, params) {
			const ch = new $ZodCheck({
				check: "custom",
				...normalizeParams(params)
			});
			ch._zod.check = fn;
			return ch;
		}
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/to-json-schema.js
		function assignProps(target, ...sources) {
			for (const source of sources) for (const key of Reflect.ownKeys(source)) if (Object.prototype.propertyIsEnumerable.call(source, key)) assignProp(target, key, source[key]);
			return target;
		}
		function initializeContext(params) {
			let target = params?.target ?? "draft-2020-12";
			if (target === "draft-4") target = "draft-04";
			if (target === "draft-7") target = "draft-07";
			return {
				processors: params.processors ?? {},
				metadataRegistry: params?.metadata ?? globalRegistry,
				target,
				unrepresentable: params?.unrepresentable ?? "throw",
				override: params?.override ?? (() => {}),
				io: params?.io ?? "output",
				counter: 0,
				seen: /* @__PURE__ */ new Map(),
				sharedDefsExtractedFor: void 0,
				sharedEmitDoneFor: void 0,
				cycles: params?.cycles ?? "ref",
				reused: params?.reused ?? "inline",
				intersections: [],
				deferred: [],
				external: params?.external ?? void 0
			};
		}
		/**
		* Applies the `unrepresentable` setting at a site that has no JSON Schema equivalent. Throws
		* `message` unless the setting (or the handler's return value) says otherwise. Returns `true` if a
		* custom JSON Schema was written into `json`, in which case the caller must not write its own.
		*/
		function handleUnrepresentable(schema, ctx, json, params, message) {
			const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({
				zodSchema: schema,
				path: params.path,
				message
			}) : ctx.unrepresentable;
			if (result === "any") return false;
			if (result === void 0 || result === "throw") throw new Error(message);
			Object.assign(json, result);
			return true;
		}
		function processSchema(schema, ctx, _params = {
			path: [],
			schemaPath: []
		}) {
			var _a;
			const def = schema._zod.def;
			const seen = ctx.seen.get(schema);
			if (seen) {
				seen.count++;
				if (_params.schemaPath.includes(schema)) seen.cycle = _params.path;
				return seen.schema;
			}
			const result = {
				schema: {},
				count: 1,
				cycle: void 0,
				path: _params.path
			};
			ctx.seen.set(schema, result);
			ctx.sharedDefsExtractedFor = void 0;
			ctx.sharedEmitDoneFor = void 0;
			const overrideSchema = schema._zod.toJSONSchema?.();
			if (overrideSchema) result.schema = overrideSchema;
			else {
				const params = {
					..._params,
					schemaPath: [..._params.schemaPath, schema],
					path: _params.path
				};
				if (schema._zod.processJSONSchema) schema._zod.processJSONSchema(ctx, result.schema, params);
				else {
					const _json = result.schema;
					const processor = ctx.processors[def.type];
					if (!processor) throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
					processor(schema, ctx, _json, params);
				}
				const parent = schema._zod.parent;
				if (parent) {
					if (!result.ref) result.ref = parent;
					processSchema(parent, ctx, params);
					ctx.seen.get(parent).isParent = true;
				}
			}
			const meta = ctx.metadataRegistry.get(schema);
			if (meta) assignProps(result.schema, meta);
			if (ctx.io === "input" && isTransforming(schema)) {
				delete result.schema.examples;
				delete result.schema.default;
			}
			if (ctx.io === "input" && "_prefault" in result.schema) (_a = result.schema).default ?? (_a.default = result.schema._prefault);
			delete result.schema._prefault;
			return ctx.seen.get(schema).schema;
		}
		function encodeJSONPointerSegment(segment) {
			return segment.replace(/~/g, "~0").replace(/\//g, "~1");
		}
		function extractDefs(ctx, schema) {
			const root = ctx.seen.get(schema);
			if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
			if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external) return;
			const idToSchema = /* @__PURE__ */ new Map();
			for (const entry of ctx.seen.entries()) {
				const id = ctx.metadataRegistry.get(entry[0])?.id;
				if (id) {
					const existing = idToSchema.get(id);
					if (existing && existing !== entry[0]) throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
					idToSchema.set(id, entry[0]);
				}
			}
			const makeURI = (entry) => {
				const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
				if (ctx.external) {
					const externalId = ctx.external.registry.get(entry[0])?.id;
					const uriGenerator = ctx.external.uri ?? ((id) => id);
					if (externalId) return { ref: uriGenerator(externalId) };
					const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
					entry[1].defId = id;
					return {
						defId: id,
						ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}`
					};
				}
				const uriPrefix = `#`;
				const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
				if (entry[1] === root && !entry[1].schema.id) return { ref: uriPrefix };
				const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
				return {
					defId,
					ref: defUriPrefix + encodeJSONPointerSegment(defId)
				};
			};
			const extractToDef = (entry) => {
				if (entry[1].schema.$ref) return;
				const seen = entry[1];
				const { ref, defId } = makeURI(entry);
				seen.def = { ...seen.schema };
				if (defId) seen.defId = defId;
				const schema = seen.schema;
				for (const key in schema) delete schema[key];
				schema.$ref = ref;
			};
			if (ctx.cycles === "throw") for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (seen.cycle) throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
			}
			for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (schema === entry[0]) {
					extractToDef(entry);
					continue;
				}
				if (ctx.external) {
					const ext = ctx.external.registry.get(entry[0])?.id;
					if (schema !== entry[0] && ext) {
						extractToDef(entry);
						continue;
					}
				}
				if (ctx.metadataRegistry.get(entry[0])?.id) {
					extractToDef(entry);
					continue;
				}
				if (seen.cycle) {
					extractToDef(entry);
					continue;
				}
				if (seen.count > 1) {
					if (ctx.reused === "ref") extractToDef(entry);
				}
			}
			if (ctx.external) ctx.sharedDefsExtractedFor = ctx.external;
		}
		/** Rewrites `anyOf: [{type: "a"}, {type: "b"}]` to `type: ["a", "b"]`, which every JSON Schema draft treats as equivalent and most consumers render far better for the nullable case. Only branches that are a bare type assertion qualify — anything carrying a constraint, `$ref`, `const` or metadata is left alone. Runs after `flattenRef`, so a branch an override decorated or `$defs` extraction turned into a `$ref` is no longer bare and correctly stays in `anyOf`. `oneOf` is excluded: `integer` and `number` overlap, so "exactly one" and "at least one" are not the same there. OpenAPI 3.0 is excluded: its `type` must be a single string. */
		function compactTypeUnion(schema) {
			const options = schema.anyOf;
			if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0) return;
			const types = [];
			for (const option of options) {
				if (!option || typeof option !== "object") return;
				compactTypeUnion(option);
				const keys = Object.keys(option);
				if (keys.length !== 1 || keys[0] !== "type") return;
				const type = option.type;
				for (const member of Array.isArray(type) ? type : [type]) {
					if (typeof member !== "string") return;
					if (!types.includes(member)) types.push(member);
				}
			}
			delete schema.anyOf;
			schema.type = types.length === 1 ? types[0] : types;
		}
		/** Keywords `foldIntersection` knows how to combine. Anything else — `$ref`, `patternProperties`,
		* an annotation like `description` — makes a member unfoldable, so a constraint this does not
		* understand leaves the `allOf` alone instead of being silently dropped or misattributed. */
		const FOLDABLE_KEYS = /* @__PURE__ */ new Set([
			"type",
			"properties",
			"required",
			"additionalProperties"
		]);
		const UNION_KEYS = ["oneOf", "anyOf"];
		/** A member's constraint on a key it does not declare itself. A `catchall` states one; `false`, an absent `additionalProperties`, and the empty schema a loose object emits state nothing. */
		function undeclaredConstraint(member) {
			const extra = member.additionalProperties;
			if (extra === void 0 || extra === false || typeof extra !== "object" || extra === null) return null;
			return Object.keys(extra).length ? extra : null;
		}
		/** Combines object members into the single object they describe together, or returns `null` if any of them carries a keyword outside {@link FOLDABLE_KEYS}. */
		function foldObjects(members) {
			const objects = [];
			for (const member of members) {
				if (typeof member !== "object" || member.type !== "object") return null;
				for (const key in member) if (!FOLDABLE_KEYS.has(key)) return null;
				objects.push(member);
			}
			const properties = {};
			const required = /* @__PURE__ */ new Set();
			for (const object of objects) {
				for (const key in object.properties) {
					if (Object.prototype.hasOwnProperty.call(properties, key)) continue;
					const parts = [];
					for (const other of objects) {
						const part = other.properties?.[key] ?? undeclaredConstraint(other);
						if (part === null || part === void 0) continue;
						if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part))) parts.push(part);
					}
					assignProp(properties, key, parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts });
				}
				for (const key of object.required ?? []) required.add(key);
			}
			const folded = {
				type: "object",
				properties
			};
			if (required.size) folded.required = [...required];
			if (objects.every((object) => object.additionalProperties === false)) folded.additionalProperties = false;
			else {
				const constraints = [];
				for (const object of objects) {
					const constraint = undeclaredConstraint(object);
					if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint))) constraints.push(constraint);
				}
				if (constraints.length === 1) folded.additionalProperties = constraints[0];
				else if (constraints.length > 1) folded.additionalProperties = { allOf: constraints };
			}
			return folded;
		}
		/** `additionalProperties` in an `allOf` member sees only that member's own `properties`, so two
		* closed object members reject each other's keys and the schema validates nothing. Zod's parser
		* pools the key sets instead — `handleIntersectionResults` reports a key as unrecognized only when
		* *every* side rejects it — so the emitted schema has to pool them too, and folding the members
		* into one object is the encoding that says so on every target.
		*
		* This runs from `finalize`, after `extractDefs`, which is what keeps it clear of the `$ref`
		* machinery: a member extracted into `$defs` is already a `$ref` by now and declines to fold, so it
		* keeps its reference and its own closedness rather than being inlined as a stale copy. */
		function foldIntersection(json) {
			const allOf = json.allOf;
			if (!Array.isArray(allOf) || allOf.length < 2) return;
			for (const key of FOLDABLE_KEYS) if (key in json) return;
			const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
			let folded = null;
			if (!unions.length) folded = foldObjects(allOf);
			else {
				const union = unions[0];
				const keyword = UNION_KEYS.find((k) => Array.isArray(union[k]));
				if (Object.keys(union).length !== 1) return;
				const rest = allOf.filter((m) => m !== union);
				const branches = union[keyword].map((branch) => foldObjects([...rest, branch]));
				if (branches.some((b) => !b)) return;
				folded = { [keyword]: branches };
			}
			if (!folded) return;
			delete json.allOf;
			assignProps(json, folded);
		}
		function finalize(ctx, schema) {
			const root = ctx.seen.get(schema);
			if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
			const flattenRef = (zodSchema) => {
				const seen = ctx.seen.get(zodSchema);
				if (seen.ref === null) return;
				const schema = seen.def ?? seen.schema;
				const _cached = { ...schema };
				const ref = seen.ref;
				seen.ref = null;
				if (ref) {
					flattenRef(ref);
					const refSeen = ctx.seen.get(ref);
					const refSchema = refSeen.schema;
					if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
						schema.allOf = schema.allOf ?? [];
						schema.allOf.push(refSchema);
					} else assignProps(schema, refSchema);
					assignProps(schema, _cached);
					if (zodSchema._zod.parent === ref) for (const key in schema) {
						if (key === "$ref" || key === "allOf") continue;
						if (!(key in _cached)) delete schema[key];
					}
					if (refSchema.$ref && refSeen.def) for (const key in schema) {
						if (key === "$ref" || key === "allOf") continue;
						if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) delete schema[key];
					}
				}
				const parent = zodSchema._zod.parent;
				if (parent && parent !== ref) {
					flattenRef(parent);
					const parentSeen = ctx.seen.get(parent);
					if (parentSeen?.schema.$ref) {
						schema.$ref = parentSeen.schema.$ref;
						if (parentSeen.def) for (const key in schema) {
							if (key === "$ref" || key === "allOf") continue;
							if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) delete schema[key];
						}
					}
				}
				ctx.override({
					zodSchema,
					jsonSchema: schema,
					path: seen.path ?? []
				});
			};
			if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
				for (const entry of [...ctx.seen.entries()].reverse()) flattenRef(entry[0]);
				if (ctx.target !== "openapi-3.0") for (const entry of ctx.seen.entries()) compactTypeUnion(entry[1].def ?? entry[1].schema);
				for (const rewrite of ctx.deferred) rewrite();
				if (ctx.intersections.length) {
					const carriers = /* @__PURE__ */ new Map();
					for (const seen of ctx.seen.values()) for (const json of [seen.schema, seen.def]) {
						const allOf = json?.allOf;
						if (!Array.isArray(allOf)) continue;
						const existing = carriers.get(allOf);
						if (existing) existing.push(json);
						else carriers.set(allOf, [json]);
					}
					for (const allOf of ctx.intersections) for (const json of carriers.get(allOf) ?? []) foldIntersection(json);
				}
			}
			const result = {};
			if (ctx.target === "draft-2020-12") result.$schema = "https://json-schema.org/draft/2020-12/schema";
			else if (ctx.target === "draft-07") result.$schema = "http://json-schema.org/draft-07/schema#";
			else if (ctx.target === "draft-04") result.$schema = "http://json-schema.org/draft-04/schema#";
			else if (ctx.target === "openapi-3.0") {}
			if (ctx.external?.uri) {
				const id = ctx.external.registry.get(schema)?.id;
				if (!id) throw new Error("Schema is missing an `id` property");
				result.$id = ctx.external.uri(id);
			}
			assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
			const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
			if (rootMetaId !== void 0 && result.id === rootMetaId) delete result.id;
			const defs = ctx.external?.defs ?? {};
			if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (seen.def && seen.defId) {
					if (seen.def.id === seen.defId) delete seen.def.id;
					assignProp(defs, seen.defId, seen.def);
				}
			}
			if (ctx.external) ctx.sharedEmitDoneFor = ctx.external;
			if (ctx.external) {} else if (Object.keys(defs).length > 0) {
				if (ctx.target === "draft-2020-12") result.$defs = defs;
				else result.definitions = defs;
			}
			try {
				const finalized = JSON.parse(JSON.stringify(result));
				Object.defineProperty(finalized, "~standard", {
					value: {
						...schema["~standard"],
						jsonSchema: {
							input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
							output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
						}
					},
					enumerable: false,
					writable: false
				});
				return finalized;
			} catch (_err) {
				throw new Error("Error converting schema to JSON.");
			}
		}
		function isTransforming(_schema, _ctx) {
			const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
			if (ctx.seen.has(_schema)) return false;
			ctx.seen.add(_schema);
			const def = _schema._zod.def;
			if (def.type === "transform") return true;
			if (def.type === "array") return isTransforming(def.element, ctx);
			if (def.type === "set") return isTransforming(def.valueType, ctx);
			if (def.type === "lazy") return isTransforming(def.getter(), ctx);
			if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") return isTransforming(def.innerType, ctx);
			if (def.type === "intersection") return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
			if (def.type === "record" || def.type === "map") return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
			if (def.type === "pipe") {
				if (_schema._zod.traits.has("$ZodCodec")) return true;
				return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
			}
			if (def.type === "object") {
				for (const key in def.shape) if (isTransforming(def.shape[key], ctx)) return true;
				return false;
			}
			if (def.type === "union") {
				for (const option of def.options) if (isTransforming(option, ctx)) return true;
				return false;
			}
			if (def.type === "tuple") {
				for (const item of def.items) if (isTransforming(item, ctx)) return true;
				if (def.rest && isTransforming(def.rest, ctx)) return true;
				return false;
			}
			return false;
		}
		/**
		* Creates a toJSONSchema method for a schema instance.
		* This encapsulates the logic of initializing context, processing, extracting defs, and finalizing.
		*/
		const createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
			const ctx = initializeContext({
				...params,
				processors
			});
			processSchema(schema, ctx);
			extractDefs(ctx, schema);
			return finalize(ctx, schema);
		};
		const createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
			const { libraryOptions, target } = params ?? {};
			const ctx = initializeContext({
				...libraryOptions ?? {},
				target,
				io,
				processors
			});
			processSchema(schema, ctx);
			extractDefs(ctx, schema);
			return finalize(ctx, schema);
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/core/json-schema-processors.js
		const narrowMin = (agg, key, value) => {
			if (agg[key] === void 0 || value > agg[key]) agg[key] = value;
		};
		const narrowMax = (agg, key, value) => {
			if (agg[key] === void 0 || value < agg[key]) agg[key] = value;
		};
		const narrowBoth = (agg, value) => {
			narrowMin(agg, "minimum", value);
			narrowMax(agg, "maximum", value);
		};
		const addDivisor = (agg, value) => {
			agg.multipleOf ?? (agg.multipleOf = []);
			if (!agg.multipleOf.includes(value)) agg.multipleOf.push(value);
		};
		const addPattern = (agg, pattern) => {
			agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set());
			agg.patterns.add(pattern);
		};
		const intersectMime = (agg, mime) => {
			agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
		};
		const setFormat = (agg, format) => {
			agg.format = format;
			if (format.includes("int")) agg.isInt = true;
		};
		const minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
		const maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
		const formatContributor = (ranges) => (agg, def) => {
			setFormat(agg, def.format);
			const [minimum, maximum] = ranges[def.format];
			narrowMin(agg, "minimum", minimum);
			narrowMax(agg, "maximum", maximum);
		};
		const contributors = {
			greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
			less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
			multiple_of: (agg, def) => addDivisor(agg, def.value),
			number_format: formatContributor(NUMBER_FORMAT_RANGES),
			bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
			min_length: minContributor,
			max_length: maxContributor,
			length_equals: (agg, def) => narrowBoth(agg, def.length),
			min_size: minContributor,
			max_size: maxContributor,
			size_equals: (agg, def) => narrowBoth(agg, def.size),
			string_format: (agg, def) => {
				setFormat(agg, def.format);
				if (def.pattern) addPattern(agg, def.pattern);
				if (def.format === "base64" || def.format === "base64url") agg.contentEncoding = def.format;
				if (def.local || def.precision === -1) agg.laxFormat = true;
			},
			mime_type: (agg, def) => intersectMime(agg, def.mime)
		};
		function aggregateChecks(schema) {
			const agg = {};
			const def = schema._zod.def;
			const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
			for (const ch of list) contributors[ch._zod.def.check]?.(agg, ch._zod.def);
			const bag = schema._zod.bag;
			if (bag.minimum !== void 0) narrowMin(agg, "minimum", bag.minimum);
			if (bag.exclusiveMinimum !== void 0) narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
			if (bag.maximum !== void 0) narrowMax(agg, "maximum", bag.maximum);
			if (bag.exclusiveMaximum !== void 0) narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
			if (bag.multipleOf !== void 0) addDivisor(agg, bag.multipleOf);
			if (bag.format !== void 0) {
				agg.format ?? (agg.format = bag.format);
				if (bag.format.includes("int")) agg.isInt = true;
			}
			if (bag.mime) intersectMime(agg, bag.mime);
			for (const pattern of bag.patterns ?? []) addPattern(agg, pattern);
			return agg;
		}
		const formatMap = {
			guid: "uuid",
			url: "uri",
			datetime: "date-time",
			json_string: "json-string",
			regex: ""
		};
		const exactPatterns = /* @__PURE__ */ new Map([[base64Charset, base64], [base64urlCharset, base64url]]);
		const exactPattern = (p) => exactPatterns.get(p) ?? p;
		const stringProcessor = (schema, ctx, _json, _params) => {
			const json = _json;
			json.type = "string";
			const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
			if (typeof minimum === "number") json.minLength = minimum;
			if (typeof maximum === "number") json.maxLength = maximum;
			if (format) {
				json.format = formatMap[format] ?? format;
				if (json.format === "") delete json.format;
				if (format === "time" || laxFormat) delete json.format;
			}
			if (contentEncoding) json.contentEncoding = contentEncoding;
			if (patterns && patterns.size > 0) {
				const patternList = [...patterns].map(exactPattern);
				if (patternList.length === 1) json.pattern = patternList[0].source;
				else if (patternList.length > 1) json.allOf = [...patternList.map((regex) => ({
					...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
					pattern: regex.source
				}))];
			}
		};
		const numberProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
			json.type = isInt ? "integer" : "number";
			const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
			const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
			const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
			if (exMin) {
				if (legacy) {
					json.minimum = exclusiveMinimum;
					json.exclusiveMinimum = true;
				} else json.exclusiveMinimum = exclusiveMinimum;
			} else if (typeof minimum === "number") json.minimum = minimum;
			if (exMax) {
				if (legacy) {
					json.maximum = exclusiveMaximum;
					json.exclusiveMaximum = true;
				} else json.exclusiveMaximum = exclusiveMaximum;
			} else if (typeof maximum === "number") json.maximum = maximum;
			if (multipleOf) {
				const divisors = /* @__PURE__ */ new Set();
				for (const divisor of multipleOf) if (Number.isFinite(divisor) && divisor !== 0) divisors.add(Math.abs(divisor));
				else handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
				const [first, ...rest] = divisors;
				if (first !== void 0) json.multipleOf = first;
				if (rest.length) json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
			}
		};
		const booleanProcessor = (_schema, _ctx, json, _params) => {
			json.type = "boolean";
		};
		const nullProcessor = (_schema, ctx, json, _params) => {
			if (ctx.target === "openapi-3.0") {
				json.type = "string";
				json.nullable = true;
				json.enum = [null];
			} else json.type = "null";
		};
		const neverProcessor = (_schema, _ctx, json, _params) => {
			json.not = {};
		};
		const enumProcessor = (schema, _ctx, json, _params) => {
			const def = schema._zod.def;
			const values = getEnumValues(def.entries);
			if (values.length === 0) {
				json.not = {};
				return;
			}
			if (values.every((v) => typeof v === "number")) json.type = "number";
			if (values.every((v) => typeof v === "string")) json.type = "string";
			json.enum = values;
		};
		const literalProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			if (def.values.length === 0) {
				json.not = {};
				return;
			}
			const vals = [];
			for (const val of def.values) if (val === void 0) {
				if (handleUnrepresentable(schema, ctx, json, params, "Literal `undefined` cannot be represented in JSON Schema")) return;
			} else if (typeof val === "bigint") {
				if (handleUnrepresentable(schema, ctx, json, params, "BigInt literals cannot be represented in JSON Schema")) return;
				vals.push(Number(val));
			} else vals.push(val);
			if (vals.length === 0) {} else if (vals.length === 1) {
				const val = vals[0];
				json.type = val === null ? "null" : typeof val;
				if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") json.enum = [val];
				else json.const = val;
			} else {
				if (vals.every((v) => typeof v === "number")) json.type = "number";
				if (vals.every((v) => typeof v === "string")) json.type = "string";
				if (vals.every((v) => typeof v === "boolean")) json.type = "boolean";
				if (vals.every((v) => v === null)) json.type = "null";
				json.enum = vals;
			}
		};
		const customProcessor = (schema, ctx, json, params) => {
			handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
		};
		const transformProcessor = (schema, ctx, json, params) => {
			handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
		};
		const arrayProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const def = schema._zod.def;
			const { minimum, maximum } = aggregateChecks(schema);
			if (typeof minimum === "number") json.minItems = minimum;
			if (typeof maximum === "number") json.maxItems = maximum;
			json.type = "array";
			json.items = processSchema(def.element, ctx, {
				...params,
				path: [...params.path, "items"]
			});
		};
		function inputOptin(schema) {
			const def = schema._zod.def;
			if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) return inputOptin(def.out);
			if (def.type === "catch") return inputOptin(def.innerType);
			return schema._zod.optin;
		}
		const objectProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const def = schema._zod.def;
			const shape = def.shape;
			if (Object.getOwnPropertySymbols(shape).length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) return;
			json.type = "object";
			json.properties = {};
			for (const key in shape) assignProp(json.properties, key, processSchema(shape[key], ctx, {
				...params,
				path: [
					...params.path,
					"properties",
					key
				]
			}));
			const requiredKeys = [];
			for (const key of Object.keys(shape)) {
				const field = def.shape[key];
				if (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) requiredKeys.push(key);
			}
			if (requiredKeys.length > 0) json.required = requiredKeys;
			if (def.catchall?._zod.def.type === "never") json.additionalProperties = false;
			else if (!def.catchall) {
				if (ctx.io === "output") json.additionalProperties = false;
			} else if (def.catchall) json.additionalProperties = processSchema(def.catchall, ctx, {
				...params,
				path: [...params.path, "additionalProperties"]
			});
		};
		const unionProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const isExclusive = def.inclusive === false;
			const options = def.options.map((x, i) => processSchema(x, ctx, {
				...params,
				path: [
					...params.path,
					isExclusive ? "oneOf" : "anyOf",
					i
				]
			}));
			if (isExclusive) json.oneOf = options;
			else json.anyOf = options;
		};
		const intersectionProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const a = processSchema(def.left, ctx, {
				...params,
				path: [
					...params.path,
					"allOf",
					0
				]
			});
			const b = processSchema(def.right, ctx, {
				...params,
				path: [
					...params.path,
					"allOf",
					1
				]
			});
			const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
			const allOf = [...isSimpleIntersection(a) ? a.allOf : [a], ...isSimpleIntersection(b) ? b.allOf : [b]];
			json.allOf = allOf;
			ctx.intersections.push(allOf);
		};
		/** JSON object keys are always strings, so a numeric record key schema is re-expressed over the
		* numeric-string form the record parser matches. Deferred to `finalize`, after the flatten: a key
		* behind a wrapper only carries its own `type` before then, and a union key only has its branches.
		*
		* A numeric bound cannot apply to a property name, so `minimum` and its siblings are dropped rather
		* than carried over: keeping them beside `type: "string"` reproduces the match-nothing schema this
		* exists to fix. A key that carries one therefore emits wider than the record parses — `z.record(z.number().min(5), V)`
		* accepts `"3"` — which is the deliberate trade, since throwing on it would reject an ordinary schema
		* outright. */
		function stringifyKeyNames(bySchema, json, visited) {
			if (json.$ref) {
				if (visited.has(json)) return json;
				visited.add(json);
				const def = bySchema.get(json)?.def;
				if (!def) return json;
				const inlined = stringifyKeyNames(bySchema, def, visited);
				return inlined === def ? json : inlined;
			}
			for (const keyword of ["anyOf", "oneOf"]) {
				const branches = json[keyword];
				if (!Array.isArray(branches)) continue;
				const mapped = branches.map((branch) => stringifyKeyNames(bySchema, branch, visited));
				if (mapped.some((branch, i) => branch !== branches[i])) json = {
					...json,
					[keyword]: mapped
				};
			}
			const types = Array.isArray(json.type) ? json.type : [json.type];
			const numericType = !types.includes("string") && types.some((t) => t === "number" || t === "integer");
			const values = json.enum ?? (json.const !== void 0 ? [json.const] : void 0);
			if (!numericType && !values?.some((v) => typeof v === "number")) return json;
			const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, format, id, ...rest } = json;
			if (rest.enum) rest.enum = rest.enum.map((v) => typeof v === "number" ? String(v) : v);
			else if (typeof rest.const === "number") rest.const = String(rest.const);
			if (!numericType) return rest;
			rest.type = "string";
			if (!values) rest.pattern = (types.includes("number") ? number$1 : integer).source;
			return rest;
		}
		/** Every record of one conversion, so the carriers are found in a single pass rather than once per record. */
		const pendingRecords = /* @__PURE__ */ new WeakMap();
		function rewriteKeyNames(ctx) {
			const bySchema = /* @__PURE__ */ new Map();
			for (const entry of ctx.seen.values()) if (entry.def && !bySchema.has(entry.schema)) bySchema.set(entry.schema, entry);
			const rewrites = /* @__PURE__ */ new Map();
			for (const record of pendingRecords.get(ctx) ?? []) {
				const seen = ctx.seen.get(record);
				const names = (seen?.def ?? seen?.schema)?.propertyNames;
				if (!names || names === true || rewrites.has(names)) continue;
				const rewritten = stringifyKeyNames(bySchema, names, /* @__PURE__ */ new Set());
				if (rewritten !== names) rewrites.set(names, rewritten);
			}
			if (!rewrites.size) return;
			for (const entry of ctx.seen.values()) for (const carrier of [entry.schema, entry.def]) {
				const rewritten = carrier && rewrites.get(carrier.propertyNames);
				if (rewritten) carrier.propertyNames = rewritten;
			}
		}
		const recordProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const def = schema._zod.def;
			json.type = "object";
			const keyType = def.keyType;
			const patterns = aggregateChecks(keyType).patterns;
			if (def.mode === "loose" && patterns && patterns.size > 0) {
				const valueSchema = processSchema(def.valueType, ctx, {
					...params,
					path: [
						...params.path,
						"patternProperties",
						"*"
					]
				});
				json.patternProperties = {};
				for (const pattern of patterns) assignProp(json.patternProperties, exactPattern(pattern).source, valueSchema);
			} else {
				if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
					json.propertyNames = processSchema(def.keyType, ctx, {
						...params,
						path: [...params.path, "propertyNames"]
					});
					let pending = pendingRecords.get(ctx);
					if (!pending) {
						pending = [];
						pendingRecords.set(ctx, pending);
						ctx.deferred.push(() => rewriteKeyNames(ctx));
					}
					pending.push(schema);
				}
				json.additionalProperties = processSchema(def.valueType, ctx, {
					...params,
					path: [...params.path, "additionalProperties"]
				});
			}
			const keyValues = keyType._zod.values;
			const omittableOnInput = ctx.io === "input" && inputOptin(def.valueType) !== void 0;
			if (keyValues && !def.partial && !omittableOnInput) {
				const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
				if (validKeyValues.length > 0) json.required = validKeyValues.map(String);
			}
		};
		const nullableProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const inner = processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			if (ctx.target === "openapi-3.0") {
				seen.ref = def.innerType;
				json.nullable = true;
			} else json.anyOf = [inner, { type: "null" }];
		};
		const nonoptionalProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
		};
		/** Round-trips a default value through JSON so the emitted schema is guaranteed to be valid JSON.
		* A BigInt has no reliable encoding, so it goes through `unrepresentable` like any other
		* unrepresentable value. Returns a sentinel when the caller must not write a default of its own. */
		const UNREPRESENTABLE_DEFAULT = Symbol();
		function serializeDefaultValue(value, schema, ctx, json, params) {
			let unrepresentable = false;
			const serialized = JSON.stringify(value, (_, val) => {
				if (typeof val !== "bigint") return val;
				unrepresentable = true;
				return null;
			});
			if (!unrepresentable) return JSON.parse(serialized);
			handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
			return UNREPRESENTABLE_DEFAULT;
		}
		const defaultProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
			if (value !== UNREPRESENTABLE_DEFAULT) json.default = value;
		};
		const prefaultProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			if (ctx.io !== "input") return;
			const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
			if (value !== UNREPRESENTABLE_DEFAULT) json._prefault = value;
		};
		const catchProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			let catchValue;
			try {
				catchValue = def.catchValue(void 0);
			} catch {
				handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
				return;
			}
			json.default = catchValue;
		};
		const pipeProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			const inIsTransform = def.in._zod.traits.has("$ZodTransform");
			const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
			processSchema(innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = innerType;
		};
		const readonlyProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			json.readOnly = true;
		};
		const optionalProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
		};
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/classic/errors.js
		const _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
		function _lazyMethod(proto, key, make) {
			Object.defineProperty(proto, key, {
				configurable: true,
				enumerable: false,
				get() {
					const value = make(this);
					Object.defineProperty(this, key, {
						value,
						configurable: true,
						writable: true
					});
					return value;
				},
				set(value) {
					Object.defineProperty(this, key, {
						value,
						configurable: true,
						writable: true
					});
				}
			});
		}
		const initializer = (inst, issues) => {
			$ZodError.init(inst, issues);
			inst.name = "ZodError";
			const proto = Object.getPrototypeOf(inst);
			if (_installedErrorProtos.has(proto)) return;
			_installedErrorProtos.add(proto);
			_lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
			_lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
			_lazyMethod(proto, "addIssue", (self) => (issue) => {
				self.issues.push(issue);
				self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
			});
			_lazyMethod(proto, "addIssues", (self) => (issues) => {
				self.issues.push(...issues);
				self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
			});
			Object.defineProperty(proto, "isEmpty", {
				configurable: true,
				enumerable: false,
				get() {
					return this.issues.length === 0;
				}
			});
		};
		const ZodRealError = /*@__PURE__*/ $constructor("ZodError", initializer, void 0, { Parent: Error });
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/classic/parse.js
		const parse = /* @__PURE__ */ _parse(ZodRealError);
		const parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
		const safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
		const safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
		const encode = /* @__PURE__ */ _encode(ZodRealError);
		const decode = /* @__PURE__ */ _decode(ZodRealError);
		const encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
		const decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
		const safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
		const safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
		const safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
		const safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
		//#endregion
		//#region node_modules/.pnpm/zod@4.6.6/node_modules/zod/v4/classic/schemas.js
		function _ensureDefaultLocale() {
			if (!globalConfig.localeError) config(en_default());
		}
		function _ensureDefaultMemoizer() {
			if (!globalConfig.memoizer) config({ memoizer: memoizer() });
		}
		const ZodType = /*@__PURE__*/ $constructor("ZodType", (inst, def) => {
			_ensureDefaultLocale();
			$ZodType.init(inst, def);
			inst.def = def;
			inst.type = def.type;
			return inst;
		}, {
			check(...chks) {
				const def = this.def;
				return this.clone(mergeDefs(def, { checks: [...def.checks ?? [], ...chks.map((ch) => typeof ch === "function" ? { _zod: {
					check: ch,
					def: { check: "custom" },
					onattach: []
				} } : ch)] }), { parent: true });
			},
			with(...chks) {
				return this.check(...chks);
			},
			clone(def, params) {
				return clone(this, def, params);
			},
			brand() {
				return this;
			},
			register(reg, meta) {
				reg.add(this, meta);
				return this;
			},
			refine(check, params) {
				return this.check(refine(check, params));
			},
			superRefine(refinement, params) {
				return this.check(superRefine(refinement, params));
			},
			overwrite(fn) {
				return this.check(/* @__PURE__ */ _overwrite(fn));
			},
			optional() {
				return optional(this);
			},
			exactOptional() {
				return exactOptional(this);
			},
			nullable() {
				return nullable(this);
			},
			nullish() {
				return optional(nullable(this));
			},
			nonoptional(params) {
				return nonoptional(this, params);
			},
			array() {
				return array(this);
			},
			or(arg) {
				return union([this, arg]);
			},
			and(arg) {
				return intersection(this, arg);
			},
			transform(tx) {
				return pipe(this, transform(tx));
			},
			default(d) {
				return _default(this, d);
			},
			prefault(d) {
				return prefault(this, d);
			},
			catch(params) {
				return _catch(this, params);
			},
			pipe(target) {
				return pipe(this, target);
			},
			readonly() {
				return readonly(this);
			},
			describe(description) {
				const cl = this.clone();
				globalRegistry.add(cl, { description });
				return cl;
			},
			meta(...args) {
				if (args.length === 0) return globalRegistry.get(this);
				const cl = this.clone();
				globalRegistry.add(cl, args[0]);
				return cl;
			},
			isOptional() {
				return this.safeParse(void 0).success;
			},
			isNullable() {
				return this.safeParse(null).success;
			},
			apply(fn, ...args) {
				return args.length === 0 ? fn(this) : fn(this, ...args);
			},
			get "~standard"() {
				return hide(this, "~standard", {
					...standardProps(this),
					jsonSchema: {
						input: createStandardJSONSchemaMethod(this, "input"),
						output: createStandardJSONSchemaMethod(this, "output")
					}
				});
			},
			set "~standard"(value) {
				own(this, "~standard", value);
			},
			parse: function _parse(data, params) {
				return parse(this, data, params, { callee: _parse });
			},
			parseAsync: async function _parseAsync(data, params) {
				return await parseAsync(this, data, params, { callee: _parseAsync });
			},
			safeParse(data, params) {
				return safeParse(this, data, params);
			},
			async safeParseAsync(data, params) {
				return safeParseAsync(this, data, params);
			},
			get spa() {
				return this?.safeParseAsync;
			},
			set spa(value) {
				own(this, "spa", value);
			},
			validate(data, params) {
				return validate(this, data, params);
			},
			validateAsync(data, params) {
				return validateAsync$1(this, data, params);
			},
			encode: function _encode(data, params) {
				return encode(this, data, params, { callee: _encode });
			},
			decode: function _decode(data, params) {
				return decode(this, data, params, { callee: _decode });
			},
			encodeAsync: async function _encodeAsync(data, params) {
				return await encodeAsync(this, data, params, { callee: _encodeAsync });
			},
			decodeAsync: async function _decodeAsync(data, params) {
				return await decodeAsync(this, data, params, { callee: _decodeAsync });
			},
			safeEncode(data, params) {
				return safeEncode(this, data, params);
			},
			safeDecode(data, params) {
				return safeDecode(this, data, params);
			},
			async safeEncodeAsync(data, params) {
				return safeEncodeAsync(this, data, params);
			},
			async safeDecodeAsync(data, params) {
				return safeDecodeAsync(this, data, params);
			},
			toJSONSchema(params) {
				return createToJSONSchemaMethod(this, {})(params);
			},
			get description() {
				return globalRegistry.get(this)?.description;
			},
			get _def() {
				return this._zod.def;
			}
		});
		/** @internal */
		const _ZodString = /*@__PURE__*/ $constructor("_ZodString", (inst, def) => {
			$ZodString.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
		}, /*@__PURE__*/ derived({
			format: (inst) => aggregateChecks(inst).format ?? null,
			minLength: (inst) => aggregateChecks(inst).minimum ?? null,
			maxLength: (inst) => aggregateChecks(inst).maximum ?? null
		}, {
			regex(...args) {
				return this.check(/* @__PURE__ */ _regex(...args));
			},
			includes(...args) {
				return this.check(/* @__PURE__ */ _includes(...args));
			},
			startsWith(...args) {
				return this.check(/* @__PURE__ */ _startsWith(...args));
			},
			endsWith(...args) {
				return this.check(/* @__PURE__ */ _endsWith(...args));
			},
			min(...args) {
				return this.check(/* @__PURE__ */ _minLength(...args));
			},
			max(...args) {
				return this.check(/* @__PURE__ */ _maxLength(...args));
			},
			length(...args) {
				return this.check(/* @__PURE__ */ _length(...args));
			},
			nonempty(...args) {
				return this.check(/* @__PURE__ */ _minLength(1, ...args));
			},
			lowercase(params) {
				return this.check(/* @__PURE__ */ _lowercase(params));
			},
			uppercase(params) {
				return this.check(/* @__PURE__ */ _uppercase(params));
			},
			trim() {
				return this.check(/* @__PURE__ */ _trim());
			},
			normalize(...args) {
				return this.check(/* @__PURE__ */ _normalize(...args));
			},
			toLowerCase() {
				return this.check(/* @__PURE__ */ _toLowerCase());
			},
			toUpperCase() {
				return this.check(/* @__PURE__ */ _toUpperCase());
			},
			slugify() {
				return this.check(/* @__PURE__ */ _slugify());
			}
		}));
		const ZodString = /*@__PURE__*/ $constructor("ZodString", (inst, def) => {
			$ZodString.init(inst, def);
			_ZodString.init(inst, def);
		}, {
			email(params) {
				return this.check(/* @__PURE__ */ _email(ZodEmail, params));
			},
			url(params) {
				return this.check(/* @__PURE__ */ _url(ZodURL, params));
			},
			jwt(params) {
				return this.check(/* @__PURE__ */ _jwt(ZodJWT, params));
			},
			emoji(params) {
				return this.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
			},
			guid(params) {
				return this.check(/* @__PURE__ */ _guid(ZodGUID, params));
			},
			uuid(params) {
				return this.check(/* @__PURE__ */ _uuid(ZodUUID, params));
			},
			uuidv4(params) {
				return this.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
			},
			uuidv6(params) {
				return this.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
			},
			uuidv7(params) {
				return this.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
			},
			nanoid(params) {
				return this.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
			},
			cuid(params) {
				return this.check(/* @__PURE__ */ _cuid(ZodCUID, params));
			},
			cuid2(params) {
				return this.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
			},
			ulid(params) {
				return this.check(/* @__PURE__ */ _ulid(ZodULID, params));
			},
			base64(params) {
				return this.check(/* @__PURE__ */ _base64(ZodBase64, params));
			},
			base64url(params) {
				return this.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
			},
			xid(params) {
				return this.check(/* @__PURE__ */ _xid(ZodXID, params));
			},
			ksuid(params) {
				return this.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
			},
			ipv4(params) {
				return this.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
			},
			ipv6(params) {
				return this.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
			},
			cidrv4(params) {
				return this.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
			},
			cidrv6(params) {
				return this.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
			},
			e164(params) {
				return this.check(/* @__PURE__ */ _e164(ZodE164, params));
			},
			datetime(params) {
				return this.check(/* @__PURE__ */ _isoDateTime(ZodISODateTime, params));
			},
			date(params) {
				return this.check(/* @__PURE__ */ _isoDate(ZodISODate, params));
			},
			time(params) {
				return this.check(/* @__PURE__ */ _isoTime(ZodISOTime, params));
			},
			duration(params) {
				return this.check(/* @__PURE__ */ _isoDuration(ZodISODuration, params));
			}
		});
		function string(params) {
			return /* @__PURE__ */ _string(ZodString, params);
		}
		const ZodStringFormat = /*@__PURE__*/ $constructor("ZodStringFormat", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			_ZodString.init(inst, def);
		});
		const ZodISODateTime = /*@__PURE__*/ $constructor("ZodISODateTime", (inst, def) => {
			$ZodISODateTime.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISODate = /*@__PURE__*/ $constructor("ZodISODate", (inst, def) => {
			$ZodISODate.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISOTime = /*@__PURE__*/ $constructor("ZodISOTime", (inst, def) => {
			$ZodISOTime.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISODuration = /*@__PURE__*/ $constructor("ZodISODuration", (inst, def) => {
			$ZodISODuration.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodEmail = /*@__PURE__*/ $constructor("ZodEmail", (inst, def) => {
			$ZodEmail.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodGUID = /*@__PURE__*/ $constructor("ZodGUID", (inst, def) => {
			$ZodGUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodUUID = /*@__PURE__*/ $constructor("ZodUUID", (inst, def) => {
			$ZodUUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodURL = /*@__PURE__*/ $constructor("ZodURL", (inst, def) => {
			$ZodURL.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodEmoji = /*@__PURE__*/ $constructor("ZodEmoji", (inst, def) => {
			$ZodEmoji.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodNanoID = /*@__PURE__*/ $constructor("ZodNanoID", (inst, def) => {
			$ZodNanoID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link ZodCUID2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const ZodCUID = /*@__PURE__*/ $constructor("ZodCUID", (inst, def) => {
			$ZodCUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCUID2 = /*@__PURE__*/ $constructor("ZodCUID2", (inst, def) => {
			$ZodCUID2.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodULID = /*@__PURE__*/ $constructor("ZodULID", (inst, def) => {
			$ZodULID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodXID = /*@__PURE__*/ $constructor("ZodXID", (inst, def) => {
			$ZodXID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodKSUID = /*@__PURE__*/ $constructor("ZodKSUID", (inst, def) => {
			$ZodKSUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodIPv4 = /*@__PURE__*/ $constructor("ZodIPv4", (inst, def) => {
			$ZodIPv4.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodIPv6 = /*@__PURE__*/ $constructor("ZodIPv6", (inst, def) => {
			$ZodIPv6.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCIDRv4 = /*@__PURE__*/ $constructor("ZodCIDRv4", (inst, def) => {
			$ZodCIDRv4.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCIDRv6 = /*@__PURE__*/ $constructor("ZodCIDRv6", (inst, def) => {
			$ZodCIDRv6.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodBase64 = /*@__PURE__*/ $constructor("ZodBase64", (inst, def) => {
			$ZodBase64.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodBase64URL = /*@__PURE__*/ $constructor("ZodBase64URL", (inst, def) => {
			$ZodBase64URL.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodE164 = /*@__PURE__*/ $constructor("ZodE164", (inst, def) => {
			$ZodE164.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodJWT = /*@__PURE__*/ $constructor("ZodJWT", (inst, def) => {
			$ZodJWT.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodNumber = /*@__PURE__*/ $constructor("ZodNumber", (inst, def) => {
			$ZodNumber.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
			inst.isFinite = true;
		}, /*@__PURE__*/ derived({
			minValue: (inst) => {
				const { minimum, exclusiveMinimum } = aggregateChecks(inst);
				return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
			},
			maxValue: (inst) => {
				const { maximum, exclusiveMaximum } = aggregateChecks(inst);
				return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
			},
			isInt: (inst) => {
				const { isInt, multipleOf } = aggregateChecks(inst);
				return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
			},
			format: (inst) => aggregateChecks(inst).format ?? null
		}, {
			gt(value, params) {
				return this.check(/* @__PURE__ */ _gt(value, params));
			},
			gte(value, params) {
				return this.check(/* @__PURE__ */ _gte(value, params));
			},
			min(value, params) {
				return this.check(/* @__PURE__ */ _gte(value, params));
			},
			lt(value, params) {
				return this.check(/* @__PURE__ */ _lt(value, params));
			},
			lte(value, params) {
				return this.check(/* @__PURE__ */ _lte(value, params));
			},
			max(value, params) {
				return this.check(/* @__PURE__ */ _lte(value, params));
			},
			int(params) {
				return this.check(int(params));
			},
			safe(params) {
				return this.check(int(params));
			},
			positive(params) {
				return this.check(/* @__PURE__ */ _gt(0, params));
			},
			nonnegative(params) {
				return this.check(/* @__PURE__ */ _gte(0, params));
			},
			negative(params) {
				return this.check(/* @__PURE__ */ _lt(0, params));
			},
			nonpositive(params) {
				return this.check(/* @__PURE__ */ _lte(0, params));
			},
			multipleOf(value, params) {
				return this.check(/* @__PURE__ */ _multipleOf(value, params));
			},
			step(value, params) {
				return this.check(/* @__PURE__ */ _multipleOf(value, params));
			},
			finite() {
				return this;
			}
		}));
		function number(params) {
			return /* @__PURE__ */ _number(ZodNumber, params);
		}
		const ZodNumberFormat = /*@__PURE__*/ $constructor("ZodNumberFormat", (inst, def) => {
			$ZodNumberFormat.init(inst, def);
			ZodNumber.init(inst, def);
		});
		function int(params) {
			return /* @__PURE__ */ _int(ZodNumberFormat, params);
		}
		const ZodBoolean = /*@__PURE__*/ $constructor("ZodBoolean", (inst, def) => {
			$ZodBoolean.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
		});
		function boolean(params) {
			return /* @__PURE__ */ _boolean(ZodBoolean, params);
		}
		const ZodNull = /*@__PURE__*/ $constructor("ZodNull", (inst, def) => {
			$ZodNull.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
		});
		function _null(params) {
			return /* @__PURE__ */ _null$1(ZodNull, params);
		}
		const ZodUnknown = /*@__PURE__*/ $constructor("ZodUnknown", (inst, def) => {
			$ZodUnknown.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => void 0;
		});
		function unknown() {
			return /* @__PURE__ */ _unknown(ZodUnknown);
		}
		const ZodNever = /*@__PURE__*/ $constructor("ZodNever", (inst, def) => {
			$ZodNever.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
		});
		function never(params) {
			return /* @__PURE__ */ _never(ZodNever, params);
		}
		const ZodArray = /*@__PURE__*/ $constructor("ZodArray", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodArray.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
			inst.element = def.element;
		}, {
			min(n, params) {
				return this.check(/* @__PURE__ */ _minLength(n, params));
			},
			nonempty(params) {
				return this.check(/* @__PURE__ */ _minLength(1, params));
			},
			max(n, params) {
				return this.check(/* @__PURE__ */ _maxLength(n, params));
			},
			length(n, params) {
				return this.check(/* @__PURE__ */ _length(n, params));
			},
			unwrap() {
				return this.element;
			}
		});
		function array(element, params) {
			return /* @__PURE__ */ _array(ZodArray, element, params);
		}
		const ZodObject = /*@__PURE__*/ $constructor("ZodObject", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodObjectJIT.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
			installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
		}, {
			keyof() {
				return _enum(Object.keys(this._zod.def.shape));
			},
			catchall(catchall) {
				return this.clone(mergeDefs(this._zod.def, { catchall }));
			},
			passthrough() {
				return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
			},
			loose() {
				return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
			},
			strict() {
				return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
			},
			strip() {
				return this.clone(mergeDefs(this._zod.def, { catchall: void 0 }));
			},
			extend(incoming) {
				return extend(this, incoming);
			},
			safeExtend(incoming) {
				return safeExtend(this, incoming);
			},
			merge(other) {
				return merge(this, other);
			},
			pick(mask) {
				return pick(this, mask);
			},
			omit(mask) {
				return omit(this, mask);
			},
			partial(...args) {
				return partial(ZodOptional, this, args[0]);
			},
			exactPartial(...args) {
				return partial(ZodExactOptional, this, args[0], "exactPartial");
			},
			required(...args) {
				return required(ZodNonOptional, this, args[0]);
			}
		});
		function object(shape, params) {
			const def = {
				type: "object",
				shape: shape ?? {},
				...normalizeParams(params)
			};
			return new ZodObject(def);
		}
		const ZodUnion = /*@__PURE__*/ $constructor("ZodUnion", (inst, def) => {
			$ZodUnion.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
			inst.options = def.options;
		});
		function union(options, params) {
			return new ZodUnion({
				type: "union",
				options,
				...normalizeParams(params)
			});
		}
		const ZodIntersection = /*@__PURE__*/ $constructor("ZodIntersection", (inst, def) => {
			$ZodIntersection.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
		});
		function intersection(left, right) {
			return new ZodIntersection({
				type: "intersection",
				left,
				right
			});
		}
		const ZodRecord = /*@__PURE__*/ $constructor("ZodRecord", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodRecord.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
			inst.keyType = def.keyType;
			inst.valueType = def.valueType;
		});
		function record(keyType, valueType, params) {
			if (!valueType || !valueType._zod) return new ZodRecord({
				type: "record",
				keyType: string(),
				valueType: keyType,
				...normalizeParams(valueType)
			});
			return new ZodRecord({
				type: "record",
				keyType,
				valueType,
				...normalizeParams(params)
			});
		}
		const ZodEnum = /*@__PURE__*/ $constructor("ZodEnum", (inst, def) => {
			$ZodEnum.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
			inst.enum = def.entries;
			inst.options = [...inst._zod.values];
			const keys = new Set(Object.keys(def.entries));
			inst.extract = (values, params) => {
				const newEntries = {};
				for (const value of values) if (keys.has(value)) newEntries[value] = def.entries[value];
				else throw new Error(`Key ${value} not found in enum`);
				return new ZodEnum({
					...def,
					checks: [],
					...normalizeParams(params),
					entries: newEntries
				});
			};
			inst.exclude = (values, params) => {
				const newEntries = { ...def.entries };
				for (const value of values) if (keys.has(value)) delete newEntries[value];
				else throw new Error(`Key ${value} not found in enum`);
				return new ZodEnum({
					...def,
					checks: [],
					...normalizeParams(params),
					entries: newEntries
				});
			};
		});
		function _enum(values, params) {
			const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
			return new ZodEnum({
				type: "enum",
				entries,
				...normalizeParams(params)
			});
		}
		const ZodLiteral = /*@__PURE__*/ $constructor("ZodLiteral", (inst, def) => {
			$ZodLiteral.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
			inst.values = new Set(def.values);
			Object.defineProperty(inst, "value", { get() {
				if (def.values.length > 1) throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
				return def.values[0];
			} });
		});
		function literal(value, params) {
			return new ZodLiteral({
				type: "literal",
				values: Array.isArray(value) ? value : [value],
				...normalizeParams(params)
			});
		}
		const ZodTransform = /*@__PURE__*/ $constructor("ZodTransform", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodTransform.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
			inst._zod.parse = (payload, _ctx) => {
				if (_ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
				payload.addIssue = (issue$1) => {
					if (typeof issue$1 === "string") payload.issues.push(issue(issue$1, payload.value, def));
					else {
						const _issue = issue$1;
						if (_issue.fatal) _issue.continue = false;
						_issue.code ?? (_issue.code = "custom");
						if (!("input" in _issue)) _issue.input = payload.value;
						_issue.inst ?? (_issue.inst = inst);
						payload.issues.push(issue(_issue));
					}
				};
				const output = def.transform(payload.value, payload);
				if (output instanceof Promise) return output.then((output) => {
					payload.value = output;
					return payload;
				});
				payload.value = output;
				return payload;
			};
		});
		function transform(fn) {
			return new ZodTransform({
				type: "transform",
				transform: fn
			});
		}
		const ZodOptional = /*@__PURE__*/ $constructor("ZodOptional", (inst, def) => {
			$ZodOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function optional(innerType) {
			return new ZodOptional({
				type: "optional",
				innerType
			});
		}
		const ZodExactOptional = /*@__PURE__*/ $constructor("ZodExactOptional", (inst, def) => {
			$ZodExactOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function exactOptional(innerType) {
			return new ZodExactOptional({
				type: "optional",
				innerType
			});
		}
		const ZodNullable = /*@__PURE__*/ $constructor("ZodNullable", (inst, def) => {
			$ZodNullable.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function nullable(innerType) {
			return new ZodNullable({
				type: "nullable",
				innerType
			});
		}
		const ZodDefault = /*@__PURE__*/ $constructor("ZodDefault", (inst, def) => {
			$ZodDefault.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
			inst.removeDefault = inst.unwrap;
		});
		function _default(innerType, defaultValue) {
			return new ZodDefault({
				type: "default",
				innerType,
				get defaultValue() {
					return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
				}
			});
		}
		const ZodPrefault = /*@__PURE__*/ $constructor("ZodPrefault", (inst, def) => {
			$ZodPrefault.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function prefault(innerType, defaultValue) {
			return new ZodPrefault({
				type: "prefault",
				innerType,
				get defaultValue() {
					return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
				}
			});
		}
		const ZodNonOptional = /*@__PURE__*/ $constructor("ZodNonOptional", (inst, def) => {
			$ZodNonOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function nonoptional(innerType, params) {
			return new ZodNonOptional({
				type: "nonoptional",
				innerType,
				...normalizeParams(params)
			});
		}
		const ZodCatch = /*@__PURE__*/ $constructor("ZodCatch", (inst, def) => {
			$ZodCatch.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
			inst.removeCatch = inst.unwrap;
		});
		function _catch(innerType, catchValue) {
			return new ZodCatch({
				type: "catch",
				innerType,
				catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
			});
		}
		const ZodPipe = /*@__PURE__*/ $constructor("ZodPipe", (inst, def) => {
			$ZodPipe.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
			inst.in = def.in;
			inst.out = def.out;
		});
		function pipe(in_, out) {
			return new ZodPipe({
				type: "pipe",
				in: in_,
				out
			});
		}
		const ZodReadonly = /*@__PURE__*/ $constructor("ZodReadonly", (inst, def) => {
			$ZodReadonly.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function readonly(innerType) {
			return new ZodReadonly({
				type: "readonly",
				innerType
			});
		}
		const ZodCustom = /*@__PURE__*/ $constructor("ZodCustom", (inst, def) => {
			$ZodCustom.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
		});
		function refine(fn, _params = {}) {
			return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
		}
		function superRefine(fn, params) {
			return /* @__PURE__ */ _superRefine(fn, params);
		}
		//#endregion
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
		//#region src/client/remote.ts
		/** The client Remote contribution for the `mcpPanel` namespace. */
		const MCP_PANEL_REMOTE = Object.freeze({
			package: "dsh-mcp-panel",
			descriptors: MCP_PANEL_INVOCATIONS
		});
		//#endregion
		//#region src/client/styles.ts
		/**
		* Scoped stylesheet for the MCP tab. Standalone client bundles cannot use the
		* in-repo CSS-module pipeline, so the sheet ships as a string and is
		* installed effect-scoped into a `<style data-dsh-mcp-panel>` element.
		* Every selector is scoped under `[data-dsh-mcp-panel]` and uses theme
		* design tokens only, so it follows both color schemes.
		*
		* @module dsh-mcp-panel/client/styles
		*/
		/** Live installations of the panel stylesheet (one element, many mounts). */
		let liveInstalls = 0;
		/**
		* One `<style>` installation; returns the exact disposer that releases it.
		* Ownership is counted across mounts: the element is created once, any live
		* install keeps it, and only the last disposer removes it — an earlier unmount
		* can no longer pull the sheet out from under a surviving mount, and the
		* disposer is idempotent.
		*/
		function installPanelStyles() {
			let disposed = false;
			liveInstalls += 1;
			let element = document.querySelector("style[data-dsh-mcp-panel]");
			if (element === null) {
				element = document.createElement("style");
				element.dataset.dshMcpPanel = "";
				element.textContent = PANEL_CSS;
				document.head.append(element);
			}
			return () => {
				if (disposed) return;
				disposed = true;
				liveInstalls -= 1;
				if (liveInstalls <= 0) {
					liveInstalls = 0;
					element?.remove();
				}
			};
		}
		/** The panel stylesheet, scoped and token-driven. */
		const PANEL_CSS = `
[data-dsh-mcp-panel] .dmcp-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
[data-dsh-mcp-panel] .dmcp-status {
  color: var(--dsw-alias-label-secondary);
  margin: 0;
}
[data-dsh-mcp-panel] .dmcp-failure {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
}
[data-dsh-mcp-panel] .dmcp-failure button {
  font: inherit;
  cursor: pointer;
}
[data-dsh-mcp-panel] .dmcp-failure-detail {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
[data-dsh-mcp-panel] .dmcp-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
[data-dsh-mcp-panel] .dmcp-heading {
  margin: 4px 0 0;
  font-size: 1em;
  color: var(--dsw-alias-label-primary);
}
[data-dsh-mcp-panel] .dmcp-summary {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
[data-dsh-mcp-panel] .dmcp-server-filter {
  flex: 1 1 180px;
  min-width: 0;
}
[data-dsh-mcp-panel] .dmcp-action {
  font: inherit;
  cursor: pointer;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 4px;
  padding: 4px 10px;
}
[data-dsh-mcp-panel] .dmcp-action:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}
[data-dsh-mcp-panel] .dmcp-cards {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
[data-dsh-mcp-panel] .dmcp-card {
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
}
[data-dsh-mcp-panel] .dmcp-card-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  color: var(--dsw-alias-label-primary);
  padding: 10px 12px;
  cursor: pointer;
}
[data-dsh-mcp-panel] .dmcp-card-content:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}
[data-dsh-mcp-panel] .dmcp-tool-filter {
  font: inherit;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 4px;
  padding: 4px 8px;
}
[data-dsh-mcp-panel] .dmcp-probe-now {
  align-self: flex-start;
  font: inherit;
  cursor: pointer;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 4px;
  padding: 4px 10px;
}
[data-dsh-mcp-panel] .dmcp-probe-now:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}
[data-dsh-mcp-panel] .dmcp-probe-now:disabled {
  opacity: 0.6;
  cursor: default;
}
[data-dsh-mcp-panel] .dmcp-card-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
[data-dsh-mcp-panel] .dmcp-card-trailing {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
[data-dsh-mcp-panel] .dmcp-tool-count {
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
[data-dsh-mcp-panel] .dmcp-card-details {
  border-top: 1px solid var(--dsw-alias-border-l2);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
[data-dsh-mcp-panel] .dmcp-details {
  margin: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
}
[data-dsh-mcp-panel] .dmcp-details dt {
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-details dd {
  margin: 0;
  overflow-wrap: anywhere;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
}
[data-dsh-mcp-panel] .dmcp-error-text {
  color: var(--dsw-alias-state-error-primary);
}
[data-dsh-mcp-panel] .dmcp-target {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-tools {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-tools li {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
[data-dsh-mcp-panel] .dmcp-tool-description {
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
[data-dsh-mcp-panel] .dmcp-tool-schema {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 4px;
  padding: 6px 8px;
}
[data-dsh-mcp-panel] .dmcp-tool-schema pre {
  max-height: 220px;
  overflow: auto;
}
[data-dsh-mcp-panel] .dmcp-history {
  margin: 4px 0 0;
  padding-left: 18px;
  max-height: 160px;
  overflow: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 0.9em;
}
[data-dsh-mcp-panel] .dmcp-history code {
  color: var(--dsw-alias-label-primary);
}
[data-dsh-mcp-panel] .dmcp-derived-note,
[data-dsh-mcp-panel] .dmcp-patch-hint {
  color: var(--dsw-alias-label-secondary);
  margin: 0;
  overflow-wrap: anywhere;
}
[data-dsh-mcp-panel] .dmcp-probes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-probe {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
[data-dsh-mcp-panel] .dmcp-probe-time {
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
}
[data-dsh-mcp-panel] .dmcp-probe-detail {
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
  flex: 1 1 100%;
}
[data-dsh-mcp-panel] .dmcp-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.85em;
  white-space: nowrap;
  border: 1px solid currentColor;
}
[data-dsh-mcp-panel] .dmcp-badge[data-tone='ok'] {
  color: var(--dsw-alias-state-success-primary);
}
[data-dsh-mcp-panel] .dmcp-badge[data-tone='warn'] {
  color: var(--dsw-alias-state-warn-primary);
}
[data-dsh-mcp-panel] .dmcp-badge[data-tone='error'] {
  color: var(--dsw-alias-state-error-primary);
}
[data-dsh-mcp-panel] .dmcp-badge[data-tone='muted'] {
  color: var(--dsw-alias-label-tertiary);
}
[data-dsh-mcp-panel] .dmcp-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
[data-dsh-mcp-panel] .dmcp-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-1);
  padding: 12px;
}
[data-dsh-mcp-panel] .dmcp-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
[data-dsh-mcp-panel] .dmcp-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.9em;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-field input,
[data-dsh-mcp-panel] .dmcp-field select,
[data-dsh-mcp-panel] .dmcp-field textarea {
  font: inherit;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 4px;
  padding: 4px 8px;
}
[data-dsh-mcp-panel] .dmcp-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9em;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-map {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 4px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}
[data-dsh-mcp-panel] .dmcp-map legend {
  font-size: 0.9em;
  color: var(--dsw-alias-label-secondary);
  padding: 0 4px;
}
[data-dsh-mcp-panel] .dmcp-map-row {
  display: flex;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-map-row input {
  font: inherit;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 4px;
  padding: 4px 8px;
  min-width: 0;
}
[data-dsh-mcp-panel] .dmcp-map-key {
  flex: 1 1 40%;
}
[data-dsh-mcp-panel] .dmcp-map-value {
  flex: 2 1 60%;
}
[data-dsh-mcp-panel] .dmcp-editor-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
[data-dsh-mcp-panel] .dmcp-action:disabled {
  opacity: 0.6;
  cursor: default;
}
[data-dsh-mcp-panel] .dmcp-danger {
  color: var(--dsw-alias-state-error-primary);
  border-color: currentColor;
}
[data-dsh-mcp-panel] .dmcp-confirm {
  color: var(--dsw-alias-state-warn-primary);
  border-color: currentColor;
}
[data-dsh-mcp-panel] .dmcp-patch {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
[data-dsh-mcp-panel] .dmcp-fragment {
  margin: 0;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  overflow: auto;
  max-height: 240px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: var(--dsw-alias-font-mono, monospace);
  font-size: 0.85em;
}
[data-dsh-mcp-panel] .dmcp-notice {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
[data-dsh-mcp-panel] .dmcp-warn-text {
  color: var(--dsw-alias-state-warn-primary);
}
[data-dsh-mcp-panel] .dmcp-health {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
[data-dsh-mcp-panel] .dmcp-health-title {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-health-list {
  list-style: disc;
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--dsw-alias-label-primary);
}
[data-dsh-mcp-panel] .dmcp-diag-code {
  color: var(--dsw-alias-label-tertiary);
}
[data-dsh-mcp-panel] .dmcp-remove {
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid var(--dsw-alias-state-error-primary);
  border-radius: 4px;
  padding: 8px;
}
[data-dsh-mcp-panel] .dmcp-trial {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--dsw-alias-border-l2);
  padding-top: 12px;
}
[data-dsh-mcp-panel] .dmcp-trial-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: flex-end;
}
[data-dsh-mcp-panel] .dmcp-trial-row .dmcp-field {
  flex: 1 1 180px;
  min-width: 0;
}
[data-dsh-mcp-panel] .dmcp-trial-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-trial-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
}
[data-dsh-mcp-panel] .dmcp-trial-call {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-alias-font-mono, monospace);
  font-size: 0.85em;
}
[data-dsh-mcp-panel] .dmcp-trial-json {
  max-height: 320px;
}
[data-dsh-mcp-panel] .dmcp-capabilities {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-capabilities-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
[data-dsh-mcp-panel] .dmcp-capabilities-list li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
[data-dsh-mcp-panel] .dmcp-resources {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--dmcp-border, rgba(127, 127, 127, 0.25));
}
[data-dsh-mcp-panel] .dmcp-resources .dmcp-editor-actions {
  flex-wrap: wrap;
}
[data-dsh-mcp-panel] .dmcp-resource-uri {
  flex: 1 1 220px;
  min-width: 160px;
  padding: 4px 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85em;
}
`;
		//#endregion
		//#region src/client/index.ts
		/** Dictionary namespace owned by this plugin. */
		const NS = "settings.mcpPanel";
		/** Plugin name: matches the package name, the graph row id, and the bundle id. */
		const name = "dsh-mcp-panel";
		/** Services the console reads; `remote.mcpPanel` appears once this plugin mounts its contribution. */
		const inject = [
			"slots",
			"locale",
			"remote",
			"sessions"
		];
		/** Settings-page slot name declared by the current Desktop line. */
		const TAB_SLOT_SETTINGS = "settings.plugins.tab";
		/** Plugin Manager page slot name declared by the 0.2.2/0.2.3 dev line. */
		const TAB_SLOT_LEGACY = "plugins.tab";
		/**
		* Browser plugin body: dictionaries, the scoped stylesheet, the Remote
		* contribution mount, and the settings tab registration.
		*
		* @param ctx - client root context.
		*/
		async function apply(ctx) {
			const parentFiber = ctx.fiber;
			if (parentFiber?.isDisposed || parentFiber?.signal?.aborted) return;
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en,
				ja,
				es,
				fr,
				de,
				ru,
				pt
			}), "dsh-mcp-panel: dictionaries");
			ctx.effect(() => installPanelStyles(), "dsh-mcp-panel: stylesheet");
			await ctx.remote.$mount(MCP_PANEL_REMOTE);
			if (parentFiber?.isDisposed || parentFiber?.signal?.aborted) return;
			ctx.inject(["remote:mcpPanel"], (scope) => {
				const scopeFiber = scope.fiber;
				if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return;
				const slots = scope.get("slots");
				const t = scope.locale.bind(NS);
				const unwrap = (result, method) => {
					if (!result.ok) throw new Error(`mcpPanel.${method} failed: ${result.error.code}: ${result.error.message}`);
					return result.value;
				};
				const status = async () => unwrap(await scope.remote.mcpPanel.status(), "status");
				const probe = async (serverName) => unwrap(await scope.remote.mcpPanel.probe(serverName), "probe");
				const restart = async (serverName) => unwrap(await scope.remote.mcpPanel.restart(serverName), "restart");
				const previewPatch = async (opJson) => unwrap(await scope.remote.mcpPanel.previewPatch(opJson), "previewPatch");
				const writePatch = async (opJson, token) => unwrap(await scope.remote.mcpPanel.writePatch(opJson, token, currentSessionId(scope.get("sessions"))), "writePatch");
				const previewManager = async (opJson) => unwrap(await scope.remote.mcpPanel.previewManager(opJson), "previewManager");
				const writeManager = async (opJson, token, revision) => unwrap(await scope.remote.mcpPanel.writeManager(opJson, token, revision, currentSessionId(scope.get("sessions"))), "writeManager");
				const startAuthorization = async (serverName) => unwrap(await scope.remote.mcpPanel.startAuthorization(serverName), "startAuthorization");
				const cancelAuthorization = async (serverName, attemptId) => unwrap(await scope.remote.mcpPanel.cancelAuthorization(serverName, attemptId), "cancelAuthorization");
				const signOut = async (serverName) => unwrap(await scope.remote.mcpPanel.signOut(serverName), "signOut");
				const storeCredential = async (ref, value) => unwrap(await scope.remote.mcpPanel.storeCredential(ref, value), "storeCredential");
				const openPatchFile = async () => unwrap(await scope.remote.mcpPanel.openPatchFile(), "openPatchFile");
				const callTool = async (requestJson) => unwrap(await scope.remote.mcpPanel.callTool(requestJson, currentSessionId(scope.get("sessions"))), "callTool");
				const watchManager = (onChange) => {
					const remote = scope.remote;
					const manager = scope.get.call(scope, "remote:mcpManager") ?? scope.get("remote:mcpManager");
					if (manager?.watch === void 0 || remote.$stream === void 0) return () => void 0;
					const stream = remote.$stream({
						name: "MCP manager",
						open: (signal) => manager.watch(signal),
						ended: () => /* @__PURE__ */ new Error("MCP manager stream ended")
					});
					let disposed = false;
					(async () => {
						try {
							for await (const item of stream) {
								if (disposed) break;
								item.accept?.();
								onChange();
							}
						} catch {}
					})();
					return () => {
						disposed = true;
						stream.dispose?.();
					};
				};
				/**
				* Register the tab into one slot. Unknown or not-yet-declared slots throw
				* (every observed host validates the name against its SlotMap), so the
				* caller decides whether to fall back to the other slot; startup keeps
				* going either way.
				*/
				const registerTab = (slot) => {
					try {
						return slots.register({
							name: slot,
							id: "mcp",
							order: 30,
							label: () => t("tab"),
							locale: NS,
							inject: () => ({
								status,
								probe,
								restart,
								watchManager,
								previewPatch,
								writePatch,
								previewManager,
								writeManager,
								startAuthorization,
								cancelAuthorization,
								signOut,
								storeCredential,
								openPatchFile,
								callTool
							})
						}, McpPanelTab);
					} catch (error) {
						try {
							scope.logger("dsh-mcp-panel").warn("MCP settings tab registration failed for %o: %o", slot, error);
						} catch {}
						return;
					}
				};
				/** Declaration version of one slot (`0` = never declared). */
				const slotVersion = (slot) => {
					try {
						return slots.getVersion?.(slot) ?? 0;
					} catch {
						return 0;
					}
				};
				/**
				* Register under the slot the host has already declared, preferring the
				* settings slot when both are known. Returns false when neither is known
				* yet (the late-declaration path takes over).
				*/
				const registerDeclaredSlot = () => {
					const settingsDeclared = slotVersion(TAB_SLOT_SETTINGS) > 0;
					const legacyDeclared = slotVersion(TAB_SLOT_LEGACY) > 0;
					if (!settingsDeclared && !legacyDeclared) return false;
					const preferred = settingsDeclared ? TAB_SLOT_SETTINGS : TAB_SLOT_LEGACY;
					const fallback = preferred === TAB_SLOT_SETTINGS ? TAB_SLOT_LEGACY : TAB_SLOT_SETTINGS;
					return registerTab(preferred) !== void 0 || registerTab(fallback) !== void 0;
				};
				/**
				* Neither slot is declared yet. Watch both declaration lifetimes and
				* register exactly one tab: whichever arrives first, with the settings
				* slot winning a same-tick tie and replacing an earlier legacy
				* registration as soon as it appears. Reconciles run in a microtask so
				* two callbacks from the same parent `register()` call produce one
				* registration, and the two injections are independent so a host that
				* rejects one key still gets the other.
				*/
				const registerOnDeclaration = () => {
					const declared = /* @__PURE__ */ new Map();
					let active = null;
					let scheduled = false;
					const isDeclared = (slot) => declared.has(slot);
					const reconcile = () => {
						scheduled = false;
						const target = isDeclared(TAB_SLOT_SETTINGS) ? TAB_SLOT_SETTINGS : isDeclared(TAB_SLOT_LEGACY) ? TAB_SLOT_LEGACY : void 0;
						if (target === void 0) return;
						const generation = declared.get(target) ?? 0;
						if (active !== null && active.slot === target && active.generation === generation) return;
						const dispose = registerTab(target);
						if (dispose === void 0) {
							if (active !== null && active.slot === target) return;
							const other = target === TAB_SLOT_SETTINGS ? TAB_SLOT_LEGACY : TAB_SLOT_SETTINGS;
							if (!isDeclared(other)) return;
							const fallback = registerTab(other);
							if (fallback === void 0) return;
							const previous = active;
							active = {
								slot: other,
								generation: declared.get(other) ?? 0,
								dispose: fallback
							};
							previous?.dispose();
							return;
						}
						const previous = active;
						active = {
							slot: target,
							generation,
							dispose
						};
						previous?.dispose();
					};
					const schedule = () => {
						if (scheduled) return;
						scheduled = true;
						queueMicrotask(() => {
							try {
								reconcile();
							} catch {}
						});
					};
					const onDeclaration = (slot) => {
						const generation = (declared.get(slot) ?? 0) + 1;
						declared.set(slot, generation);
						schedule();
						return () => {
							if (declared.get(slot) !== generation) return;
							declared.delete(slot);
							schedule();
						};
					};
					const inject = (slot) => {
						try {
							slots.inject(slot, () => onDeclaration(slot));
						} catch (error) {
							try {
								scope.logger("dsh-mcp-panel").warn("slots.inject(%o) failed: %o", slot, error);
							} catch {}
						}
					};
					inject(TAB_SLOT_SETTINGS);
					inject(TAB_SLOT_LEGACY);
				};
				if (!registerDeclaredSlot()) registerOnDeclaration();
			});
		}
		/**
		* Read the current session id from the sessions store face (structural: the
		* store shape differs across harness lines, so only the leaves are read).
		* `SessionListState.current` was removed on the 0.1.6 line, so the session the
		* main view retains is derived from the per-session retention facts (the
		* upstream `ui-session` pattern); a host that still publishes `current` wins,
		* so both lines agree.
		*/
		function currentSessionId(sessions) {
			try {
				const list = sessions?.list;
				if (typeof list !== "object" || list === null) return void 0;
				const getSnapshot = list.getSnapshot;
				if (typeof getSnapshot !== "function") return void 0;
				const snapshot = getSnapshot();
				const current = snapshot.current;
				if (typeof current === "string" && current !== "") return current;
				const byId = snapshot.byId;
				if (byId === null || typeof byId !== "object") return void 0;
				for (const [id, entry] of Object.entries(byId)) if ((entry?.retainedBy?.mainView ?? 0) > 0) return id;
				return;
			} catch {
				return;
			}
		}
		//#endregion
		exports.NS = NS;
		exports.apply = apply;
		exports.connectionBadge = connectionBadge;
		exports.inject = inject;
		exports.name = name;
		exports.presentMcpPanel = presentMcpPanel;
		exports.probeBadge = probeBadge;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map