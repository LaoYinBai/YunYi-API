import fs from 'node:fs/promises'
import path from 'node:path'

const LOCALES_DIR = path.resolve('src/i18n/locales')

function stableStringify(obj) {
  return `${JSON.stringify(obj, null, 2)}\n`
}

const newKeys = {
  en: {
    'Built for teams': 'Built for teams',
    'Expand all': 'Expand all',
    'One API for every model you need.': 'One API for every model you need.',
    'OpenAI compatible': 'OpenAI compatible',
    'Route, observe, and scale AI requests from one calm workspace.':
      'Route, observe, and scale AI requests from one calm workspace.',
    'Select preset': 'Select preset',
  },
  zh: {
    'Built for teams': '为团队打造',
    'Expand all': '全部展开',
    'One API for every model you need.': '一个 API，连接你需要的所有模型。',
    'OpenAI compatible': '兼容 OpenAI',
    'Route, observe, and scale AI requests from one calm workspace.':
      '在一个简洁的工作空间中路由、监测并扩展 AI 请求。',
    'Select preset': '选择预设',
  },
  'zh-TW': {
    'Built for teams': '為團隊打造',
    'Expand all': '全部展開',
    'One API for every model you need.': '一個 API，連接你需要的所有模型。',
    'OpenAI compatible': '相容 OpenAI',
    'Route, observe, and scale AI requests from one calm workspace.':
      '在一個簡潔的工作空間中路由、監測並擴展 AI 請求。',
    'Select preset': '選擇預設',
  },
  fr: {
    'Built for teams': 'Conçu pour les équipes',
    'Expand all': 'Tout développer',
    'One API for every model you need.':
      'Une API pour tous les modèles dont vous avez besoin.',
    'OpenAI compatible': 'Compatible avec OpenAI',
    'Route, observe, and scale AI requests from one calm workspace.':
      'Routez, observez et faites évoluer vos requêtes IA depuis un espace de travail serein.',
    'Select preset': 'Sélectionner un préréglage',
  },
  ja: {
    'Built for teams': 'チーム向けに設計',
    'Expand all': 'すべて展開',
    'One API for every model you need.':
      '必要なすべてのモデルに、1つのAPIでアクセス。',
    'OpenAI compatible': 'OpenAI互換',
    'Route, observe, and scale AI requests from one calm workspace.':
      'ひとつの落ち着いたワークスペースから、AIリクエストをルーティング、監視、拡張。',
    'Select preset': 'プリセットを選択',
  },
  ru: {
    'Built for teams': 'Для команд',
    'Expand all': 'Развернуть все',
    'One API for every model you need.':
      'Один API для всех нужных вам моделей.',
    'OpenAI compatible': 'Совместим с OpenAI',
    'Route, observe, and scale AI requests from one calm workspace.':
      'Маршрутизируйте, отслеживайте и масштабируйте запросы к ИИ из единого удобного рабочего пространства.',
    'Select preset': 'Выбрать предустановку',
  },
  vi: {
    'Built for teams': 'Thiết kế cho đội nhóm',
    'Expand all': 'Mở rộng tất cả',
    'One API for every model you need.': 'Một API cho mọi mô hình bạn cần.',
    'OpenAI compatible': 'Tương thích với OpenAI',
    'Route, observe, and scale AI requests from one calm workspace.':
      'Định tuyến, theo dõi và mở rộng các yêu cầu AI từ một không gian làm việc tập trung.',
    'Select preset': 'Chọn cài đặt sẵn',
  },
}

async function main() {
  let totalAdded = 0

  for (const [locale, trans] of Object.entries(newKeys)) {
    const filePath = path.join(LOCALES_DIR, `${locale}.json`)
    const json = JSON.parse(await fs.readFile(filePath, 'utf8'))

    let count = 0
    for (const [key, value] of Object.entries(trans)) {
      if (!Object.hasOwn(json.translation, key)) {
        json.translation[key] = value
        count++
      } else if (json.translation[key] !== value) {
        json.translation[key] = value
        count++
      }
    }

    if (count > 0) {
      json.translation = Object.fromEntries(
        Object.entries(json.translation).sort(([a], [b]) => a.localeCompare(b))
      )
      await fs.writeFile(filePath, stableStringify(json), 'utf8')
    }

    console.log(`${locale}: ${count} translations applied`)
    totalAdded += count
  }

  console.log(`\nTotal: ${totalAdded} translations applied`)
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
