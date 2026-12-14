import { drawings, shelf, studyFigure, plateUrl } from './drawings.ts'
import source from './source.json' with {type:'json'}

export type Language = 'en'|'ja'
export type Story={id:string,title:string,body:string,unlisted?:boolean}
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const outside=(href:string,title:string)=>`<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(title)}</a>`
const chapter=(path:string,title:string)=>`<a href="#${path}">${title}</a>`
const work=(index:number,title?:string)=>chapter('projects/'+source.projects[index].slug,title??source.projects[index].title)
const pdf='/folio/Marvel-Harisson-resume.pdf'
const email=source.contacts.email.slice(7)
const mail=`<a href="${source.contacts.email}">${email}</a>`
const profile=outside(source.contacts.github,'INo-xious')
const competition='https://www.ritsumei.ac.jp/sports-culture/culture/topics/detail/?id=990'
const movement='https://github.com/Rione-at-Home/ros2_crane_and_turtle_ws/pull/2'

// Public IBM SkillsBuild badges. Keep each issuer's original title in both editions.
const badges=[
  ['Craft Precise Prompts for AI Models','0b0aac07-1959-48e7-ba18-cd2d53ce2133'],
  ['Generative AI Essentials: Using LLMs to Work with Data','46f05cf9-d677-43ac-9285-b43544e9ac3a'],
  ['Make Agentic AI Work for You','ac15d35c-9afc-4c73-9f2b-2845f583b071'],
  ['AI Fundamentals: Language and Vision in AI','ecb8ba0c-9bd3-4c68-97e1-6c8c69b17a87'],
  ['AI Fundamentals: Foundations for Understanding AI','be9034e8-7b43-4a74-847f-fc38377b1600'],
  ['Retrieval-Augmented Generation for Enhanced AI Outputs','ed36412f-f509-4d9e-8480-805fef74c476'],
] as const

const choice=(locale:Language)=>(en:string,ja:string)=>locale==='ja'?ja:en
export const nav=(locale:Language)=>{
 const t=choice(locale)
 return [
   ['about',t('About','自己紹介')],['projects',t('Projects','プロジェクト')],
   ['contributions',t('Open source','オープンソース')],['lab',t('Robotics and labs','ロボットと研究室')],
   ['timeline',t('Timeline','これまでの歩み')],['awards',t('Awards','受賞歴')],
   ['resume',t('Résumé','履歴書')],['contact',t('Contact','連絡先')],
 ]
}
export const exitLabel=(locale:Language)=>choice(locale)('Back to Willow Brook','村へ戻る')
export const languageLabel=(locale:Language)=>choice(locale)('日本語','English')
export const indexLabel=(locale:Language)=>choice(locale)('Contents','目次')

