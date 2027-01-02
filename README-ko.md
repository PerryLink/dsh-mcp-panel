<div align="center">

# dsh-mcp-panel

**DeepSeek Harness용 MCP 관리 콘솔: 실시간 상태 관측, Settings 기반 서버 CRUD, OAuth 인증 및 격리 도구 체험 콘솔**

현재 버전 `v0.8.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel Plugins MCP 실시간 연결 상태 및 도구 목록" width="100%">
  <br><sub>실제 DSH Web UI: <strong>Plugins → MCP</strong> 실시간 서버 상태, 도구 목록 및 마스킹된 대상 표시</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel 격리 도구 시험대 요청 및 응답" width="100%">
      <br><sub>격리 도구 시험대: 대화 컨텍스트 오염 없이 JSON 요청과 마스킹된 응답 확인</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel 서버 편집 모달과 자격 증명 참조" width="100%">
      <br><sub><code>writeEnabled: true</code> 환경의 서버 편집 모달과 <code>${credential:MCP_TOKEN}</code> 참조</sub>
    </td>
  </tr>
</table>

## 배경과 포지셔닝

여러 MCP 서버를 `cordis.yml`에서 직접 수동 편집하면 들여쓰기나 자격 증명 오류가 잦고 실시간 상태 진단이 어려우며, 도구를 시험할 때마다 모델 컨텍스트가 오염됩니다. `dsh-mcp-panel`은 공식 `@deepseek-ai/dsh-mcp-manager`(및 구형 `@deepseek-ai/dsh-mcp-client` 폴백) 위에서 실시간 상태 진단, Settings 기반 서버 CRUD, OAuth 인증, 읽기 전용 Resources 탐색 및 격리 도구 체험을 하나의 Web UI와 `/mcp` 명령으로 통합합니다.

- **컨텍스트 팽창 제로 & 정직한 상태 표시**: 상주 모델 도구나 시스템 프롬프트를 주입하지 않으며 `ctx.mcpManager`와 `mcp-manager/status` 실시간 스트림을 읽어 미관측 항목은 `unknown` / `—`로 표기합니다.
- **되돌릴 수 있는 이중 쓰기 경로**: manager 항목은 공식 Settings를 통해 revision 충돌 검사와 함께 편집하고, 구형 client 행은 추가 전용 패치 조각과 `backupCount` 백업 및 loader 재검증 롤백으로 보호합니다.
- **격리 도구 체험 & MCP Apps 감지**: 공식 `ctx.tools.execute()` 파이프라인으로 도구를 시험하되 결과는 패널 전용으로 유지합니다. `0.8.0`부터 MCP Apps(`SEP-1865` / `ui://`) 기능 감지를 지원합니다.

## 아키텍처와 데이터 흐름

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel 읽기 및 쓰기 이중 채널 아키텍처" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **읽기 및 진단 채널**: `ctx.mcpManager`(`config.servers`, 플러그인 등록 항목, 실시간 상태 스트림)를 우선 조회하고, 미설치 시 구형 `dsh-mcp-client` 행으로 폴백합니다. 오류와 민감 정보는 마스킹 후 **Plugins → MCP**와 `/mcp`에 표시합니다.
2. **가드된 쓰기 및 OAuth 채널**: 기본값 `writeEnabled: false`이며 활성화 시 Settings CRUD, OAuth 인증/로그아웃, `${credential:REF}` 기반 호스트 `credentials` 저장 또는 preview token 기반 구형 패치 쓰기를 수행합니다.
3. **격리 체험 및 리소스 탐색**: `ctx.tools.execute()`로 도구를 체험하고 `@deepseek-ai/dsh-mcp-resources` 브리지를 통해 읽기 전용 리소스를 탐색합니다.

## 3분 빠른 시작

### 1. 플러그인 설치

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. 상태 확인 및 도구 체험

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

DSH Web GUI의 **Plugins → MCP** 페이지에서도 연결 단계, 재연결 횟수, 도구 목록 및 자가 복구 힌트를 바로 확인할 수 있습니다.

## 명령어 및 기능 목록

| 인터페이스 | 유형 | 설명 |
| :--- | :--- | :--- |
| `/mcp` | 명령어 | MCP 서버별 한 줄 실시간 상태 요약 |
| `/mcp <server> tools` | 명령어 | 모델에 노출되는 `mcp__*` 도구 이름과 설명 목록 |
| `/mcp <server> health` | 명령어 | 마스킹된 오류 기반 자가 복구 힌트(ENOENT, 타임아웃, 401 등) |
| `/mcp <server> probe` | 명령어 | 백그라운드 연결성 프로브 실행(manager / streamable-http / stdio) |
| `/mcp <server> restart` | 명령어 | manager 관리 MCP 서버 재시작 |
| `/mcp <server> call <tool> [json]` | 명령어 | 공식 `ctx.tools.execute()` 파이프라인으로 도구 격리 체험 |
| `mcp_probe` | 도구 | 선택적 백그라운드 연결 프로브 도구(`probeEnabled`로 제어) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | 상태 카드, Settings CRUD, OAuth, Resources 탐색 및 도구 체험 콘솔 |

## 설정

`cordis.patch.yml`에서 재정의할 수 있는 주요 7개 설정 키입니다(전체 16개는 [docs/configuration.md](docs/configuration.md) 참고):

| 키 | 기본값 | 설명 |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | `mcp_probe` 백그라운드 연결 프로브 도구 등록 여부 |
| `probeTimeoutMs` | `10000` | 단일 연결 프로브 타임아웃(밀리초) |
| `outputLanguage` | `en` | `/mcp` 출력 언어(`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | 쓰기 마스터 스위치(Settings CRUD, 구형 패치, OAuth 및 자격 증명 저장에 필수) |
| `allowUnattendedWrites` | `false` | 실행 중인 에이전트가 없을 때 설정 페이지 쓰기 허용 여부 |
| `writeVerifyEnabled` | `true` | 성공 보고 전 loader 재실행 상태로 쓰기 결과 재검증 |
| `backupCount` | `5` | 구형 패치 쓰기 시 유지할 `cordis.patch.yml` 백업 수 |

## 보안 경계 및 개발 검증

- **쓰기 신뢰 모델 및 마스킹**: 실행 중인 에이전트가 있으면 모든 쓰기는 `ctx.approval.request`(`allowed-once` 전용)를 거쳐야 하며, URL 자격 증명·헤더 값·`args` 시크릿·Bearer 토큰·JWT는 출력 전 마스킹됩니다. 자세한 내용은 [SECURITY.md](SECURITY.md)와 [PRIVACY.md](PRIVACY.md)를 참고하세요.
- **로컬 검증 및 생태계**: `pnpm run check`로 lint, 버전 동기화, 타입 검사, 단위 테스트, 11개 언어 README 동기화를 한 번에 검증합니다. 호환성은 [docs/compatibility.md](docs/compatibility.md), 전체 플러그인 목록은 [docs/family.md](docs/family.md)를 참고하세요. [Apache-2.0](LICENSE) 라이선스로 배포됩니다.
