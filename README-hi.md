# dsh-mcp-panel

[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)

**एक ही Plugins पृष्ठ से MCP सर्वर CRUD, OAuth, स्वास्थ्य निदान और पृथक टूल परीक्षण प्रबंधित करें — ईमानदार स्थिति, उत्क्रमणीय लेखन।**
*把 MCP 服务器的增删改和工具试用收进一个设置页——状态诚实、写入可逆。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (सत्यापित `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · कम्युनिटी प्लगइन, DeepSeek से संबद्ध नहीं · [简体中文](README.md) | [English](README-en.md) | [Español](README-es.md) | [Português](README-pt.md) | हिन्दी
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **53,336** (2026-08-14 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-08-14:2026-12-21/dsh-mcp-panel); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

```sh
dsh plugin --profile web add dsh-mcp-panel
```

![Real screenshot of dsh-mcp-panel in DSH Web GUI Plugins -> MCP showing manager-owned c2-demo connected with 2 tools and read-only details](docs/assets/dsh-mcp-panel-hero-real.png)

## अवलोकन

आधिकारिक `@deepseek-ai/dsh-mcp-manager` (0.3 मानक प्रोफ़ाइल) और `@deepseek-ai/dsh-mcp-client` (स्टैंडअलोन पंक्तियाँ) ही एकमात्र MCP ब्रिज परत बने रहते हैं। `dsh-mcp-panel` इनके ऊपर ऑपरेटर कंसोल और `/mcp` कमांड सतह के रूप में काम करता है: यह `ctx.mcpManager` और `mcp-manager/status` से लाइव स्थिति पढ़ता है, आधिकारिक Settings के माध्यम से `config.servers` संपादित करता है, OAuth क्रियाएँ चलाता है, रीड-ओनली Resources ब्राउज़ करता है और आधिकारिक `ctx.tools.execute()` पाइपलाइन के माध्यम से टूल का परीक्षण करता है; `0.8.0` से यह MCP Apps (`SEP-1865` / `ui://`) क्षमताओं का भी पता लगाता है।

![Real UI animation of dsh-mcp-panel in DSH Web GUI expanding the manager-owned server card and displaying its 2 tools](docs/assets/dsh-mcp-panel-demo-real.gif)

> **नोट:** दोनों लेखन पथ (manager Settings और लेगेसी क्लाइंट-रो पैच) डिफ़ॉल्ट रूप से बंद हैं (`writeEnabled: false`); रीड-ओनली अवलोकन, निदान और लेगेसी स्निपेट कॉपी सीधे काम करते हैं।

## त्वरित शुरुआत

```sh
# 1. इंस्टॉल करें (एक चुनें)
dsh plugin --profile web add dsh-mcp-panel
# या git चैनल: dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
# या स्थानीय tarball: dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz

# 2. सत्यापित करें कि प्रोफ़ाइल पंक्ति माउंट है
dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
# Windows PowerShell
dsh --profile web --dump-config | Select-String 'id: mcp-panel'
```

**Plugins → MCP** खोलें, या `/mcp` चलाएं:

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything restart
/mcp everything call echo '{"message": "hi"}'
```

> **सुझाव:** आप कैटलॉग स्रोत `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` जोड़कर DSH Desktop Market से भी ब्राउज़ और इंस्टॉल कर सकते हैं। `dsh plugin --profile web remove dsh-mcp-panel` से हटाएं।

### अनुमतियाँ, नेटवर्क और लागत एक नज़र में

| मद | विवरण |
|---|---|
| **स्थानीय अनुमतियाँ** | `network:outbound`, `native-code:none`; केवल आधिकारिक `ctx.mcpManager` / Settings या append-only लेगेसी पैच अंशों पर काम करता है (लेखन डिफ़ॉल्ट रूप से बंद) |
| **मॉडल और संदर्भ** | शून्य स्थायी मॉडल टूल और शून्य सिस्टम-प्रॉम्प्ट ब्लॉक पंजीकृत करता है; Resources और टूल परीक्षण आउटपुट UI में ही रहते हैं और कभी मॉडल संदर्भ में नहीं जाते |
| **बाहरी कॉल और लागत** | `Free`; केवल उपयोगकर्ता द्वारा कॉन्फ़िगर किए गए MCP सर्वर और आधिकारिक OAuth/manager एंडपॉइंट से संवाद करता है, शून्य टेलीमेट्री |
| **अनइंस्टॉल** | `dsh plugin --profile web remove dsh-mcp-panel` |

## मुख्य क्षमताएँ

- **लाइव स्थिति और स्वास्थ्य निदान**: प्रति सर्वर ट्रांसपोर्ट, लक्ष्य, टूल संख्या, कनेक्शन चरण, रीकनेक्ट संख्या और सीमित इतिहास दिखाता है; `/mcp <server> health` ENOENT, ECONNREFUSED, टाइमआउट, 401/403/404, DNS और दर सीमाओं के लिए व्यावहारिक संकेत देता है।
- **Manager नेटिव CRUD और लेगेसी फ़ॉलबैक**: OAuth, स्टार्टअप/क्लोज़/रीकनेक्ट सेटिंग्स, प्रीव्यू टोकन और रिवीज़न संघर्ष जांच के साथ आधिकारिक Settings के जरिए `config.servers` संपादित करता है; लेगेसी `dsh-mcp-client` पंक्तियाँ स्वचालित बैकअप और लोडर पुनः-सत्यापन के साथ स्निपेट कॉपी या उत्क्रमणीय append-only लेखन का समर्थन करती हैं।
- **OAuth और क्रेडेंशियल संदर्भ**: Manager OAuth प्रवाह शुरू, रद्द या साइन आउट करें; env/header फ़ील्ड संपादित प्रीव्यू के साथ होस्ट क्रेडेंशियल सेवा में संग्रहीत `${credential:REF}` का समर्थन करते हैं।
- **स्कीमा-जागरूक टूल परीक्षण कंसोल**: स्कीमा निरीक्षण, नमूना पेलोड और संदर्भ-लागत संकेतकों के साथ `ctx.tools.execute()` के माध्यम से (होस्ट अनुमति और अनुमोदन श्रृंखला का पालन करते हुए) `mcp__*` टूल चलाता है।
- **अनुशंसित कैटलॉग और आयात/निर्यात**: क्यूरेटेड MCP सर्वर कैटलॉग (`catalogEntries` ओवरराइड योग्य) के साथ `exportConfigs()`, `importPreview()`, और `importManagerPreview()` प्रदान करता है।

## यह कैसे काम करता है

![dsh-mcp-panel architecture diagram showing read path from loader, tool registry, and live manager status to /mcp and UI, plus gated Settings and legacy patch write paths with backup and loader verification](docs/assets/dsh-mcp-panel-flow-v5-light.svg)

डेटा-स्रोत प्राथमिकता हमेशा `ctx.mcpManager` (`config.servers`, प्लगइन-पंजीकृत सर्वर, और `mcp-manager/status` लाइव स्ट्रीम) को चुनती है और केवल manager न होने पर ही स्टैंडअलोन `@deepseek-ai/dsh-mcp-client` पंक्तियों पर जाती है। खाली अवस्थाएँ "कोई सर्वर कॉन्फ़िगर नहीं" और "manager मौजूद है पर API अपठनीय है" के बीच अंतर करती हैं।

| कार्य | मैनुअल `cordis.yml` | `dsh-mcp-panel` कंसोल |
|---|---|---|
| सर्वर जोड़ें / संपादित करें | YAML इंडेंटेशन हाथ से संपादित करें | Manager पंक्तियों के लिए Settings-आधारित फ़ॉर्म (अछूते सीक्रेट सुरक्षित); लेगेसी पंक्तियों के लिए कॉपी या उत्क्रमणीय पैच अंश |
| विफलताओं का निदान करें | लॉग में मैन्युअल खोज | लाइव स्थिति बैज, प्रतीक्षा/विफलता कारण, रीकनेक्ट संख्या और `/mcp <server> health` संकेत |
| टूल का परीक्षण करें | मॉडल संदर्भ खर्च करें | मॉडल संदर्भ को प्रदूषित किए बिना आधिकारिक `ctx.tools.execute()` पर पृथक परीक्षण कंसोल |
| त्रुटियों से उबरें | मैनुअल फ़ाइल पुनर्स्थापना | Manager पंक्तियों के लिए Settings रिवीज़न जांच; लेगेसी पंक्तियों के लिए ऑटो-रोलबैक के साथ `backupCount` टाइमस्टैम्प्ड बैकअप |

## कमांड, टूल और UI

### सतह सूची

| सतह | प्रकार | विवरण |
|---|---|---|
| `/mcp` | कमांड | प्रति सर्वर एक-पंक्ति स्थिति; मॉडल-पठनीय और सत्र-लॉग से पुनर्निर्माण योग्य |
| `/mcp <server> tools` | कमांड | मॉडल-दृश्यमान `mcp__*` टूल नाम और विवरण |
| `/mcp <server> health` | कमांड | संपादित त्रुटि टेक्स्ट से व्युत्पन्न स्व-सुधार संकेत |
| `/mcp <server> disable` / `enable` | कमांड | सर्वर पंक्ति को अक्षम या पुनः सक्षम करें |
| `/mcp <server> restart` | कमांड | Manager के स्वामित्व वाले सर्वर को पुनरारंभ करें |
| `/mcp <server> probe` | कमांड | बैकग्राउंड कनेक्टिविटी प्रोब (manager / streamable-http / stdio) |
| `/mcp <server> call <tool> [json]` | कमांड | आधिकारिक टूल पाइपलाइन के माध्यम से परीक्षण टूल कॉल |
| `mcp_probe` | टूल | वैकल्पिक बैकग्राउंड कनेक्टिविटी प्रोब (`probeEnabled`) |
| **Plugins → MCP** | Web UI | स्थिति कार्ड, CRUD, OAuth, बैच प्रोब/रीस्टार्ट, Resources ब्राउज़र और टूल परीक्षण कंसोल |
| `mcpPanel` | Typert Remote | स्नैपशॉट, manager/पैच प्रीव्यू और लागू करना, OAuth, और क्रेडेंशियल क्रियाएँ |

### उदाहरण आउटपुट

`/mcp github tools` चलाने पर:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

अज्ञात सर्वर त्रुटि शाखा `/mcp nope tools`:

```text
Unknown MCP server "nope" (configured: github)
```

## कॉन्फ़िगरेशन

सभी विकल्प `cordis.patch.yml` में कॉन्फ़िगर करने योग्य Schemastery `Config` फ़ील्ड हैं। 7 सबसे सामान्य कुंजियाँ नीचे दी गई हैं; सभी **16 कुंजियों** और पूर्ण पैच उदाहरण के लिए [docs/configuration.md](docs/configuration.md) देखें।

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `probeEnabled` | `true` | `mcp_probe` बैकग्राउंड प्रोब टूल पंजीकृत करें (परिणाम केवल पैनल में) |
| `probeTimeoutMs` | `10000` | एकल प्रोब टाइमआउट (ms) |
| `outputLanguage` | `en` | `/mcp` आउटपुट भाषा: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | Settings संपादन, लेगेसी पैच, OAuth प्रारंभ/साइन-आउट और क्रेडेंशियल सहेजने के लिए मुख्य लेखन स्विच |
| `allowUnattendedWrites` | `false` | बिना सक्रिय एजेंट के Settings-पृष्ठ लेखन की अनुमति दें (`true` उसी पृष्ठ के कोड पर भरोसा करता है) |
| `writeVerifyEnabled` | `true` | सफलता रिपोर्ट करने से पहले पुनः लोड की गई लोडर स्थिति पर प्रत्येक लेखन को पुनः सत्यापित करें |
| `backupCount` | `5` | प्रति लेखन रखे जाने वाले `cordis.patch.yml` बैकअप की संख्या |

## सुरक्षा सीमाएँ, अनुमतियाँ और सीमाएँ

- **सर्वोत्तम उपयोग**: ऐसे ऑपरेटर जो DSH Web GUI और `/mcp` के भीतर केंद्रीकृत MCP स्वास्थ्य अवलोकन, सुरक्षित Settings-आधारित सर्वर CRUD, OAuth नियंत्रण और पृथक टूल परीक्षण चाहते हैं।
- **गैर-लक्ष्य**: आधिकारिक MCP क्लाइंट/मैनेजर ट्रांसपोर्ट या प्रोटोकॉल को प्रतिस्थापित नहीं करता, टूल रजिस्ट्री को लपेटता या होस्ट अनुमोदन को बायपास नहीं करता, और कभी सादा-टेक्स्ट सीक्रेट उजागर नहीं करता।
- **लेखन विश्वास मॉडल**: `writeEnabled` डिफ़ॉल्ट रूप से `false` है; एजेंट सक्रिय होने पर लेखन के लिए `ctx.approval.request` (केवल `allowed-once`) आवश्यक है। प्रीव्यू टोकन प्रीव्यू को लागू करने से जोड़ते हैं पर मानव सहमति सिद्ध नहीं करते।
- **संपादन और गोपनीयता**: URL क्वेरी क्रेडेंशियल, userinfo पासवर्ड, हेडर मान, Bearer टोकन और JWT रेंडरिंग से पहले संपादित किए जाते हैं; स्नैपशॉट केवल कुंजियाँ, क्रेडेंशियल संदर्भ या `***` दिखाते हैं। देखें [PRIVACY.md](PRIVACY.md) और [SECURITY.md](SECURITY.md)।
- **ज्ञात सीमाएँ**: MCP प्रॉम्प्ट टेम्पलेट और संसाधन सदस्यताएँ अपस्ट्रीम ब्रिज समर्थन की प्रतीक्षा में हैं; एग्ज़िट कोड और stderr टेल उजागर होने तक *awaiting upstream* चिह्नित रहते हैं; manager-स्वामित्व और प्लगइन-पंजीकृत पंक्तियाँ रीड-ओनली रहती हैं; प्रोफ़ाइल पैच से बाहर की पंक्तियों को लक्षित करने वाले लेगेसी लेखन स्वतः रोलबैक होते हैं और विफलता रिपोर्ट करते हैं।

## संगतता

| आयाम | स्थिति |
|---|---|
| **होस्ट** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (`v0.4.0-rc.1` पर सत्यापित; 0.2 स्टैंडअलोन फ़ॉलबैक सुरक्षित; देखें [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (होस्ट रनटाइम पंक्ति `^24.22.3 \|\| >=26.13.1`) |
| **प्लेटफ़ॉर्म** | Web GUI (होस्ट + ब्राउज़र); UI 8 होस्ट लोकेल और `/mcp` 5 आउटपुट भाषाओं का समर्थन करता है |
| **मॉडल** | कोई भी (पैनल दृश्य कभी मॉडल संदर्भ में नहीं जाते; केवल `/mcp` आउटपुट मॉडल-दृश्यमान है) |

## एक्सटेंशन और उन्नत उपयोग

- **Resources और Prompts**: मॉडल संदर्भ में प्रवेश किए बिना प्रति-सर्वर रीड-ओनली संसाधन ब्राउज़िंग प्रदान करने के लिए `@deepseek-ai/dsh-mcp-resources` (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`) का पता लगाता है। Prompts और सदस्यताएँ अपस्ट्रीम समर्थन की प्रतीक्षा में हैं।
- **Trust Suite अंतर-संचालनीयता**: बिना किसी कठोर निर्भरता के [dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules), [dsh-auto-review](https://github.com/PerryLink/dsh-auto-review), [dsh-audit-log](https://github.com/PerryLink/dsh-audit-log), और [dsh-review-inbox](https://github.com/PerryLink/dsh-review-inbox) के साथ वैकल्पिक रूप से काम करता है; सभी MCP टूल कॉल होस्ट अनुमोदन श्रृंखला से गुजरते हैं।

## सामान्य प्रश्न (FAQ)

1. **क्या कनेक्शन स्थिति लाइव है, और अनदेखे फ़ील्ड क्या दिखाते हैं?**
   0.3 मानक प्रोफ़ाइल पर स्थिति `ctx.mcpManager` और `mcp-manager/status` से लाइव स्ट्रीम होती है। अनदेखे फ़ील्ड अनुमान लगाने के बजाय ईमानदारी से `unknown` / `—` (`statusSource: 'derived'`) दिखाते हैं।
2. **क्या कंसोल मेरी `cordis.patch.yml` को दूषित कर सकता है?**
   Manager प्रविष्टियाँ रिवीज़न संघर्ष जांच के साथ आधिकारिक Settings `config.servers` में लिखती हैं; लेगेसी पंक्तियाँ केवल जोड़ती हैं, `backupCount` बैकअप रखती हैं और लोडर सत्यापन विफल होने पर स्वतः रोलबैक करती हैं।
3. **क्या परीक्षण परिणाम या सीक्रेट मॉडल संदर्भ में लीक होते हैं?**
   नहीं। पैनल दृश्य, Resources ब्राउज़िंग और परीक्षण आउटपुट कभी मॉडल संदर्भ में नहीं जाते; क्रेडेंशियल केवल होस्ट क्रेडेंशियल सेवा को भेजे जाते हैं और बाकी हर जगह संपादित रहते हैं।
4. **क्या यह आधिकारिक `mcp-client` को प्रतिस्थापित या बाधित करता है?**
   नहीं। ट्रांसपोर्ट, टूल सिंक और OAuth प्रोटोकॉल पूरी तरह आधिकारिक manager/client में ही रहते हैं।

## पारिस्थितिकी तंत्र और अंतर-संचालनीयता

- वितरण और गाइड: [Gitee मिरर](https://gitee.com/perrylink/dsh-mcp-panel) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) · [DSH Market](https://dsh.market/) · [प्लगइन गाइड](https://perrylink.github.io/dsh-plugin-guide/)
- सभी 99 PerryLink प्लगइन का पूर्ण कैटलॉग: [प्लगइन परिवार](docs/family.md)।
- श्रेय: [@PerryLink](https://github.com/PerryLink) (निर्माता और रखरखावकर्ता), [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) (PR #5 क्लाइंट बिल्ड निदान), [@feiler0](https://github.com/feiler0) (PR #7/#15 stdio MCP प्रोब)।

## विकास और लाइसेंस

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run check:readmes && pnpm pack
```

- वास्तविक Web प्रोफ़ाइल स्मोक: `DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs`
- स्थानीय रिलीज़ गेट: `node scripts/release.mjs <x.y.z>`

<!-- automd:footer -->
देखें [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md), और [CHANGELOG](CHANGELOG.md)। [Apache-2.0](LICENSE) के तहत लाइसेंस प्राप्त।
<!-- /automd:footer -->