export function book(locale:Language){
  const t=choice(locale)
  const degree=outside('https://en.ritsumei.ac.jp/ise/isse/',t('Information Systems Science and Engineering','情報システムサイエンス・エンジニアリングコース'))
  const chapters=new Map<string,Story>()
  const intro=(text:string)=>`<p class="folio-intro">${text}</p>`
  const put=(id:string,title:string,body:string)=>chapters.set(id,{id,title,body})
  const band=(heading:string,body:string)=>`<section class="folio-section"><h2>${heading}</h2>${body}</section>`
  const note=(heading:string,body:string)=>`<p><strong>${heading}</strong> ${body}</p>`
  const cut=(print:string)=>`<img class="folio-cut" width="256" height="256" alt="" loading="lazy" decoding="async" src="/folio/plates/${print}.svg">`
  const when=(print:string,date:string,what:string,body:string)=>`<div class="folio-period"><dt>${cut(print)}${date}</dt><dd><h2>${what}</h2><p>${body}</p></dd></div>`
  const photo=(file:string,alt:string,caption:string,width:number,height:number)=>`<figure><a class="folio-photo" href="/folio/${file}" target="_blank" rel="noopener" aria-label="${escape(t('Open full image','画像を開く')+' — '+alt)}"><img src="/folio/${file}" alt="${escape(alt)}" loading="lazy" width="${width}" height="${height}" decoding="async"></a><figcaption>${caption}</figcaption></figure>`
  const laboratory=photo('ri-one.jpg',t('Two members of Ri-one working with a laptop mounted on a robot in the lab.','研究室でロボットに載せたノートパソコンを使うRi-oneのメンバー。'),t('A development session with Ri-one’s @Home League team.','Ri-oneの@Homeリーグでの開発風景。'),891,670)
  const paper=outside(competition,t('Ritsumeikan’s competition report','立命館大学の大会レポート'))
  const kobuki=outside(movement,t('Kobuki movement fix','Kobukiの移動処理の修正'))
  const ri=outside('https://rione.org/home-league/','Ri-one @Home League')
  const college=t('College of Information Science and Engineering','情報理工学部')
  const duration=t('April 2026 to March 2030 (expected)','2026年4月入学、2030年3月卒業予定')
  const contact=chapter('contact',t('Contact me','連絡先'))
  const cvLinks=`<div class="folio-pdf">${outside(pdf,t('Open résumé (PDF)','英語の履歴書を開く（PDF）'))}<a href="${pdf}" download="Marvel-Harisson-resume.pdf">${t('Download PDF, 110 KB','PDFを保存（110 KB）')}</a></div>`

  put('about','Marvel Harisson',`
    <div class="folio-about">
      <div>
        ${intro(t('I work on computer vision for robots. I’m a first-year engineering student at Ritsumeikan University in Osaka.','立命館大学情報理工学部の1回生です。大阪で、ロボットが荷物をつかむための画像認識ソフトウェアを開発しています。'))}
        <div class="folio-inline">${chapter('projects',t('Projects','プロジェクト'))}${chapter('resume',t('Résumé','履歴書'))}${contact}</div>
        <p>${t('At iCOM Giken, I combine camera images with depth measurements to help a robot '+work(7,'find a grip on an unfamiliar parcel')+'.', '初めて見る荷物が積み重なっていたら、'+work(7,'ロボットはどの面をつかめばいいのか')+'。インターン先のiCOM技研でこの課題に取り組んでいます。')}</p>
        <p>${t('I’m on the computer vision team at '+chapter('lab','Ri-one')+', where we build service robots for the home. Away from the lab, I write a '+work(0,'chess engine in C++')+' and use Python to '+work(1,'read Indonesian stock exchange disclosures')+'.','大学ではロボットサークル'+chapter('lab','Ri-one')+'の画像認識チームで、家庭用サービスロボットを開発しています。個人では'+work(0,'C++のチェスエンジン')+'や、'+work(1,'インドネシア証券取引所の開示資料を読み取るPythonツール')+'を作っています。')}</p>
        <p>${t('You can find my code on GitHub as '+profile+'.','GitHubでは'+profile+'としてコードを公開しています。')}</p>
      </div>
      <div class="folio-about-photo">${laboratory}</div>
    </div>
    <p class="folio-personal">${t('I play badminton with Nexus on campus. I also play chess and Pokémon, and build redstone circuits in Minecraft.','大学のサークルNexusでバドミントンをしています。チェスやポケモンで遊んだり、Minecraftでレッドストーン回路を組んだりするのも好きです。')}</p>`)

  const texts=[
    {
      summary:t('A C++20 chess engine you can play at the library table.', '図書館で対戦できるC++20のチェスエンジン。'),
      title:'Marvelous Engine',
      alt:t('The early Marvelous chess interface with the board, move history and search settings.', '盤面、棋譜、探索設定を表示したMarvelousの初期画面。'),
      caption:t('An earlier interface for testing positions and search depth.','局面や探索の深さを確認するための初期画面。'),
      body:`<p data-play-note>${t('Try a position against Marvelous at the Garden Library.','図書館でMarvelousと対戦できます。')}</p>
      ${band(t('How the engine chooses a move','指し手の決め方'),`<p>${t('I wrote Marvelous in C++20. It generates legal moves, then searches possible replies. Alpha–beta pruning lets it skip lines that cannot improve the choice. An efficiently updatable neural network (NNUE) scores positions.','C++20で一から書いたエンジンです。合法手を生成し、相手の応手を先読みします。αβ法で結果を改善しない枝を省き、差分を効率よく更新できるニューラルネットワーク（NNUE）で局面を評価します。')}</p>
      <p>${t('A chess program sends a position and move history over UCI, the Universal Chess Interface. Marvelous returns a move. I embedded the model weights in the executable.','対局画面はUCIという通信規格で局面と棋譜を渡し、エンジンから次の一手を受け取ります。モデルの重みは実行ファイルに組み込みました。')}</p>`)}
      <p>${t('In an earlier Python study I read public Chess.com game records to see which moves individual players preferred.','別の実験ではChess.comの公開棋譜をPythonで読み、プレイヤーごとの好みの手を調べました。')}</p>`
    },
    {
      title:'IDX Ownership Data Pipeline',
      summary:t('Rebuilding ownership tables from Indonesian PDFs.','インドネシアの開示PDFから株式保有表を復元し、Excelに出力。'),
      alt:t('Shareholder disclosures and PDF results on the Indonesia Stock Exchange website.','インドネシア証券取引所の株式保有に関する開示とPDFの検索結果。'),
      caption:t('The exchange’s disclosure search, filtered for shareholdings of at least 5%.','株式保有率5％以上の開示資料に絞った検索画面。'),
      body:`<p>${t('I use Playwright to find shareholding disclosures on the Indonesia Stock Exchange website. A Streamlit app runs the extraction, Pandas structures the rows and OpenPyXL writes the Excel file.','Playwrightでインドネシア証券取引所の開示資料を探します。Streamlitから処理を実行し、Pandasで行を整理してOpenPyXLでExcelに書き出します。')}</p>`
    },
    {
      title:t('Mobile robot and gripper','移動ロボットとグリッパー'),
      summary:t('Setting a starting pose for a robot arm and adjusting how it approaches an object.','アームの初期姿勢を決め、対象物に近づく動きを調整しました。'),
      alt:t('A hand holding a small robotic arm over a container of hardware parts.','部品箱の上で手に持った小型ロボットアーム。'),
      caption:t('Checking the arm assembly during early hardware work.','開発初期にアームの組み立てを確認している様子。'),
      body:`<p>${t('The gripper has to meet an object at the right height and angle. I used a drink can as an example to think through how a robot could approach, grasp and set down an object.','グリッパーで物をつかむには、高さと角度を合わせる必要があります。飲み物の缶を例に、接近し、つかんで置くまでの動作を考えました。')}</p>
        <p>${t('The proposed setup pairs a TurtleBot2 base with Kobuki drive hardware, an A1 RPLiDAR for navigation, a camera for detection and a robotic arm for grasping. The full retrieval sequence is a concept.','TurtleBot2のKobuki台車に、移動用のA1 RPLiDAR、物体認識用のカメラ、把持用のアームを組み合わせる構想です。一連の動作全体はまだ構想段階です。')}</p>
        ${band(t('Work on the shared arm','共同開発したアームの作業'),`<p>${t('In the shared ROS 2 workspace, I '+outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/3','defined the initial arm pose and adjusted its approach')+'. I also '+outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/6','added controls for placing the can')+'.','共同のROS 2ワークスペースでは、'+outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/3','アームの初期姿勢と接近姿勢を調整')+'し、'+outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/6','缶を置く操作ボタン')+'を追加しました。')}</p>`)}`
    },
    {
      title:t('Pac-Man Processing Game','Processingの迷路ゲーム'),
      summary:t('A Python agent chooses moves in a Java maze game over a TCP connection.','TCP経由でJavaの迷路ゲームを操作するPythonエージェント。'),
      alt:t('A blue maze diagram with geometric tokens beside a network-state study.','青い迷路と幾何学的な駒、通信状態の図。'),
      caption:t('A concept study of the maze and the state exchanged over the network.','迷路とネットワークでやり取りする状態の構想図。'),
      body:`<p>${t('In Processing, I built a grid-based maze game with movement rules, pellets and win or lose states. A grid made it possible to describe a position without sending a rendered image to another program.','Processingで、移動ルール、餌、勝敗の状態を持つマス目の迷路ゲームを作りました。マス目で表現すると、描画した画像を送らなくても別のプログラムに状況を伝えられます。')}</p>
      <p>${t('The linked repository contains the Python agent. It receives live game state as JSON over TCP and sends a movement command back to the Java game.','リンク先のリポジトリはPythonエージェントのコードです。JavaのゲームからTCPでJSON形式の状態を受け取り、移動指示を送り返します。')}</p>`
    },
    {
      title:'GitHub Profile README',
      summary:t('A Markdown introduction to my work and what I’m learning.','制作物と学んでいる技術をまとめたMarkdownの自己紹介。'),
      alt:t('An earlier GitHub profile with a red Marvel banner and student introduction.','赤いMarvelのバナーと自己紹介がある以前のGitHubプロフィール。'),
      caption:t('The profile, with its original red masthead.','赤い見出しを使った当時のプロフィール。'),
      body:`<p>${t('I wanted a reader landing on my GitHub profile to find the relevant repository quickly. I wrote a short student introduction, picked examples and linked directly to them.','GitHubのプロフィールから、興味のあるリポジトリへすぐに移れるようにしました。学生としての短い自己紹介を書き、代表作を選んで直接リンクしました。')}</p>
      <p>${t('The README uses Markdown, descriptive links and relative paths for its images. I separated the tools I use now from the subjects I’m still learning.','READMEはMarkdownで書き、リンク先が分かる文言と画像の相対パスを使いました。現在使っている道具と勉強中の分野を分けて紹介しています。')}</p>`
    },
    {
      title:'Stockbit MCP',
      summary:t('A read-only bridge from an AI client to Indonesian market data.','インドネシアの市場データに接続する非公式のTypeScript製MCPサーバー。'),
      body:`<p>${t('I built this unofficial Model Context Protocol server in TypeScript so I could ask about Indonesian market activity without switching between screens. It works with an existing Stockbit session.','画面を切り替えずにインドネシア市場の動向を調べられるよう、TypeScriptで非公式のModel Context Protocolサーバーを作りました。Stockbitの既存のセッションを利用します。')}</p>`
    },
    {
      title:t('Deterministic Regression Testing','AIエージェントの回帰テスト'),
      summary:t('A Python toolkit for recording and replaying AI agent interactions.','AIエージェントのやり取りを記録し再生するPythonツール。'),
      body:`<p>${t('When an agent behaves differently after a code change, the responses it received may also have changed. I record interactions in JSONL fixtures and replay the captured responses. That gives me the same inputs when I look for the point where two runs diverge.','コードの変更後にエージェントの動作が変わったとき、外部から受け取った応答も変わっているかもしれません。やり取りをJSONL形式で記録し、保存した応答を再生することで、同じ入力を使って実行結果の違いを追えます。')}</p>`
    },
    {
      title:t('Robotic parcel picking','ロボットによる荷物の把持'),
      summary:t('Vision and pallet loading at iCOM Giken.','iCOM技研での荷物の認識と配置計画。'),
      body:`${band(t('Training for unfamiliar parcels','初めて見る荷物に対応するために'),`<p>${t('At '+chapter('timeline','iCOM Giken')+', I trained and evaluated RGB-D fusion and point cloud segmentation models. The drawings above illustrate the problem with sample boxes.','インターン先の'+chapter('timeline','iCOM技研')+'で、RGB-D融合モデルと点群の領域分割モデルを学習・評価しました。上の図は例として描いたものです。')}</p>
        <p>${t('I used BlenderProc to generate synthetic colour and depth images. By varying the simulated scenes through domain randomization, I could train the model to separate parcels without assigning a class to every type of package.','BlenderProcでカラー画像と深度画像を合成しました。ドメインランダム化でシーンに変化をつけ、荷物の種類ごとにクラスを割り当てずに境界を学習させました。')}</p>
        <p>${t('I also develop backend software for Universal Robots.','Universal Robots向けのバックエンドも開発しています。')}</p>`)}`
    },
    {
      title:'Willow Brook',
      summary:t('A walkable portfolio built in Three.js and Blender.','Three.jsとBlenderで作った、歩いて巡れる作品集。'),
      body:`<p>${t('I modelled the village in Blender and built the site with TypeScript, Three.js and Vite. You can link straight to an article and read it while the room loads. The '+work(0,'chess engine')+' downloads only when you want to play.','Blenderで村をモデリングし、TypeScript、Three.js、Viteでサイトを作りました。直リンクで記事を開くと部屋の読み込み中から本文を読めます。'+work(0,'チェスエンジン')+'は対戦するときにだけ読み込みます。')}</p>`
    },
    {
      title:t('Ritsumeikan University Coursework','立命館大学の授業課題'),
      summary:t('Programming exercises from my studies at Ritsumeikan.','立命館大学で取り組んだプログラミング演習。'),
      body:`<p>${t('I study '+degree+' at the Osaka Ibaraki Campus. I keep public programming assignments in this repository. My '+chapter('lab','lab work and robotics activities')+' have a separate page.','大阪いばらきキャンパスのISSEコースで学んでいます。公開しているプログラミング課題をこのリポジトリにまとめました。'+chapter('lab','研究室での学習やロボット開発')+'は別のページで紹介しています。')}</p>`
    },
  ]
  const art=drawings(t)
  // Preserve the source order for imported pictures. Only the five current
  // studies appear on the desk, timeline, résumé and next-project route.
  const featured=shelf.map(slug=>{
    const i=source.projects.findIndex(p=>p.slug===slug)
    if(i<0)throw new Error('Missing study '+slug)
    return i
  })
  const shapes=[[1600,1089],[1600,795],[1200,1600],[1536,1024],[1420,1208]]
  const entry=(slug:typeof shelf[number],n:number)=>{
    const copy=texts[featured[n]], plate=art[slug]
    return `<li><a href="#projects/${slug}" data-project="${slug}"><span>${copy.title}</span><small>${copy.summary}</small><img width="1040" height="592" src="${plateUrl(plate.name,0)}" alt="" loading="lazy" decoding="async"></a></li>`
  }
  put('projects',t('Projects','プロジェクト'),`
    <div class="folio-index"><ul>${shelf.map(entry).join('')}</ul></div>
    <p>${chapter('contributions',t('Open-source contributions','オープンソースへの貢献'))}</p>`)
  const archive=source.projects.map((_,i)=>i).filter(i=>!featured.includes(i))
  for(const i of [...featured,...archive]){
    const project=source.projects[i]
    const copy=texts[i], slot=featured.indexOf(i), id='projects/'+project.slug
    const diagram=slot<0?'':studyFigure(art[shelf[slot]],t)
    const media=copy.alt&&copy.caption?photo(project.slug+'.webp',copy.alt,copy.caption,shapes[i][0],shapes[i][1]):''
    const repoText=i===2?t('Shared ROS 2 workspace','共同のROS 2ワークスペース'):i===3?t('Python agent on GitHub','GitHubでエージェントを見る'):t('View repository on GitHub','GitHubでリポジトリを見る')
    const next=slot>=0 && slot+1<featured.length?work(featured[slot+1],t('Next project','次のプロジェクト')):chapter('contributions',t('Open source','オープンソース'))
    put(id,copy.title,`
      <div class="folio-detail">
        <div>${slot<0&&media?'<time datetime="2026">2026</time>':''}
          ${diagram||intro(copy.summary)}
          ${copy.body}
          ${project.url?`<p>${outside(project.url,repoText)}</p>`:''}
        </div>${media}
      </div>
      <div class="folio-inline">${chapter('projects',t('All projects','プロジェクト一覧'))}${next}</div>`)
    if(slot<0)chapters.get(id)!.unlisted=true
  }

  const repos=[...new Set(source.contributions.map(p=>p.repository))]
  const state=(s:string)=>t(s,({Merged:'マージ済み',Open:'オープン',Closed:'クローズ'} as Record<string,string>)[s]??s)
  const prs=repos.map(repo=>{
    const items=source.contributions.filter(pr=>pr.repository===repo).map(pr=>{
      const no=pr.url.split('/').at(-1)
      return `<li data-pr="${pr.state}"><a href="${escape(pr.url)}" target="_blank" rel="noopener noreferrer"><span lang="en">${escape(pr.title)}</span><small>#${no}</small></a><span>${state(pr.state)}</span></li>`
    }).join('')
    return `<section class="folio-pr"><h2 lang="en">${escape(repo)}</h2><ul>${items}</ul></section>`
  }).join('')
  put('contributions',t('Open source','オープンソース'),`
    ${intro(t('By 3 November 2026 I had sent 31 pull requests to 15 other repositories. Maintainers had merged 22. Seven were open and two were closed.','2026年11月3日時点で、外部の15リポジトリへ31件のプルリクエストを送りました。22件がマージ済みで、7件がオープン、2件がクローズでした。'))}
    <figure class="folio-flips">
      <img src="/folio/plates/landmarks.svg" width="1040" height="360" alt="${t('After two flips, the old labels B and A were reversed. The fix restores A on the left and B on the right.','2回反転したとき、以前は左にB、右にAと逆になっていました。修正後は元どおり左がA、右がBです。')}">
      <figcaption><span>${t('Before the fix','修正前')}</span><span>${t('After the fix','修正後')}</span></figcaption>
    </figure>
    <p>${t('Flip Moth’s picture twice. His ears go back to the same places, but in RF-DETR their labels could stay swapped. I '+outside('https://github.com/roboflow/rf-detr/pull/1569','fixed the keypoint labels')+' by counting how many flips actually ran.','猫のモスの写真を2回左右反転すると、耳の位置は元に戻ります。ところがRF-DETRでは、左右のラベルが入れ替わったままになることがありました。実際に反転した回数を数えるようにして'+outside('https://github.com/roboflow/rf-detr/pull/1569','キーポイントのラベルを修正しました')+'。')}</p>
    <p>${t('I also helped Trimesh '+outside('https://github.com/mikedh/trimesh/pull/2630','export point clouds without colour data')+'. I contribute as '+profile+'.','Trimeshでは'+outside('https://github.com/mikedh/trimesh/pull/2630','色情報のない点群のXYZ出力')+'に対応しました。GitHubでは'+profile+'として活動しています。')}</p>
    <div data-pr-tools hidden><label>${t('Find a pull request','検索')}<input type="search" maxlength="160" autocomplete="off" spellcheck="false" placeholder="${t('Title or repository','題名・リポジトリ名')}"></label>
      <label>${t('Status','状態')}<select><option value="">${t('All','すべて')}</option>${['Merged','Open','Closed'].map(s=>`<option value="${s}">${state(s)}</option>`).join('')}</select></label>
      <p role="status" aria-live="polite"></p>
    </div>
    ${prs}`)

  const labText=[
    t('Interactive entertainment and game computing.','インタラクティブエンターテインメントとゲーム情報学。'),
    t('Image and video processing, coding, quality and perception.','画像・映像処理、符号化、品質評価と知覚。'),
    t('How people use information and communication technologies.','人を中心に考える情報通信技術の活用。'),
    t('Data systems for public services and digital governance.','公共サービスとデジタル行政を支えるデータシステム。'),
    t('Interactive art and systems shaped by human perception and emotion.','人の感覚や感情を生かすシステムとインタラクティブアート。'),
  ]
  put('lab',t('Robotics and labs','ロボットと研究室'),`
    <div class="folio-lab">
      ${laboratory}
      <div>${intro(t('I work on the computer vision team in Ritsumeikan University’s '+ri+'. We build robots for everyday tasks in the home.','立命館大学の'+ri+'で画像認識を担当し、家庭での日常作業を助けるロボットを開発しています。'))}
      <p>${t('My work includes a fix for movement on the Kobuki mobile base, merged on 2 July 2026. I also adjusted the starting pose and approach of our robot arm.','2026年7月2日、Kobukiの移動処理を修正したコードがマージされました。アームの初期姿勢と接近動作も調整しました。')}</p>
      <p>${kobuki}<br>${outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/3',t('Gripper approach and starting pose','グリッパーの初期姿勢と接近動作'))}<br>${outside('https://github.com/Gil-gil-glitch/ros2_crane_plus_ws/pull/6',t('Placement controls','物を置く操作ボタン'))}</p></div>
    </div>
    ${band(t('In the warehouse','倉庫でのロボット制御'),`<p>${t('At iCOM Giken, I train models to find the tops of parcels in stacks. I also work on '+work(7,'where to place each parcel')+' so the load stays stable.','iCOM技研では、積み重なった荷物の上面を認識するモデルを学習させています。荷崩れを防ぐための'+work(7,'配置と向きの決定')+'にも取り組んでいます。')}</p>`)}
    ${band(t('Project-based learning','プロジェクト型学習'),`<p>${t('My '+degree+' course includes project-based learning across five Ritsumeikan laboratories.','立命館大学のISSEコースで、次の5つの研究室にわたるプロジェクト型学習に参加しています。')}</p>
      <dl class="folio-labs">${source.labs.map((lab,i)=>`<dt>${outside(lab.url,lab.name)}</dt><dd>${labText[i]}</dd>`).join('')}</dl>`)}`)

  const internship=t('I train models to find exposed surfaces on unfamiliar parcels and write software to '+work(7,'stack them on pallets')+'. I also develop backend software for Universal Robots.', '荷物の上面を認識するモデルを学習させ、'+work(7,'パレットに積み付ける位置と向き')+'を決める処理を実装しています。Universal Robots向けのバックエンドも担当しています。')
  const job=t('Robotics ML Engineer intern at iCOM Giken','iCOM技研株式会社でのロボット機械学習エンジニアのインターン')
  const university=t('Ritsumeikan University','立命館大学')
  const arc=outside('https://japanese.arc-academy.net/en/',t('ARC Academy Shinjuku','アークアカデミー新宿校'))
  const sdh=outside('https://www.sdh.sch.id/','Sekolah Dian Harapan Daan Mogot')
  const school=t('I graduated with an overall score of 92.54/100. I ranked 19th of 176 in grade 10, first of 176 in grade 11 and first of 173 in grade 12.', '総合成績92.54/100で卒業しました。学年順位は高校1年で176人中19位、2年で176人中1位、3年で173人中1位でした。')
  const jasso=t('JASSO awarded me the Monbukagakusho Honors Scholarship for Privately Financed International Students in April 2026.','2026年4月、日本学生支援機構（JASSO）の文部科学省外国人留学生学習奨励費に採用されました。')
  const award=t('Saionji Memorial Scholarship','西園寺奨学金')
  const saionji=t('In November 2026, Ritsumeikan University awarded me this scholarship for ranking among the top ten first-year students in the College of Information Science and Engineering.','2026年11月、立命館大学情報理工学部の1回生全体で成績上位10人に入り、西園寺奨学金を受けました。')
  const badgesTitle=t('IBM SkillsBuild credentials','IBM SkillsBuildのデジタルバッジ')
  const certificates=band(badgesTitle,`<p>${t('I earned these six badges in November 2026. Each one opens its record on Credly.','2026年11月に取得しました。各リンクからCredlyの認定記録を確認できます。')}</p>
    <ul class="folio-shelf folio-badges" lang="en">${badges.map(([title,id])=>`<li>${outside('https://www.credly.com/badges/'+id+'/public_url',title)}</li>`).join('')}</ul>`)
  const hospitality=t('I worked part-time as a housekeeper with the ARYADUTA Hotel Group in Indonesia.','インドネシアのARYADUTA Hotel Groupで客室清掃のアルバイトをしました。')
  const japanese=t('I completed an intensive Japanese language course in Tokyo.','東京で日本語の集中コースを修了しました。')
  const riRole=t('I work on computer vision and ROS 2 for service robots. Ri-one gave me the club title of Honorary Second-Year Member.','家庭用サービスロボットの画像認識とROS 2を担当しています。サークル内で「Honorary Second-Year Member」の称号を受けました。')
  const selections=`<ul class="folio-shelf">${featured.map(i=>`<li>${work(i,texts[i].title)}</li>`).join('')}<li>${chapter('contributions',t('Open-source pull requests','オープンソースへのプルリクエスト'))}</li></ul>`
  put('timeline',t('Timeline','これまでの歩み'),`
    <dl class="folio-dates">
      ${when('diploma',t('November 2026','2026年11月'),chapter('awards',award),t('I placed among the top ten first-year students in my college at Ritsumeikan University.','立命館大学情報理工学部の1回生全体で成績上位10人に入りました。'))}
      ${when('box',t('July 2026 to present','2026年7月から'),job,internship)}
      ${when('robot',t('April 2026 to present','2026年4月から'),ri,riRole+' '+chapter('awards',t('Our RoboCup results','ロボカップでの成績')))}
      ${when('cap',t('April 2026','2026年4月'),university,t('I started my bachelor’s degree in '+degree+' at the Osaka Ibaraki Campus. I expect to graduate in March 2030. I also joined the Nexus badminton club.','大阪いばらきキャンパスの'+degree+'に入学しました。2030年3月卒業予定です。バドミントンサークルのNexusにも入りました。'))}
      ${when('award',t('April 2026','2026年4月'),'JASSO',jasso)}
      ${when('books',t('October to December 2025','2025年10月〜12月'),arc,japanese)}
      ${when('bell',t('March to April 2025','2025年3月〜4月'),'ARYADUTA',hospitality)}
      ${when('cap',t('July 2022 to June 2025','2022年7月〜2025年6月'),sdh,school+' '+t('My clubs included volleyball, mathematics, debate, chess and futsal.','バレーボール、数学、ディベート、チェス、フットサルのクラブに参加しました。'))}
      ${when('games',t('2024','2024年'),t('Student Council, Sports Division','生徒会スポーツ部門'),t('I helped organize sports events for middle and high school students. I also coordinated logistics for the Dian Harapan Cup.','中高生のスポーツ大会の運営を手伝い、Dian Harapan Cupでは物流チームをまとめました。'))}
      ${when('books',t('2023','2023年'),t('Student Council, Education Division','生徒会教育部門'),t('I mentored middle and high school students and joined the logistics team for the Dian Harapan Cup.','中高生の学習を支援しました。Dian Harapan Cupでは物流チームの一員として参加しました。'))}
    </dl>
    ${band(t('Selected projects','主なプロジェクト'),selections)}`)

  const medals=[
    ['Singapore Math Challenge',t('Gold','金メダル')],
    ['AIMO Trial Round Indonesia',t('Silver','銀メダル')],
    ['SEAMO',t('Bronze','銅メダル')],
  ]
  put('awards',t('Awards and scholarships','受賞歴と奨学金'),`
    <div class="folio-award">${cut('diploma')}${band(award,`<p>${saionji}</p>`)}</div>
    ${band(t('RoboCup Japan Open 2026','ロボカップジャパンオープン2026'),`<p>${t('Our '+chapter('lab','Ri-one @Home League team')+' earned the Poster Award and placed third in the Open Challenge.','所属する'+chapter('lab','Ri-oneの@Homeリーグチーム')+'がポスター賞を受賞し、オープンチャレンジで3位に入賞しました。')}</p><p>${paper}</p>`)}
    ${band(t('JASSO scholarship','JASSO奨学金'),`<p>${jasso}</p>`)}
    ${band(t('Mathematics competitions','数学コンテスト'),`<dl class="folio-medals">${medals.map(([title,prize])=>`<dt>${title}</dt><dd>${prize}</dd>`).join('')}</dl>`)}
    ${band('ICAS',`<p>${t('I received Credit and Distinction in Mathematics, Credit in English and Distinction in Digital Technologies.','数学でCreditおよびDistinction、英語でCredit、デジタル技術でDistinctionを取得しました。')}</p>`)}
    ${certificates}`)

  put('resume',t('Résumé','履歴書'),`
    <p class="folio-identity">Marvel Harisson · ${t('Osaka, Japan','日本・大阪')}<br>${mail}</p>
    ${cvLinks}
    ${band(t('Experience','職歴・課外活動'),`
      ${note(job,t('Since July 2026. ','2026年7月から。')+internship)}
      ${note(t('Ri-one @Home League, Ritsumeikan University','立命館大学のロボットサークル「Ri-one」@Homeリーグ'),t('Since April 2026. ','2026年4月から。')+riRole)}
      ${note('ARYADUTA',t('March to April 2025. ','2025年3月〜4月。')+hospitality)}`)}
    ${band(t('Education','学歴'),`
      ${note(university,t('B.Eng. student, '+college+' · '+degree+'. '+duration+'. GPA 4.82/5.',college+' '+degree+'、学士課程。'+duration+'。GPA 4.82/5。')+' '+chapter('awards',award+t(' and JASSO scholarship','・JASSO奨学金')))}
      ${note(arc,t('October to December 2025. ','2025年10月〜12月。')+japanese)}
      ${note(sdh,t('July 2022 to June 2025. ','2022年7月〜2025年6月。')+school)}`)}
    ${band(t('Projects and contributions','主な制作と貢献'),selections)}
    ${band(t('Skills','スキル'),`
      ${note(t('Languages','プログラミング言語'),'Python, C++, TypeScript, JavaScript, C, Java.')}
      ${note(t('Computer vision','コンピュータビジョン'),t('Image and point cloud segmentation, 3D vision, synthetic training data. Open3D, OpenCV, BlenderProc, YOLO.','画像・点群の領域分割、3次元認識、合成学習データの生成。Open3D、OpenCV、BlenderProc、YOLO。'))}
      ${note(t('AI and robotics','AI・ロボット'),t('Deep learning, retrieval-augmented generation (RAG), MCP. ROS 2 Humble, PyTorch, TensorFlow, scikit-learn.','深層学習、検索拡張生成（RAG）、MCP。ROS 2 Humble、PyTorch、TensorFlow、scikit-learn。'))}
      ${note(t('Data','データ'),'MySQL, SQLite, NumPy, Pandas.')}
      ${note(t('Web and mobile','ウェブ・モバイル'),'React, Next.js, Node.js, React Native, Flutter, HTML, CSS, Tailwind CSS, Three.js, Streamlit.')}
      ${note(t('Development','開発環境'),'Git, GitHub Actions, Docker, Netlify, WSL, VS Code, Playwright, Figma, Astah Professional.')}`)}
    ${band(t('Languages and qualifications','言語・資格'),`<p>${t('Indonesian and English at native or bilingual proficiency. Limited working proficiency in Japanese and Malay, and elementary Chinese, Javanese and Sundanese.','インドネシア語と英語は母語・バイリンガルレベル、日本語とマレー語は業務で限定的に使用できるレベル、中国語、ジャワ語、スンダ語は初級です。')}</p>
      <p>${t('IELTS 8.0 (2023). Digital SAT 1480, with 690 in English and 790 in mathematics.','IELTS 8.0（2023年）。Digital SAT 1480点（英語690点、数学790点）。')}</p><p>${chapter('awards',t('Awards and scholarships','受賞歴と奨学金'))}</p>`)}
    ${certificates}
    ${cvLinks}`)

  put('contact',t('Contact','連絡先'),`
    <div class="folio-contact">
      ${intro(t('I’m looking for internships or part-time work in robotics, computer vision and machine learning.','ロボット、画像認識、機械学習に関わるインターンやアルバイトを探しています。'))}
      <p>${t('I can work in Osaka, Kyoto or Kobe, or remotely.','大阪・京都・神戸、またはリモートで勤務できます。')}</p>
      <p>${mail}</p>
      <dl><dt>GitHub</dt><dd>${profile}</dd><dt>LinkedIn</dt><dd>${outside(source.contacts.linkedin,'Marvel Harisson')}</dd></dl>
      <p>${t('I’m based in Osaka, Japan.','日本の大阪を拠点に活動しています。')} <time data-osaka></time></p>
    </div>`)
  return chapters
}

