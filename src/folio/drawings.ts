// The order on the desk also controls the forward link on each sheet.
// Leave the old addresses available to anyone who bookmarked a study.
export const shelf = [
  'robotic-palletizing',
  'marveious-style-engine',
  'willow-brook',
  'idx-ownership-data-pipeline',
  'stockbit-mcp',
] as const

type Translation = (en: string, ja: string) => string
type Plate = [label: string, alt: string, caption: string]
type Study = { name: string; frames: [Plate, Plate, Plate] }
type Work = (typeof shelf)[number]

export function drawings(t: Translation): Record<Work, Study> {
  return {
    'marveious-style-engine': {
      name: 'fork',
      frames: [
        [
          t('Position', '初期局面'),
          t(
            'White has a king on e1 and a knight on b5. Black has a king on e8 and a rook on a8.',
            '白はキングがe1、ナイトがb5。黒はキングがe8、ルークがa8。',
          ),
          t(
            'White to move. Can the knight attack both black pieces in one move?',
            '白の手番。ナイトで黒の2つの駒を同時に狙えるでしょうか。',
          ),
        ],
        [
          t('Check', 'チェック'),
          t(
            'The knight moves from b5 to c7, forking the king on e8 and the rook on a8.',
            'ナイトがb5からc7に跳び、e8のキングとa8のルークを両取り。',
          ),
          t(
            'Nc7+ gives check. Black has to save the king, leaving the rook behind.',
            'Nc7+でチェック。黒がキングを逃がす間に、ルークが取り残されます。',
          ),
        ],
        [
          t('Capture', '捕獲'),
          t(
            'Two branches show Kd7 and Kf8. On the board the king went to d7 and the knight took the rook on a8.',
            'Kd7とKf8の2つの分岐。盤上ではキングがd7に移動し、ナイトがa8のルークを取りました。',
          ),
          t(
            'After Kd7, White plays Nxa8. Kf8 would also lose the rook. These are two example replies.',
            'Kd7の後に白はNxa8。別の応手の例として、Kf8でも同じようにルークを取れます。',
          ),
        ],
      ],
    },
    'robotic-palletizing': {
      name: 'parcel',
      frames: [
        [
          t('Camera', '撮影'),
          t(
            'A depth camera looks down at a stack of overlapping cartons. A detail view marks the top of one box.',
            '重なった段ボール箱を深度カメラが見下ろし、1箱の天面を拡大した図。',
          ),
          t(
            'Which parcel can the robot lift? I use colour and depth to tell the top of one box from the side of another.',
            'ロボットが持ち上げられるのはどの箱か。色と奥行きから、隣の箱の側面と上面を見分けます。',
          ),
        ],
        [
          t('Surfaces', '領域分割'),
          t(
            'Dots indicate points on upward-facing surfaces. The target is inside an exposed face.',
            '上を向いた面に点群を重ね、露出した面の内側に把持位置の候補を示しています。',
          ),
          t(
            'I also tested segmentation on 3D point clouds. The useful region is an exposed top face with space for the gripper.',
            '3次元点群の領域分割も試しました。必要なのは、上からグリッパーを当てられる露出した面です。',
          ),
        ],
        [
          t('Placement', '配置'),
          t(
            'An arrow connects the lifted parcel to a narrow gap on the pallet, with its longer edge turned to fit.',
            '持ち上げた荷物を回転させ、パレット上の細長い空きスペースに合わせます。',
          ),
          t(
            'I wrote the placement logic to consider both the space a box takes and how well its base is supported.',
            '箱の向きを決めるときは、空きスペースと底面をどれだけ安定して支えられるかの両方を考慮します。',
          ),
        ],
      ],
    },
    'willow-brook': {
      name: 'brook',
      frames: [
        [
          t('Library', '図書館'),
          t(
            'The footpath ends at a round wooden door next to the glasshouse.',
            '小道の先にガラス温室と木のアーチ扉が並びます。',
          ),
          t(
            'At the library you can read my work at one table and play my chess engine at another.',
            '図書館では、机で作品集を開いたり、別のテーブルで自作のチェスエンジンと対戦したりできます。',
          ),
        ],
        [
          t('Page turn', '本の動き'),
          t(
            'A sheet lifts and bends across the spine of an open book.',
            '開いた本の紙が持ち上がり、背を越えてしなります。',
          ),
          t(
            'Each strip of paper keeps its length as the leaf turns in 3D. The article stays still so you can select the words.',
            '3Dの紙を細く分割し、一つひとつの長さを保ったまま曲げています。横の本文は動かず、文字を選択できます。',
          ),
        ],
        [
          t('Hollow', '洞窟'),
          t(
            'A large axolotl surfaces between giant mushrooms and sends ripples across the lake.',
            '巨大なキノコに囲まれた湖にウーパールーパーが顔を出し、波紋が広がります。',
          ),
          t(
            'In Mooncap Hollow, a fish left as an offering sets up a meeting in the hot spring. The view drops to water level when you borrow the creature’s gills.',
            '月傘の洞窟では、魚を供えて温泉で待つと湖の主に会えます。えらを借りると視点が水面まで下がります。',
          ),
        ],
      ],
    },
    'idx-ownership-data-pipeline': {
      name: 'rows',
      frames: [
        [
          t('Disclosure', '開示資料'),
          t('Sample PDF with A at 7.2%, B at 4.0% and C at 5.1%.', '架空のPDF例。Aは7.2％、Bは4.0％、Cは5.1％。'),
          t(
            'Copying a PDF can separate a name from its percentage. In this example the 7.2% belongs to A.',
            'PDFから文字をコピーすると、名前と保有率の対応が崩れます。この架空の例で7.2％を保有するのはAです。',
          ),
        ],
        [
          t('Coordinates', '座標'),
          t(
            'Column guides around each word separate names and percentages.',
            '各単語を囲む補助線で、名前と保有率を列ごとに分けます。',
          ),
          t(
            'I use word coordinates from pdfplumber to put each value back on the right row and in the right column.',
            'pdfplumberで取り出した単語の座標を使って、各値を元の行と列に戻します。',
          ),
        ],
        [
          t('Workbook', '出力'),
          t(
            'The sample workbook retains A and C. B falls below the 5% threshold.',
            'AとCが残り、保有率5％未満のBは除外されます。',
          ),
          t(
            'A and C meet the 5% threshold. The workbook keeps those rows and the app flags uncertain extractions for review.',
            'AとCは保有率5％以上なので出力します。抽出に不確かな点があればアプリが確認を促します。',
          ),
        ],
      ],
    },
    'stockbit-mcp': {
      name: 'market',
      frames: [
        [
          t('Request', '照会'),
          t(
            'An AI client sends a request through an MCP server to a market data source.',
            'AIクライアントからMCPサーバー経由で市場データを照会します。',
          ),
          t(
            'An AI client can ask for broker activity, the order book or intraday prices through a Stockbit session.',
            'Stockbitのセッションを使い、証券会社別の売買動向、板情報、日中の値動きを照会できます。',
          ),
        ],
        [
          t('Response', '応答'),
          t(
            'A response returns through MCP. The terminal displays an example candlestick chart.',
            'MCP経由でデータが戻り、画面にローソク足の例が表示されます。',
          ),
          t(
            'The client can compare the returned data or plot prices. The chart here is an illustration.',
            '取得したデータの比較や価格のグラフ化ができます。図の数値は説明用の例です。',
          ),
        ],
        [
          t('Simulation', '模擬取引'),
          t(
            'A paper ledger stamped SIM sits apart from the live market feed.',
            '市場データと切り離した台帳に模擬取引の印が押されています。',
          ),
          t(
            'Brokerage access is read-only. A simulated trade stays in a separate ledger and never reaches the exchange.',
            '証券口座は読み取り専用です。模擬取引の記録は別に管理し、取引所には発注しません。',
          ),
        ],
      ],
    },
  }
}
export const plateUrl = (stem: string, i: number) => '/folio/plates/' + stem + '-' + i + '.svg'
export function studyFigure(study: Study, t: Translation) {
  const { name, frames } = study
  return `<div class="folio-study" data-study="${name}">
    <div class="folio-steps" role="group" aria-label="${t('Illustration steps', '図の切り替え')}" hidden></div>
    <div class="folio-views" aria-live="polite" aria-atomic="true">${frames
      .map(
        ([label, alt, caption], i) =>
          `<figure data-frame="${i}"><img width="1040" height="592" src="${plateUrl(name, i)}" alt="${alt}" loading="lazy" decoding="async"><figcaption><strong>${label}</strong> ${caption}</figcaption></figure>`,
      )
      .join('')}</div>
  </div>`
}
