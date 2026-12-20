<div align="center">

<a href="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png"><img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-hero-real.png" width="100%" alt="dsh-mcp-panel की वास्तविक स्क्रीनशॉट: DSH Web GUI में Plugins -> MCP — c2-demo सर्वर Connected, 2 Tools; विस्तार करने पर Source: MCP manager, स्थिति फ़ील्ड, stdio लक्ष्य और टूल सूची दिखती है"></a>

*वास्तविक कैप्चर (2026-12-13, DSH Web GUI 1440×900): असली dsh-mcp-panel द्वारा रेंडर किया गया, सर्वर आधिकारिक MCP manager से आता है। पिछला दोहरे-थीम वाला इलस्ट्रेटिव hero `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp` में सुरक्षित है।*

# dsh-mcp-panel

वर्तमान संस्करण `0.7.5`।

**एक ही प्लगइन्स पेज से MCP सर्वर देखें, प्रबंधित करें और टूल कॉल आज़माएँ — लाइव स्थिति, आधिकारिक Settings लेखन, OAuth और ईमानदार निदान।**

आधिकारिक DeepSeek Harness MCP क्लाइंट का प्रबंधन कंसोल: **प्लगइन्स → MCP** में लाइव स्थिति देखें, सर्वर प्रबंधित करें, OAuth संभालें और हाथ से YAML लिखने के बजाय टूल कॉल आज़माएँ।