export function pageBody(story:Story, locale:Language, standalone=false){
  const t=choice(locale)
  const back=story.id.startsWith('projects/')?`<p class="folio-back">${chapter('projects',t('Back to projects','プロジェクト一覧へ戻る'))}</p>`:''
  const title=standalone&&story.id!=='about'?'h2':'h1'
  // Static pages use native anchors. In the village the fragment belongs
  // to the reader. A second native jump can take focus off its heading.
  const anchor=standalone?' id="'+story.id+'"':''
  return `<article${anchor} data-story="${story.id}" data-title="${escape(story.title)}"${standalone&&story.unlisted?' data-unlisted=""':''}>${back}<${title} class="folio-title" tabindex="-1">${story.title}</${title}>${story.body}</article>`
}
export function staticPage(locale:Language){
  const t=choice(locale)
  const stories=book(locale)
  const index=nav(locale).map(([path,title])=>chapter(path,title)).join('')
  const body=Array.from(stories.values()).map(story=>pageBody(story,locale,true)).join('\n').replace(/^[ \t]+$/gm, '')
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Marvel Harisson · ${t('Portfolio','ポートフォリオ')}</title>
<link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/folio/type.css"><link rel="stylesheet" href="/folio/read.css"></head>
<body style="margin:0"><div class="folio folio-static">
<aside class="folio-spine"><a class="folio-exit" href="/">${exitLabel(locale)}</a>
<nav id="folio-contents" aria-label="${indexLabel(locale)}">${index}</nav><a href="/folio/${t('ja','index')}.html" lang="${t('ja','en')}">${languageLabel(locale)}</a></aside>
<main class="folio-reading"><div class="folio-pages">${body}</div></main>
</div></body></html>`
}
