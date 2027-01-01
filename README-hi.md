<div align="center">

# dsh-mcp-panel

**DeepSeek Harness के लिए MCP प्रबंधन कंसोल: लाइव स्थिति निगरानी, Settings-आधारित सर्वर CRUD, OAuth क्रियाएँ और पृथक टूल ट्रायल कंसोल**

वर्तमान संस्करण `v0.8.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-mcp-panel-shot01-live-health.png" alt="dsh-mcp-panel Plugins MCP लाइव स्थिति और टूल सूची" width="100%">
  <br><sub>वास्तविक DSH Web UI: <strong>Plugins → MCP</strong> लाइव सर्वर स्थिति, टूल सूची और सैनिटाइज़्ड लक्ष्य</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot02-isolated-trial.png" alt="dsh-mcp-panel आइसोलेटेड टूल ट्रायल बेंच" width="100%">
      <br><sub>आइसोलेटेड टूल ट्रायल बेंच: चैट संदर्भ को प्रभावित किए बिना JSON अनुरोध और सैनिटाइज़्ड उत्तर</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-mcp-panel-shot03-settings-crud.png" alt="dsh-mcp-panel सर्वर संपादन मोडल और क्रेडेंशियल संदर्भ" width="100%">
      <br><sub><code>writeEnabled: true</code> के तहत सर्वर संपादन मोडल व <code>${credential:MCP_TOKEN}</code> संदर्भ</sub>
    </td>
  </tr>
</table>

## समस्या और उद्देश्य

कई MCP सर्वरों के लिए `cordis.yml` को मैन्युअल रूप से संपादित करना त्रुटि-प्रवण है, लाइव स्वास्थ्य निदान नहीं देता, और किसी टूल का परीक्षण करने पर मॉडल संदर्भ प्रदूषित हो जाता है। `dsh-mcp-panel` आधिकारिक `@deepseek-ai/dsh-mcp-manager` (और पुराने `@deepseek-ai/dsh-mcp-client` फ़ॉलबैक) के ऊपर एकीकृत Web UI तथा `/mcp` कमांड प्रदान करता है, जहाँ लेखन डिफ़ॉल्ट रूप से बंद और प्रतिवर्ती रहता है।

- **शून्य संदर्भ विस्तार और ईमानदार स्थिति**: कोई स्थायी मॉडल टूल या सिस्टम प्रॉम्प्ट नहीं जोड़ता; `ctx.mcpManager` और `mcp-manager/status` से वास्तविक स्थिति पढ़ता है तथा अनदेखे फ़ील्ड को `unknown` / `—` दिखाता है।
- **प्रतिवर्ती दोहरी लेखन प्रणाली**: manager प्रविष्टियाँ आधिकारिक Settings के माध्यम से revision जाँच के साथ संपादित होती हैं; पुराने client पंक्तियाँ `backupCount` बैकअप और loader पुनः-सत्यापन रोलबैक के साथ सुरक्षित रहती हैं।
- **पृथक टूल ट्रायल और MCP Apps पहचान**: आधिकारिक `ctx.tools.execute()` पाइपलाइन से टूल परीक्षण करता है और परिणाम को पैनल तक सीमित रखता है; `0.8.0` से MCP Apps (`SEP-1865` / `ui://`) क्षमता पहचान भी शामिल है।

## आर्किटेक्चर और डेटा प्रवाह

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-mcp-panel-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-mcp-panel-flow-v5-light.svg">
  <img alt="dsh-mcp-panel रीड और राइट डुअल-चैनल आर्किटेक्चर" src="docs/assets/dsh-mcp-panel-flow-v5-light.svg" width="100%">
</picture>

1. **पठन और निदान चैनल**: पहले `ctx.mcpManager` (`config.servers`, प्लगइन प्रविष्टियाँ, लाइव स्टेटस स्ट्रीम) पढ़ता है और अनुपस्थिति में `dsh-mcp-client` पर फ़ॉलबैक करता है; संवेदनशील जानकारी छिपाकर **Plugins → MCP** और `/mcp` में दिखाता है।
2. **सुरक्षित लेखन और OAuth चैनल**: डिफ़ॉल्ट रूप से `writeEnabled: false`; सक्षम करने पर Settings CRUD, OAuth लॉगिन/लॉगआउट, `${credential:REF}` द्वारा होस्ट `credentials` बचत और preview token के साथ पैच लेखन चलता है।
3. **पृथक ट्रायल और संसाधन ब्राउज़र**: `ctx.tools.execute()` से टूल परीक्षण और `@deepseek-ai/dsh-mcp-resources` से रीड-ओनली संसाधन ब्राउज़िंग होती है; परिणाम मॉडल संदर्भ में नहीं जाते।