अंतिम सत्यापन: DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[इंस्टॉल](#तीन-चरणों-में-शुरुआत) · [कॉन्फ़िगरेशन](#कॉन्फ़िगरेशन) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#संगतता)
[![npm](https://img.shields.io/npm/v/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-mcp-panel/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22%20%7C%7C%20%3E%3D26.13-339933?style=flat-square&labelColor=2B3245)](#संगतता)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-mcp-panel?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-mcp-panel/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-panel?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-mcp-panel)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-mcp-panel?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-mcp-panel/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-mcp-panel)

```sh
dsh plugin --profile <name> add dsh-mcp-panel
```

</div>

<sub>PerryLink द्वारा अनुरक्षित आधिकारिक रेपो: <https://github.com/PerryLink/dsh-mcp-panel> (Gitee एक मिरर है)। सामुदायिक प्लगइन, DeepSeek से असंबद्ध।</sub>

## यह क्या है

आधिकारिक MCP manager और client ब्रिज हैं: 0.3 manager एक `config.servers` सेट रखता है, और प्रत्येक manager प्रविष्टि या स्वतंत्र `@deepseek-ai/dsh-mcp-client` पंक्ति ट्रांसपोर्ट जोड़ती है, टूल सिंक करती है और `mcp__<server>__<tool>` नाम रजिस्टर करती है। `dsh-mcp-panel` उसके ऊपर कंसोल है — यह `ctx.mcpManager`, टूल रजिस्ट्री और loader से तथ्य पढ़ता है, लाइव बदलावों के लिए `mcp-manager/status` की सदस्यता लेता है, और manager प्रविष्टियाँ आधिकारिक **Settings** सेवा (`config.servers`) के ज़रिए संपादित करता है। पुरानी client पंक्तियाँ `cordis.patch.yml` फ़्रैगमेंट वर्कफ़्लो बनाए रखती हैं। लेखन **डिफ़ॉल्ट रूप से बंद** हैं; स्पष्ट रूप से सक्षम होने पर भी वे owner-only जाँच और एक-बार उपयोग वाले preview token से गुज़रते हैं, जबकि पुराने patch लेखन में सहमति गेट, बैकअप, loader पुनः-सत्यापन और वापसी भी बनी रहती है। ट्रांसपोर्ट और MCP प्रोटोकॉल आधिकारिक कार्यान्वयन के पास ही रहते हैं।

पैनल रनटाइम और कॉन्फ़िगरेशन दृश्य है: प्रति-सर्वर ट्रांसपोर्ट, लक्ष्य, टूल संख्या, कनेक्शन स्थिति, प्रतीक्षा/विफलता के कारण, OAuth स्थिति, अंतिम त्रुटि, पुनःकनेक्शन संख्या और सीमित कनेक्शन इतिहास, साथ में स्वास्थ्य निदान, Resources ब्राउज़र, schema-जागरूक टूल परीक्षण कंसोल, बैच जाँच/रीस्टार्ट, निदान सारांश और credential-टेम्पलेट हेल्पर। manager-स्वामित्व वाली कॉन्फ़िग प्रविष्टियाँ संपादन योग्य हैं; manager की सर्वर पंक्तियाँ और प्लगइन रजिस्ट्रेशन अपनी-अपनी परतों के स्वामित्व में रहते हैं।

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%" alt="dsh-mcp-panel संरचना: बाईं ओर पढ़ने का चैनल loader, टूल रजिस्ट्री और लाइव manager स्थिति से तथ्य इकट्ठा करता है, उन्हें समेकित और मास्क करके /mcp तथा प्लगइन्स पेज को स्नैपशॉट देता है; दाईं ओर लिखने का चैनल manager प्रविष्टियों के लिए आधिकारिक Settings सेवा और पुरानी client पंक्तियों के लिए केवल-जोड़ने वाला फ़्रैगमेंट पथ उपयोग करता है; ऊपरी पट्टी लागू किया गया कॉन्फ़िगरेशन loader के ज़रिए लौटाती है">
</picture>

![dsh-mcp-panel: वास्तविक UI एनिमेशन (DSH Web GUI में Plugins -> MCP पैनल)](https://raw.githubusercontent.com/PerryLink/dsh-mcp-panel/main/docs/assets/dsh-mcp-panel-demo-real.gif)

*वास्तविक UI एनिमेशन (मॉकअप नहीं, सिंथेटिक नहीं): DSH Web GUI के Plugins -> MCP पैनल की रिकॉर्डिंग, जिसमें आधिकारिक MCP manager का `c2-demo` सर्वर खुलता है और उसके `2 Tools` तथा टूल सूची दिखती है (2026-12-13, 960×540, 10 fps, 7.7 सेकंड; 0.7 के लेखन/OAuth नियंत्रणों से पहले कैप्चर किया गया)।*

## तीन चरणों में शुरुआत

1. **इंस्टॉल करें** (एक चैनल चुनें):

   ```sh
   # git चैनल (नवीनतम main; git+https://github.com/PerryLink/dsh-mcp-panel.git के बराबर)
   dsh plugin --profile web add github:PerryLink/dsh-mcp-panel
   # npm चैनल (प्रकाशित संस्करण)
   dsh plugin --profile web add dsh-mcp-panel
   # tarball चैनल: इस रेपो में pnpm pack के बाद
   dsh plugin --profile web add ./dsh-mcp-panel-<version>.tgz
   ```

   git चैनल में `prepare` स्क्रिप्ट केवल उत्पादन निर्भरताओं से बिल्ड करती है (`typescript` और `tsdown` जानबूझकर `dependencies` में हैं)।

2. **रीस्टार्ट करें और पुष्टि करें कि profile पंक्ति माउंट है**:

   ```sh
   dsh --profile web --dump-config | grep -A3 'id: mcp-panel'
   ```

   डिफ़ॉल्ट वैसे ही काम करते हैं; `cordis.patch.yml` हर कुंजी को इनलाइन समझाता है, और नीचे की कॉन्फ़िगरेशन तालिका सभी कुंजियाँ सूचीबद्ध करती है।

3. **पैनल खोलें या कमांड चलाएँ**:

   **प्लगइन्स → MCP** खोलें, या चलाएँ:

   ```text
   /mcp
   /mcp everything tools
   /mcp everything health
   /mcp everything call echo '{"message": "hi"}'
   ```

**अनइंस्टॉल**: `cordis.patch.yml` से `mcp-panel` पंक्ति हटाएँ (web सतह उसे हॉट-रीलोड करती है), profile के `node_modules` से पैकेज हटाएँ, और `dsh web --dump-config` से पुष्टि करें कि कोई `mcp-panel` पंक्ति नहीं बची।

<details>
<summary>DSH Desktop मार्केट से इंस्टॉल करें</summary>

हर PerryLink प्लगइन DSH Desktop के अंतर्निहित मार्केट में सूचीबद्ध है: **Market → Sources → Add source → पेस्ट करें** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ चुनें**। इंस्टॉल अभी भी मार्केट के npm पहचान सत्यापन और आपकी पुष्टि से गुज़रता है।

</details>

## मुख्य क्षमताएँ

`dsh-mcp-panel` आधिकारिक MCP क्लाइंट के ऊपर अनुभव परत है: लाइव manager स्थिति, Settings-नेटिव manager लेखन, वापस लेने योग्य पुराने patch लेखन, OAuth क्रियाएँ, credential टेम्पलेट और schema-जागरूक परीक्षण कंसोल।

- **`/mcp` कमांड** — प्रति सर्वर एक पंक्ति: ट्रांसपोर्ट, लक्ष्य, टूल संख्या, कनेक्शन स्थिति (पहले manager, फ़ॉलबैक के रूप में पुराना `mcp/status` seam; अन-अवलोकित होने पर `unknown`), अंतिम त्रुटि, पुनःकनेक्शन संख्या — मॉडल-पठनीय, सत्र लॉग से पुनर्निर्माण योग्य, पाँच आउटपुट भाषाएँ।
- **`/mcp <server> tools`** — मॉडल को दिखने वाले `mcp__*` टूल नाम और विवरण।
- **`/mcp <server> health`** — व्युत्पन्न स्व-उपचार सुझाव (ENOENT → अनुपस्थित निर्भरता, ECONNREFUSED, टाइमआउट, 401/403/404, DNS, रेट लिमिट, पुनःकनेक्शन समाप्त…); exit code / stderr पूँछ ईमानदारी से *upstream समर्थन लंबित* अंकित रहती है जब तक client उन्हें उजागर नहीं करता।
- **`/mcp <server> disable` / `enable`** — profile patch हाथ से बदले बिना किसी सर्वर पंक्ति को बंद या फिर चालू करें।
- **`/mcp <server> restart`** — manager-स्वामित्व वाले सर्वर को आधिकारिक manager के ज़रिए रीस्टार्ट करें।
- **`/mcp <server> probe`** — उस सर्वर के लिए एक कनेक्टिविटी जाँच (पृष्ठभूमि कार्य; manager, streamable-http और stdio)।
- **`/mcp <server> call <tool> [json]`** — **आधिकारिक टूल पाइपलाइन** (`ctx.tools.execute()`) से परीक्षण कॉल; pre-execute अनुमति नीति, अनुमोदन, guard और post-execute सभी लागू रहते हैं।
- **प्लगइन्स → MCP टैब** — बैज सहित स्टेटस कार्ड, निदान, OAuth, जाँच, सर्वर CRUD, टूल परीक्षण कंसोल, कनेक्शन इतिहास, बैच जाँच/रीस्टार्ट और निदान सारांश क्रिया।
- **Manager-नेटिव CRUD** — आधिकारिक Settings सेवा के ज़रिए `config.servers` प्रविष्टियाँ जोड़ें/बदलें/सक्षम-अक्षम करें/हटाएँ, जिसमें OAuth, startup/close/reconnect देरी, revision-बद्ध preview token और conflict detection शामिल है। प्लगइन द्वारा रजिस्टर की गई manager सर्वर पंक्तियाँ केवल-पढ़ने योग्य रहती हैं।
- **on-demand दृश्यता** — manager probe द्वारा बताए गए पर अभी लोड नहीं हुए टूल नाम सर्वर कार्ड पर सूचीबद्ध होते हैं; परीक्षण कंसोल आउटपुट schema भी दिखाता है और हाल की कॉल का इतिहास रखता है।
- **पुरानी client-पंक्ति CRUD** — जोड़ें/बदलें/हटाएँ फ़ॉर्म → जोड़ने के लिए `insert` और बदलने/हटाने के लिए id-लक्षित ओवरराइड (`- id:` + `name:` + `disabled:`/`config:`) → क्लिपबोर्ड कॉपी, या लेखन स्पष्ट रूप से सक्षम होने पर सहमति गेट के पीछे token-बद्ध लेखन (स्वचालित बैकअप, loader पुनः-सत्यापन, विफलता पर वापसी)।
- **OAuth और credentials** — manager OAuth सर्वर के लिए authorization पेज खोलें, प्रयास रद्द करें, या sign out करें; env/header मान `${credential:REF}` का रेफ़रेंस दे सकते हैं और manager एडिटर आधिकारिक credentials सेवा के ज़रिए रेफ़रेंस मान संग्रहीत कर सकता है (केवल रेफ़रेंस का नाम दिखाया जाता है)।
- **Resources ब्राउज़** — आधिकारिक `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` टूल से केवल-पढ़ने वाली संसाधन सूची, टेम्पलेट सूची और URI पठन (शिप्ड `@deepseek-ai/dsh-mcp-resources` सेवा द्वारा ब्रिज); परिणाम केवल टैब में दिखते हैं, कभी मॉडल संदर्भ में नहीं।
- **अनुशंसित निर्देशिका** — अंतर्निहित सामुदायिक MCP सर्वर कैटलॉग (filesystem, git, github, fetch, playwright…); `catalogEntries` प्रविष्टियाँ जोड़ता है/बदल देता है, और `catalogToConfigInput` एक प्रविष्टि को एक-क्लिक जोड़ में बदलता है।
- **कॉन्फ़िग आयात/निर्यात** — `exportConfigs()` manager प्रविष्टियों और पुरानी सर्वर पंक्तियों को संस्करण-युक्त JSON दस्तावेज़ में क्रमबद्ध करता है (`!!js` पंक्ति कारण सहित `null` के रूप में निर्यात होती है); `importPreview()` पुराने `add` फ़्रैगमेंट पार्स करता है और `importManagerPreview()` manager प्रविष्टियों को add क्रियाओं में बदलता है।
- **टूल परीक्षण कंसोल** — सर्वर → `mcp__*` टूल → JSON आर्ग्युमेंट → कैनोनिकल JSON परिणाम + रेंडर सामग्री; इनपुट schema दिखाता है, उदाहरण आर्ग्युमेंट भर सकता है और संदर्भ लागत का अनुमान लगाता है; `trialMaxResultChars` से सीमित; केवल पैनल, कभी मॉडल संदर्भ नहीं।
- **UI भाषाएँ** — प्लगइन्स-पेज शब्दकोश हर host भाषा (zh, en, ja, es, fr, de, ru, pt) को कवर करते हैं; `/mcp` आउटपुट en, zh, es, pt और hi का समर्थन करता है।

### कमांड और टूल सतह

| सतह | प्रकार | टिप्पणियाँ |
|---|---|---|
| `/mcp` | command | प्रति सर्वर स्टेटस पंक्ति; मॉडल-पठनीय और लॉग से पुनर्निर्माण योग्य |
| `/mcp <server> tools` | command | मॉडल को दिखने वाले `mcp__*` टूल नाम + विवरण |
| `/mcp <server> health` | command | सैनिटाइज़्ड त्रुटि पाठ से व्युत्पन्न स्व-उपचार सुझाव |
| `/mcp <server> disable` / `enable` | command | profile patch में एक सर्वर पंक्ति टॉगल करें |
| `/mcp <server> restart` | command | manager-स्वामित्व वाला सर्वर रीस्टार्ट करें |
| `/mcp <server> probe` | command | एक कनेक्टिविटी जाँच (पृष्ठभूमि कार्य; manager/streamable-http/stdio) |
| `/mcp <server> call <tool> [json]` | command | आधिकारिक टूल पाइपलाइन से परीक्षण कॉल |
| `mcp_probe` | tool | वैकल्पिक कनेक्टिविटी जाँच (पृष्ठभूमि कार्य; manager/streamable-http/stdio) |
| प्लगइन्स → MCP टैब | UI स्लॉट | स्टेटस कार्ड, manager/पुरानी CRUD, OAuth, बैच क्रियाएँ और टूल परीक्षण कंसोल |
| `mcpPanel` Typert Remote | service | स्नैपशॉट, manager/patch पूर्वावलोकन व लेखन, OAuth और credential कमांड |

### उदाहरण

ये प्लगइन के वास्तविक प्रवेश-बिंदु हैं; एक बार इंस्टॉल करें, फिर एक चलाएँ।

**विस्तृत उदाहरण** — कमांड `/mcp github tools`, आउटपुट:

```text
Tools of "github" (1, model-visible public names):
- mcp__github__create_issue — Create a new issue in a GitHub repository
```

*Observed from `plugins/dsh-mcp-panel/tests/command.spec.ts:99-110; renderer at src/command.ts:352-360`*

**विफलता शाखा** — इनपुट:

```text
/mcp nope tools
```

आउटपुट:

```text
Unknown MCP server "nope" (configured: github)
```

*Observed from `plugins/dsh-mcp-panel/src/command.ts:104-105; plugins/dsh-mcp-panel/tests/command.spec.ts:152-157`*

**संक्षिप्त उदाहरण**: `/mcp <server> tools` · `/mcp <server> health`

## आर्किटेक्चर: आधिकारिक क्लाइंट = ब्रिज, यह प्लगइन = कंसोल

[`@deepseek-ai/dsh-mcp-manager`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-manager) (0.3 मानक प्रोफ़ाइल) और [`@deepseek-ai/dsh-mcp-client`](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client) (स्वतंत्र/पुरानी पंक्तियाँ) **एकमात्र ब्रिज** हैं: manager `config.servers` का स्वामी है, और client ट्रांसपोर्ट जोड़ता है, टूल सिंक करता है और `mcp__<server>__<tool>` नाम रजिस्टर करता है। यह प्लगइन उन्हें कभी नहीं बदलता — यह उनके ऊपर की **अनुभव परत** है:

```text
                    ┌────────────────────────────────────────────┐
 profile            │  cordis.yml / cordis.patch.yml             │
 composition        │   - id: mcp                                 │
 (manager row or    │     name: '@deepseek-ai/dsh-mcp-manager'    │
  legacy rows)      │     config: { servers: { … } }              │
                    │   - id: mcp-github (legacy fallback)        │
                    │     name: '@deepseek-ai/dsh-mcp-client'     │
                    │     config: { serverName, transport, … }    │
                    │   - id: mcp-panel                           │
                    │     name: dsh-mcp-panel   ◄── this plugin   │
                    └───────────────┬────────────────────────────┘
                                    │
        ┌───────────────────────────┴───────────────────────────┐
        │                                                        │
   ┌────▼──────────────┐        ┌───────────────────────────┐    │
   │ @deepseek-ai/dsh- │        │ dsh-mcp-panel (console)   │    │
   │ mcp-manager/client│        │                           │    │
   │ • transport       │        │ • /mcp command            │    │
   │ • tool sync       │        │ • Plugins → MCP tab:      │    │
   │ • mcp__* tools    │◄──────►│   CRUD, OAuth, trial      │    │
   │ • lifecycle/oauth │ status │ • health diagnostics      │    │
   └───────────────────┘        │ • probes, capabilities    │    │
                                └───────────────────────────┘    │
```

डेटा-स्रोत प्राथमिकता: आधिकारिक MCP manager (`ctx.mcpManager`, `config.servers` और प्लगइन रजिस्ट्रेशन सहित, लाइव स्थिति `mcp-manager/status` और `watch` स्ट्रीम से) → स्वतंत्र `@deepseek-ai/dsh-mcp-client` पंक्तियाँ (पुरानी प्रोफ़ाइल के लिए फ़ॉलबैक; उनकी स्थिति फ़ीचर-डिटेक्टेड `mcp/status` observability seam — event + `mcpStatus` क्वेरी सेवा — से आती है)। खाली स्थिति «कोई सर्वर कॉन्फ़िगर नहीं» और «manager संयोजित है पर यह पैनल उसकी सर्वर API नहीं पढ़ सकता» में अंतर करती है। टूल रजिस्ट्री और loader अभी भी टूल सूची और कॉन्फ़िगरेशन तथ्य देते हैं। manager प्रविष्टि लेखन आधिकारिक Settings सेवा के `config.servers` से होता है; पुरानी client-पंक्ति लेखन profile patch परत में पहुँचता है। सभी लेखन डिफ़ॉल्ट रूप से बंद हैं और सक्षम होने पर भी owner-only, एक-बार उपयोग वाले preview token सहित रहते हैं; पुरानी पंक्तियों में सहमति गेट, बैकअप और सत्यापन भी बना रहता है। ट्रांसपोर्ट और प्रोटोकॉल अछूते रहते हैं।

### कंसोल बनाम हाथ से लिखा cordis.yml

| | हाथ से लिखा cordis.yml | dsh-mcp-panel कंसोल |
|---|---|---|
| सर्वर जोड़ें | YAML बदलें, इंडेंट/कोट्स का ध्यान रखें | manager: Settings `config.servers` लिखता है; पुरानी: patch फ़्रैगमेंट → **कॉपी** या **लिखें** (डिफ़ॉल्ट बंद; सक्षम होने पर: token-बद्ध, सहमति-गेट, स्वचालित बैकअप) |
| सर्वर बदलें | YAML बदलें, रीस्टार्ट/हॉट-रीलोड | manager: फ़ॉर्म आधिकारिक Settings से लिखता है, छुए गए सीक्रेट सुरक्षित रहते हैं; पुरानी: patch फ़्रैगमेंट/id-लक्षित ओवरराइड |
| सर्वर हटाएँ | पंक्ति मिटाएँ | manager: `config.servers` से वास्तविक हटाना; पुरानी: `- id:` + `disabled: true` ओवरराइड (कभी भी फिर सक्षम करें) |
| स्थिति देखें | लॉग पढ़ें | बैज + प्रतीक्षा/विफलता के कारण + पुनःकनेक्शन + अंतिम त्रुटि + सीमित इतिहास, लाइव manager स्ट्रीम |
| टूल आज़माएँ | मॉडल से कॉल करवाएँ | परीक्षण कंसोल → आधिकारिक `ctx.tools.execute()` पाइपलाइन (अनुमति और अनुमोदन लागू) |
| विफलता जाँचें | लॉग में grep | `/mcp <server> health` व्युत्पन्न स्व-उपचार सुझावों के साथ |
| गलती | हाथ से रिवर्ट | manager लेखन Settings revision conflict जाँच का उपयोग करते हैं; पुराने लेखन समय-चिह्नित बैकअप के साथ जोड़ते हैं और सत्यापन विफल होने पर वापस लौटाते हैं |

manager का पथ आधिकारिक Settings सेवा है; पुराना आउटपुट वही `cordis.patch.yml` शब्दावली रहता है जो आप हाथ से लिखते — अब उत्पन्न, पूर्वावलोकित और सुरक्षित रूप से लागू।

## कॉन्फ़िगरेशन

सभी ट्यूनिंग Schemastery `Config` फ़ील्ड हैं (cordis.yml से बदले जा सकते हैं)। id-लक्षित ओवरराइड पूरी पंक्ति बदल देता है — जो कुंजियाँ चाहिए उन सभी को दोहराएँ। `cordis.patch.yml` हर कुंजी को इनलाइन समझाता है।

सर्वाधिक प्रयुक्त कुंजियाँ:

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `probeEnabled` | `true` | `mcp_probe` पृष्ठभूमि-कार्य टूल रजिस्टर करें (परिणाम केवल पैनल में) |
| `probeTimeoutMs` | `10000` | प्रति जाँच टाइमआउट (ms) |
| `outputLanguage` | `en` | `/mcp` आउटपुट भाषा: `en \| zh \| es \| pt \| hi` |
| `writeEnabled` | `false` | मास्टर स्विच: manager Settings लेखन, पुराने patch लेखन, OAuth start/sign-out और credential संग्रहण सभी स्पष्ट रूप से `true` सेट होने तक बंद रहते हैं (केवल-पढ़ने वाली स्थिति और पुराने फ़्रैगमेंट की कॉपी हमेशा काम करती हैं) |
| `allowUnattendedWrites` | `false` | बिना चल रहे agent के सेटिंग्स-पेज लेखन की अनुमति; `true` उस पेज के हर कोड पथ पर भरोसा करता है |
| `writeVerifyEnabled` | `true` | सफलता बताने से पहले हर लेखन को loader के पुनः-लागू स्थिति के विरुद्ध पुनः-सत्यापित करें |
| `backupCount` | `5` | प्रति लेखन रखे जाने वाले `cordis.patch.yml` बैकअप |

<details>
<summary>पूर्ण कॉन्फ़िगरेशन तालिका (16 कुंजियाँ)</summary>

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `probeEnabled` | `true` | `mcp_probe` पृष्ठभूमि-कार्य टूल रजिस्टर करें (परिणाम केवल पैनल में) |
| `probeTimeoutMs` | `10000` | प्रति जाँच टाइमआउट (ms) |
| `maxProbes` | `10` | पैनल में दिखने वाले जाँच रिकॉर्ड |
| `refreshIntervalMs` | `0` | सुझाया गया पैनल रीफ़्रेश (ms); `0` = माँग पर |
| `outputLanguage` | `en` | `/mcp` आउटपुट भाषा: `en \| zh \| es \| pt \| hi` |
| `passiveProbeEnabled` | `false` | streamable-http सर्वर को समय-समय पर जाँचें |
| `passiveProbeIntervalMs` | `60000` | निष्क्रिय जाँच अंतराल (ms) |
| `trialEnabled` | `true` | टूल परीक्षण कंसोल (प्लगइन्स टैब + `/mcp call`) |
| `trialTimeoutMs` | `120000` | प्रति परीक्षण कॉल पैनल-पक्ष समय-सीमा (ms) |
| `trialMaxResultChars` | `60000` | परीक्षण परिणाम पेलोड की सीमा (अक्षर) |
| `writeEnabled` | `false` | मास्टर स्विच: manager Settings लेखन, पुराने patch लेखन, OAuth start/sign-out और credential संग्रहण सभी स्पष्ट रूप से `true` सेट होने तक बंद रहते हैं (केवल-पढ़ने वाली स्थिति और पुराने फ़्रैगमेंट की कॉपी हमेशा काम करती हैं) |
| `allowUnattendedWrites` | `false` | बिना चल रहे agent के सेटिंग्स-पेज लेखन की अनुमति; `true` उस पेज के हर कोड पथ पर भरोसा करता है |
| `writeVerifyEnabled` | `true` | सफलता बताने से पहले हर लेखन को loader के पुनः-लागू स्थिति के विरुद्ध पुनः-सत्यापित करें |
| `writeVerifyTimeoutMs` | `3000` | लेखन सत्यापन के लिए पोलिंग बजट (ms) |
| `backupCount` | `5` | प्रति लेखन रखे जाने वाले `cordis.patch.yml` बैकअप |
| `catalogEntries` | `[]` | अनुशंसित सर्वर निर्देशिका के लिए उपयोगकर्ता ओवरले: प्रविष्टियाँ जुड़ती हैं, समान `id` वाली प्रविष्टि अंतर्निहित को बदल देती है |

</details>

profile patch में ओवरराइड उदाहरण:

```yaml
- insert:
    - id: mcp-panel
      name: dsh-mcp-panel
      config:
        probeEnabled: false
        outputLanguage: zh
        writeVerifyTimeoutMs: 5000
        backupCount: 10
```

## FAQ

<details>
<summary>क्या कनेक्शन स्थिति लाइव है? कुछ अवलोकित न होने पर क्या दिखता है?</summary>

0.3 मानक प्रोफ़ाइल पर, स्थिति आधिकारिक manager के `mcp-manager/status` इवेंट और `ctx.mcpManager.watch` लाइव स्ट्रीम से आती है; पैनल connecting/connected/waiting-credentials/waiting-authorization/failed/disabled चरण, प्रतीक्षा कारण, OAuth स्थिति, पुनःकनेक्शन संख्या और अंतिम त्रुटि दिखाता है। केवल manager रहित पुरानी प्रोफ़ाइलें फ़ीचर-डिटेक्टेड `mcp/status` seam पर लौटती हैं। अन-अवलोकित कनेक्शन फ़ील्ड `unknown` / `—` पढ़ते हैं; exit code और stderr पूँछ upstream द्वारा उजागर होने तक *upstream समर्थन लंबित* अंकित रहती हैं।

</details>

<details>
<summary>क्या कंसोल मेरा cordis.patch.yml बदलता है? लेखन गलत हो जाए तो?</summary>

manager प्रविष्टियाँ आधिकारिक Settings सेवा (`config.servers`) से लिखी जाती हैं, YAML सीधे बदलकर नहीं, और वे भी **डिफ़ॉल्ट रूप से बंद** हैं (`writeEnabled: false`)। `allowUnattendedWrites: false` के साथ, बिना चल रहे agent के प्लगइन्स-पेज से लेखन को अनुमोदन चाहिए। पुरानी `@deepseek-ai/dsh-mcp-client` पंक्तियों का लेखन केवल-जोड़ने वाले फ़्रैगमेंट ही रहता है: profile patch एक stdio `command` जोड़ सकता है जिसे host चलाता है, इसलिए लेखन सक्षम करना व्यावहारिक रूप से कोड निष्पादन की अनुमति देता है, और चल रहे agent के साथ लेखन `ctx.approval.request` से गुज़रना चाहिए और केवल `allowed-once` आगे बढ़ता है। दोनों पथ एक-बार उपयोग वाले preview token का उपयोग करते हैं जो क्रिया और revision/TTL से बँधे होते हैं, पर token **मानवीय पुष्टि का प्रमाण नहीं** है — जो भी कोड preview कर सकता है, वह token भी प्राप्त कर सकता है। पुराने लेखन नवीनतम `backupCount` बैकअप रखते हैं और loader के पुनः-लागू स्थिति के विरुद्ध पुनः-सत्यापित होते हैं; यदि loader ने इस लेखन को लागू नहीं किया, तो कंसोल बैकअप बहाल करता है और विफलता बताता है। manager लेखन Settings revision conflict जाँच और आधिकारिक सेवा सत्यापन पर निर्भर करते हैं। फ़्रैगमेंट हमेशा कॉपी योग्य रहते हैं।

</details>

<details>
<summary>क्या पैनल सामग्री मॉडल संदर्भ में जाती है? सीक्रेट या header लीक हो सकते हैं?</summary>

नहीं। पैनल सामग्री (स्टेटस कार्ड, CRUD, परीक्षण कंसोल, Resources ब्राउज़र) केवल प्लगइन्स पेज में दिखती है और कभी मॉडल संदर्भ में नहीं जाती; केवल `/mcp` आउटपुट मॉडल-पठनीय है और सत्र लॉग से पुनर्निर्माण योग्य है। रेंडर से पहले URL क्वेरी क्रेडेंशियल, userinfo पासवर्ड, header मान, bearer token और JWT रीडैक्ट होते हैं; कॉन्फ़िगर किए गए `headers` और env/header के **मान** कभी किसी स्नैपशॉट में नहीं आते (एडिटर केवल कुंजियाँ देखता है)। credential संग्रहीत करने पर मान केवल Host की आधिकारिक credentials सेवा को भेजा जाता है, और UI फिर केवल रेफ़रेंस का नाम दिखाता है। manager लेखन पूर्वावलोकन भी सुरक्षित मानों को `***` के रूप में दिखाते हैं।

</details>

<details>
<summary>आधिकारिक mcp-client से इसका क्या संबंध है? क्या यह उसे बदलता या बाधित करता है?</summary>

यह उन्हें नहीं बदलता। आधिकारिक manager/client ब्रिज, कनेक्शन जीवनचक्र, टूल रजिस्ट्रेशन, OAuth और प्रोटोकॉल के स्वामी हैं। यह प्लगइन उनकी स्थिति, टूल रजिस्ट्री और loader पढ़ता है; आधिकारिक Settings के ज़रिए manager `config.servers` संपादित करता है, आधिकारिक manager की OAuth/restart API कॉल करता है, और patch फ़्रैगमेंट केवल पुरानी पंक्तियों के लिए लिखता है। यह कोई prompt अनुभाग रजिस्टर नहीं करता और अपना कोई ट्रांसपोर्ट, OAuth फ़्लो या MCP प्रोटोकॉल लागू नहीं करता।

</details>

## सुरक्षा सीमाएँ

- **ब्रिज ब्रिज ही रहता है।** ट्रांसपोर्ट, MCP प्रोटोकॉल और OAuth फ़्लो आधिकारिक manager/client में ही रहते हैं; यह प्लगइन केवल manager की OAuth API के ज़रिए शुरू/रद्द/sign-out करता है।
- **कोई नकली स्थिति नहीं।** upstream अवलोकन के बिना कनेक्शन फ़ील्ड `unknown` / `—` दिखाते हैं; exit code और stderr पूँछ कभी गढ़े नहीं जाते।
- **लेखन डिफ़ॉल्ट रूप से बंद, दो-चरण बंधन और विफलता पर निदान योग्य।** manager लेखन revision conflict जाँच और आधिकारिक सत्यापन के साथ आधिकारिक Settings (`config.servers`) से होते हैं। पुराने लेखन उत्पन्न क्रियाएँ जोड़ते हैं, नवीनतम `backupCount` बैकअप रखते हैं, और सफलता बताने से पहले loader के विरुद्ध पुनः-सत्यापित होते हैं; छोड़ा गया patch कभी सफलता के रूप में नहीं पढ़ा जाता।
- **लेखन पथ का भरोसा मॉडल।** `writeEnabled` (डिफ़ॉल्ट `false`) manager Settings लेखन, पुराने लेखन, OAuth start/sign-out और credential संग्रहण को नियंत्रित करता है। `allowUnattendedWrites` (डिफ़ॉल्ट `false`) तय करता है कि प्लगइन्स पेज **बिना चल रहे agent** के लिख सकता है या नहीं; चल रहे agent के साथ लेखन `ctx.approval.request` से गुज़रना चाहिए और केवल `allowed-once` आगे बढ़ता है — कॉलर द्वारा घोषित कोई भी "confirmed" फ़्लैग विश्वसनीय नहीं है। एक-बार उपयोग वाले preview token गारंटी देते हैं कि preview और write एक ही समीक्षित क्रिया है; वे **मानवीय पुष्टि का प्रमाण नहीं** हैं।
- **कोई prompt इंजेक्शन नहीं।** पैनल **कोई prompt अनुभाग** रजिस्टर नहीं करता; मॉडल को दिखने वाला इसका एकमात्र पाठ दो टूल/कमांड विवरण हैं।

## अनुमतियाँ और डेटा

- **अनुमतियाँ**: `dshWorkshop` manifest `network:outbound` और `native-code:none` घोषित करता है।
- **डेटा**: स्नैपशॉट कभी कॉन्फ़िग मान नहीं रखते। manager प्रविष्टियाँ आधिकारिक Settings से लिखती हैं और पुरानी पंक्तियाँ केवल-जोड़ने वाले patch लिखती हैं (दोनों डिफ़ॉल्ट रूप से बंद)। credential मान केवल आधिकारिक credentials सेवा को जाते हैं; स्नैपशॉट, पूर्वावलोकन और त्रुटियाँ केवल रेफ़रेंस नाम या `***` दिखाती हैं। URL क्वेरी क्रेडेंशियल, userinfo पासवर्ड, header मान, bearer token और JWT रेंडर से पहले रीडैक्ट होते हैं।

## ज्ञात सीमाएँ

- **prompt टेम्पलेट और resource सदस्यताएँ** upstream समर्थन के लिए लंबित हैं — आधिकारिक क्लाइंट टूल और resources ब्रिज करता है, पर prompts या सदस्यताएँ नहीं।
- **exit code / stderr पूँछ** क्लाइंट के खुलने तक *upstream समर्थन लंबित* अंकित रहती हैं।
- **manager-स्वामित्व वाली पंक्तियाँ और रजिस्ट्रेशन केवल-पढ़ने योग्य** — `config.servers` प्रविष्टियाँ संपादन योग्य हैं; manager की सर्वर पंक्तियाँ और प्लगइन रजिस्ट्रेशन अपनी-अपनी परतों के स्वामित्व में रहते हैं।
- **रजिस्ट्रेशन-समय टूल allow/deny नीति** — host/ऊपरी नीति परत के पास ही रहती है; यह पैनल टूल रजिस्ट्री को लपेटता नहीं और आधिकारिक ब्रिज के दृश्य टूल सेट को नहीं बदलता।
- **कनेक्शन निदान सीमित** — कंसोल कभी कनेक्शन स्थिति नकली नहीं बनाता; अन-अवलोकनीय फ़ील्ड `unknown` / `-1` / `—` दिखते हैं; exit code/stderr पूँछ upstream द्वारा उजागर होने की प्रतीक्षा में हैं।
- **लेखन सत्यापित होते हैं, गारंटी नहीं** — कंसोल हर पुराने लेखन को loader के पुनः-लागू स्थिति के विरुद्ध पुनः-सत्यापित करता है और जब उसे लागू नहीं किया गया तो इस लेखन का बैकअप बहाल करता है।

## संगतता

| सतह | स्थिति |
|---|---|
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18 को सत्यापित): `engines.dsh >=0.2.2-0 <0.4.0-0`; manager पथ यूनिट-टेस्टेड हैं और 0.2 संगतता पथ बने हुए हैं। |
| Node | `^24.22.3 \|\| >=26.13.1` |
| प्लेटफ़ॉर्म | Web GUI (दोहरी सतह: host + ब्राउज़र) |
| मॉडल | कोई भी (पैनल सामग्री मॉडल संदर्भ नहीं है; केवल `/mcp` आउटपुट मॉडल-पठनीय है) |

## Resources और Prompts

Resources upstream में ब्रिज हैं: base bundle `@deepseek-ai/dsh-mcp-resources` माउंट करता है, आधिकारिक क्लाइंट हर कनेक्शन के resource प्रोवाइडर को `ctx.mcpResources` में रजिस्टर करता है, और वह पैकेज तीन साझा टूल रखता है (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`)। कंसोल उस सेवा और रजिस्टर्ड टूल को फ़ीचर-डिटेक्ट करता है, और हर सर्वर कार्ड पर केवल-पढ़ने वाला Resources ब्राउज़र (सूची / टेम्पलेट / URI पठन) देता है — हर कॉल **आधिकारिक टूल पाइपलाइन** से जाती है, और परिणाम कभी मॉडल संदर्भ में नहीं जाते।

MCP **prompt टेम्पलेट** और **resource सदस्यताएँ** अभी upstream में स्थगित हैं; क्षमता बोर्ड Prompts को **upstream समर्थन लंबित** अंकित करता है।

## इकोसिस्टम और गुणवत्ता

- [Gitee मिरर](https://gitee.com/perrylink/dsh-mcp-panel) (सिंक मिरर; GitHub कैनोनिकल है)
- [dshfind प्लगइन पेज](https://dshfind.com/plugins/PerryLink/dsh-mcp-panel) (इंस्टॉल और रैंकिंग)
- [OpenSSF Scorecard रिपोर्ट](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-mcp-panel) ([.github/workflows/scorecard.yml](.github/workflows/scorecard.yml) द्वारा संचालित)
- [dsh-plugin-doctor सत्यापन रिपोर्ट](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) ([.github/workflows/plugin-doctor.yml](.github/workflows/plugin-doctor.yml) द्वारा संचालित)
- [DSH Market](https://dsh.market/) (सूचीबद्ध)
- **1024 स्टोर चैनल**: एक बार `npm i -g dsh1024`, फिर `dsh1024 plugin --profile web add dsh-mcp-panel` ([deepseek1024.com](https://deepseek1024.com) इंस्टॉल रैंकिंग में गिना जाता है)
- [इकोसिस्टम नॉलेज बेस](https://perrylink.github.io/dsh-plugin-guide/) — मापे गए आँकड़े, मार्केटिंग नहीं: डेवलपमेंट गाइड · चयन डेटा · रखरखाव मानदंड

## डेवलपमेंट

```sh
pnpm run typecheck && pnpm run typecheck:ci && pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm pack
pnpm run check:readmes
# real-web-profile smoke: pre-seed DSH_VERIFY_HOME with the packed plugin first
DSH_VERIFY_HOME=<seeded-home> DSH_INSTALL_ANCHOR=<harness>/apps/cli/package.json \
  DSH_VERIFY_MANAGER_SMOKE=1 node scripts/verify-headless.mjs
```

`pnpm run typecheck` tsconfig `paths` के ज़रिए स्थानीय harness checkout के ताज़ा टाइप फ़ेस हल करता है, जबकि `typecheck:ci` npm-प्रकाशित `0.3.0-rc.4` फ़ेस हल करता है; दोनों हरे रहने चाहिए। `scripts/verify-headless.mjs` असली web profile बूट करता है और `/mcp` का सटीक आउटपुट छापता है। रिलीज़: `node scripts/release.mjs <x.y.z>` पूरा गेट चलाता है, कमिट करता है और स्थानीय रूप से `v<x.y.z>` टैग करता है (कभी पुश नहीं)।

README की छवियाँ [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) से प्रोग्रामेटिक रूप से बनती हैं (Pillow hero बनाता है, SVG संरचना हाथ से लिखी जाती है): hero `docs/assets/dsh-mcp-panel-hero-{zh,en}-{light,dark}.webp` लिखता है, संरचना चित्र `docs/assets/dsh-mcp-panel-flow-v5-{light,dark}.svg` लिखता है, और इसे सुरक्षित रूप से दोबारा चलाया जा सकता है। 2026-12-13 से hero वास्तविक स्क्रीनशॉट है, [`docs/assets/dsh-mcp-panel-hero-real.png`](docs/assets/dsh-mcp-panel-hero-real.png) (DSH Web GUI 0.3.0-rc.1, 1440×900); 2026-12-13 से demo एनिमेशन भी वास्तविक UI कैप्चर है, [`docs/assets/dsh-mcp-panel-demo-real.gif`](docs/assets/dsh-mcp-panel-demo-real.gif) (वही कैप्चर, 960×540, 10 fps, 25 फ़्रेम), और पुराने दोहरे-थीम वाले hero webp तथा पिछला सिंथेटिक demo illustrative mockup के रूप में सुरक्षित हैं।

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `mcp`, `mcp-client`, `observability`, `panel`

## परिवार और आभार

यह परियोजना [PerryLink](https://github.com/PerryLink) की DeepSeek Harness प्लगइन फ़ैमिली का हिस्सा है (सभी Apache-2.0)। अगर यह उपयोगी है, तो **एक स्टार अगले व्यक्ति को इसे खोजने में मदद करता है** — इसके पीछे कुछ भी बंद नहीं है।

- [@PerryLink](https://github.com/PerryLink) — निर्माता और अनुरक्षक।
- [@xiaoyuyu6420](https://github.com/xiaoyuyu6420) — स्वच्छ checkout बिल्ड विफलताओं के पीछे छूटी client devDependencies का निदान किया (PR #5)।
- [@feiler0](https://github.com/feiler0) — stdio MCP सर्वर जाँच का योगदान (stdin/stdout पर एक MCP initialize हैंडशेक) (PR #7, PR #15 के रूप में मर्ज)।

<details>
<summary>सभी प्लगइन विस्तारित करें</summary>

| प्लगइन | स्थिति |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 सेवानिवृत्त — रिपॉज़िटरी README देखें |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 फ़्रोज़न — रेपो README देखें |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 फ़्रोज़न — रेपो README देखें |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 फ़्रोज़न — रिपॉज़िटरी README देखें |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 फ़्रोज़न — रेपो README देखें |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 सेवानिवृत्त — रिपॉज़िटरी README देखें |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 सेवानिवृत्त — रिपॉज़िटरी README देखें |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## लाइसेंस

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-mcp-panel contributors

<p align="center"><sub>Apache-2.0 · सामुदायिक प्लगइन, DeepSeek से असंबद्ध।</sub></p>