## 3-मिनट क्विकस्टार्ट

### 1. प्लगइन इंस्टॉल करें

```bash
dsh plugin --profile web add dsh-mcp-panel
```

### 2. स्थिति जाँचें और टूल आज़माएँ

```text
/mcp
/mcp everything tools
/mcp everything health
/mcp everything probe
/mcp everything call echo '{"message": "hi"}'
```

आप DSH Web GUI में **Plugins → MCP** खोलकर कनेक्शन चरण, रीकनेक्ट गणना, टूल सूची और स्व-उपचार सुझाव भी देख सकते हैं।

## कमांड और क्षमताएँ

| सतह | प्रकार | विवरण |
| :--- | :--- | :--- |
| `/mcp` | कमांड | प्रत्येक MCP सर्वर के लिए एक-पंक्ति लाइव स्थिति सारांश |
| `/mcp <server> tools` | कमांड | मॉडल को दिखने वाले `mcp__*` टूल नाम और विवरण सूचीबद्ध करता है |
| `/mcp <server> health` | कमांड | मास्क की गई त्रुटियों से ENOENT, टाइमआउट, 401 आदि के लिए सुधार सुझाव |
| `/mcp <server> probe` | कमांड | बैकग्राउंड कनेक्टिविटी प्रोब (manager / streamable-http / stdio) |
| `/mcp <server> restart` | कमांड | manager-प्रबंधित MCP सर्वर को पुनः प्रारंभ करता है |
| `/mcp <server> call <tool> [json]` | कमांड | आधिकारिक `ctx.tools.execute()` पाइपलाइन से टूल परीक्षण |
| `mcp_probe` | टूल | वैकल्पिक बैकग्राउंड कनेक्टिविटी प्रोब टूल (`probeEnabled` द्वारा नियंत्रित) |
| **Plugins → MCP** / `mcpPanel` | Web UI / Remote | स्थिति कार्ड, Settings CRUD, OAuth, Resources ब्राउज़र और टूल ट्रायल कंसोल |

## कॉन्फ़िगरेशन

`cordis.patch.yml` में इन 7 प्रमुख कुंजियों को ओवरराइड किया जा सकता है (सभी 16 कुंजियाँ [docs/configuration.md](docs/configuration.md) में हैं):

| कुंजी | डिफ़ॉल्ट | विवरण |
| :--- | :--- | :--- |
| `probeEnabled` | `true` | `mcp_probe` बैकग्राउंड कनेक्टिविटी प्रोब टूल पंजीकृत करें |
| `probeTimeoutMs` | `10000` | एकल कनेक्टिविटी प्रोब टाइमआउट (मिलीसेकंड) |
| `outputLanguage` | `en` | `/mcp` आउटपुट भाषा (`en` / `zh` / `es` / `pt` / `hi`) |
| `writeEnabled` | `false` | लेखन मास्टर स्विच (Settings CRUD, पुराने पैच, OAuth और क्रेडेंशियल सहेजने हेतु आवश्यक) |
| `allowUnattendedWrites` | `false` | कोई एजेंट न चलने पर Settings पृष्ठ से प्रत्यक्ष लेखन की अनुमति दें |
| `writeVerifyEnabled` | `true` | सफलता रिपोर्ट करने से पहले loader रीप्ले स्थिति से प्रत्येक लेखन सत्यापित करें |
| `backupCount` | `5` | पुराने पैच लेखन हेतु सहेजे जाने वाले `cordis.patch.yml` बैकअप की संख्या |

## सुरक्षा सीमाएँ और विकास सत्यापन

- **लेखन विश्वास और गोपनीयता**: सक्रिय एजेंट होने पर सभी लेखन `ctx.approval.request` (`allowed-once` केवल) से गुजरते हैं; URL क्रेडेंशियल, हेडर, `args` सीक्रेट्स, Bearer टोकन और JWT प्रदर्शन से पहले मास्क किए जाते हैं। विवरण [SECURITY.md](SECURITY.md) और [PRIVACY.md](PRIVACY.md) में देखें।
- **स्थानीय सत्यापन और पारिस्थितिकी तंत्र**: lint, संस्करण सिंक, टाइपचेक, यूनिट टेस्ट और 11-भाषा README सिंक के लिए `pnpm run check` चलाएँ। संगतता [docs/compatibility.md](docs/compatibility.md) और प्लगइन सूची [docs/family.md](docs/family.md) में देखें। [Apache-2.0](LICENSE) लाइसेंस के अंतर्गत उपलब्ध।
