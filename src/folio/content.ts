import source from './source.json' with {type:'json'}

export type Language = 'en'|'ja'
export type Story={id:string,title:string,body:string}
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const outside=(href:string,title:string)=>`<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(title)}</a>`
const chapter=(path:string,title:string)=>`<a href="#${path}">${title}</a>`
const work=(index:number,title?:string)=>chapter('projects/'+source.projects[index].slug,title??source.projects[index].title)
const pdf='/folio/Marvel-Harisson-resume.pdf'
const email=source.contacts.email.slice(7)
const mail=`<a href="${source.contacts.email}">${email}</a>`
const profile=outside(source.contacts.github,'INo-xious')
const linkedIn=outside(source.contacts.linkedin,'LinkedIn')
const competition='https://www.ritsumei.ac.jp/sports-culture/culture/topics/detail/?id=990'
const movement='https://github.com/Rione-at-Home/ros2_crane_and_turtle_ws/pull/2'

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
  const when=(date:string,what:string,body:string)=>`<div class="folio-period"><dt>${date}</dt><dd><h2>${what}</h2><p>${body}</p></dd></div>`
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
        ${intro(t('I write software for robots in Osaka. I’m a first-year student at Ritsumeikan University, where I study Information Systems Science and Engineering.','大阪の立命館大学で情報理工学を学ぶ1回生です。ロボットを動かすソフトウェアを開発しています。'))}
        <div class="folio-inline">${chapter('projects',t('Projects','プロジェクト'))}${chapter('resume',t('Résumé','履歴書'))}${contact}</div>
        <p>${t('How do you get a robot to unload a pallet when the boxes could be stacked in any order? That’s the problem I work on as an intern at iCOM技研.', 'インターン先のiCOM技研では、積み方が毎回違う箱をロボットでパレットから降ろすにはどうすればいいか、という課題に取り組んでいます。')}</p>
        <p>${t('On campus, I build household robots with '+chapter('lab','Ri-one')+'. Away from the lab, I write a '+work(0,'chess engine in C++')+' and use Python to '+work(1,'read Indonesian stock exchange disclosures')+'.','大学では'+chapter('lab','Ri-one')+'で家庭用サービスロボットを開発しています。個人では'+work(0,'C++のチェスエンジン')+'や、'+work(1,'インドネシア証券取引所の開示資料を読み取るPythonツール')+'を作っています。')}</p>
        <p>${t('You can find my code on GitHub as '+profile+'.','GitHubでは'+profile+'としてコードを公開しています。')}</p>
      </div>
      <div class="folio-about-photo">${laboratory}</div>
    </div>
    <p class="folio-personal">${t('Off the clock, I play chess and Pokémon, and build redstone circuits in Minecraft.','オフの時間はチェスやポケモンで遊んだり、Minecraftでレッドストーン回路を組んだりしています。')}</p>`)

  const texts=[
    {
      summary:t('A C++20 engine that searches for a move and evaluates the resulting position.', '局面を評価し、次の一手を探索するC++20のエンジン。'),
      title:'Marvelous Engine',
      alt:t('The early Marvelous chess interface with the board, move history and search settings.', '盤面、棋譜、探索設定を表示したMarvelousの初期画面。'),
      caption:t('An earlier interface for testing positions and search depth.','局面や探索の深さを確認するための初期画面。'),
      body:`<p>${t('I wrote Marvelous from scratch. It generates legal moves, searches the game tree with alpha–beta pruning and scores positions with an efficiently updatable neural network (NNUE).','Marvelousは自分で一から書いたエンジンです。合法手を生成し、αβ法でゲーム木を探索します。局面の評価には、差分を効率よく更新できるニューラルネットワーク（NNUE）を使います。')}</p>
      <p>${t('The engine speaks the Universal Chess Interface protocol. A chess program can send it a starting position and a sequence of moves, ask it to search, then read its reply. The model weights are embedded in the executable.','チェス用の通信規格UCIに対応しています。対局画面から開始局面と指し手の履歴を渡すと、エンジンが探索を行い、応手を返します。評価関数の重みは実行ファイルに組み込んでいます。')}</p>
      ${band(t('A separate question about playing style','棋風を調べる別の試み'),`<p>${t('An earlier Python study looked at public Chess.com games. I parsed PGN records to see which moves a player preferred. I kept that analysis separate from the rules and search in C++.','以前の実験では、Chess.comの公開対局をPythonで分析しました。PGN形式の棋譜を読み、プレイヤーがどの手を好むのかを調べました。この分析はC++のルール処理や探索とは分けています。')}</p>`)}
      <p>${t('Play against Marvelous at the Garden Library, study a move or share the board with a friend. The browser downloads my engine when you choose to play it.','図書館のチェス盤で、Marvelous と対戦したり、指し手を検討したり、友達と対局したりできます。エンジンは対戦を選ぶとブラウザーに読み込まれます。')}</p>`
    },
    {
      title:'IDX Ownership Data Pipeline',
      summary:t('Turning shareholding tables in Indonesian disclosure PDFs into Excel workbooks.','インドネシアの開示PDFから株式保有表を復元し、Excelに出力。'),
      alt:t('Shareholder disclosures and PDF results on the Indonesia Stock Exchange website.','インドネシア証券取引所の株式保有に関する開示とPDFの検索結果。'),
      caption:t('The exchange’s disclosure search, filtered for shareholdings of at least 5%.','株式保有率5％以上の開示資料に絞った検索画面。'),
      body:`<p>${t('The Indonesia Stock Exchange publishes ownership disclosures as PDFs. A row can look perfectly clear on the page and lose its columns when copied into a spreadsheet.','インドネシア証券取引所は株式保有に関する開示資料をPDFで公開しています。画面では整った表でも、表計算ソフトに貼り付けると列が崩れることがあります。')}</p>
        <p>${t('I used Playwright to find the documents, then read the positions of words with pdfplumber. That let me rebuild the rows for holdings of 5% or more. Pandas handles the tabular data and OpenPyXL writes the workbook.','Playwrightで資料を探し、pdfplumberで単語の位置を読み取り、保有率5％以上の表を復元しました。データの整形にはPandas、Excelへの書き出しにはOpenPyXLを使っています。')}</p>
        <p>${t('A Streamlit interface exposes the workflow. When the extraction is uncertain, the validation step flags the result for review.','Streamlitの画面から一連の処理を実行できます。抽出の確度が低い場合は、検証処理で注意を促します。')}</p>`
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
      summary:t('An unofficial TypeScript connection to Indonesian market data.','インドネシアの市場データに接続する非公式のTypeScript製MCPサーバー。'),
      body:`<p>${t('This Model Context Protocol server makes Indonesian market data and chart tools available to an AI client. It supports read-only access to brokerage information. Trades in the project are simulations.','インドネシアの市場データとチャート機能をAIクライアントから利用するためのModel Context Protocolサーバーです。証券口座情報は読み取り専用で、取引はシミュレーションです。')}</p>`
    },
    {
      title:t('Deterministic Regression Testing','AIエージェントの回帰テスト'),
      summary:t('A Python toolkit for recording and replaying AI agent interactions.','AIエージェントのやり取りを記録し再生するPythonツール。'),
      body:`<p>${t('When an agent behaves differently after a code change, the responses it received may also have changed. I record interactions in JSONL fixtures and replay the captured responses. That gives me the same inputs when I look for the point where two runs diverge.','コードの変更後にエージェントの動作が変わったとき、外部から受け取った応答も変わっているかもしれません。やり取りをJSONL形式で記録し、保存した応答を再生することで、同じ入力を使って実行結果の違いを追えます。')}</p>`
    },
    {
      title:t('Random Depalletizing / Palletizing','不規則に積まれた箱の荷降ろしと積み付け'),
      summary:t('Controlling a Universal Robot for mixed pallet loads at iCOM技研.','iCOM技研で取り組んだ、荷積みと荷降ろしのロボット制御。'),
      body:`<p>${t('During my R&D internship, I worked on backend software for Universal Robots and a dynamic control system for loading and unloading pallets. The position of a box can vary from one stack to the next.','研究開発インターンでは、Universal Robots向けのバックエンドと、荷積み・荷降ろしを行う動的制御システムに取り組みました。箱の位置は荷物の積み方によって変わります。')}</p>
      <p>${t('This work is part of my '+chapter('timeline','internship at iCOM技研')+'.','この開発は'+chapter('timeline','iCOM技研でのインターン')+'の一環です。')}</p>`
    },
    {
      title:t('Ritsumeikan University Coursework','立命館大学の授業課題'),
      summary:t('Programming exercises from my studies at Ritsumeikan.','立命館大学で取り組んだプログラミング演習。'),
      body:`<p>${t('I study '+degree+' at the Osaka Ibaraki Campus. I keep public programming assignments in this repository. My '+chapter('lab','lab work and robotics activities')+' have a separate page.','大阪いばらきキャンパスのISSEコースで学んでいます。公開しているプログラミング課題をこのリポジトリにまとめました。'+chapter('lab','研究室での学習やロボット開発')+'は別のページで紹介しています。')}</p>`
    },
  ]
  const shapes=[[1600,1089],[1600,795],[1200,1600],[1536,1024],[1420,1208]]
  const entry=(i:number)=>{
    const item=source.projects[i], copy=texts[i]
    return `<li><a href="#projects/${item.slug}" data-project="${item.slug}"><span>${copy.title}</span><small>${copy.summary}</small>${copy.alt?`<img width="${shapes[i][0]}" height="${shapes[i][1]}" src="/folio/${item.slug}-preview.webp" alt="" loading="lazy" decoding="async">`:''}</a></li>`
  }
  put('projects',t('Projects','プロジェクト'),`
    <div class="folio-index">
      <div><ul>${texts.slice(0,shapes.length).map((_,i)=>entry(i)).join('')}</ul>
      <h2>${t('Other work','その他の制作')}</h2><ul>${texts.slice(shapes.length).map((_,i)=>entry(i+shapes.length)).join('')}</ul></div>
    </div>
    <p>${chapter('contributions',t('Open-source contributions','オープンソースへの貢献'))}</p>`)
  for(const [i,project] of source.projects.entries()){
    const copy=texts[i]
    const media=copy.alt&&copy.caption?photo(project.slug+'.webp',copy.alt,copy.caption,shapes[i][0],shapes[i][1]):''
    const repoText=i===2?t('Shared ROS 2 workspace','共同のROS 2ワークスペース'):i===3?t('Python agent on GitHub','GitHubでエージェントを見る'):t('View repository on GitHub','GitHubでリポジトリを見る')
    put('projects/'+project.slug,copy.title,`
      <div class="folio-detail">
        <div>${media?'<time datetime="2026">2026</time>':''}
          ${intro(copy.summary)}
          ${copy.body}
          ${project.url?`<p>${outside(project.url,repoText)}</p>`:''}
        </div>${media}
      </div>
      <div class="folio-inline">${chapter('projects',t('All projects','プロジェクト一覧'))}${i<texts.length-1?work(i+1,t('Next project','次のプロジェクト')):chapter('contributions',t('Open source','オープンソース'))}</div>`)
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
    <p>${t('I contribute as '+profile+'. Follow a pull request for its current status.',profile+'として活動しています。最新の状態は各プルリクエストで確認できます。')}</p>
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
      <div>${intro(t('I work with '+ri+' at Ritsumeikan University. We build robots for everyday tasks in the home.','立命館大学の'+ri+'で、家庭の日常作業を助けるロボットを開発しています。'))}
      <p>${t('My work includes a fix for movement on the Kobuki mobile base, merged on 2 July 2026. I also adjusted the starting pose and approach of our robot arm.','2026年7月2日、Kobukiの移動処理を修正したコードがマージされました。アームの初期姿勢と接近動作も調整しました。')}</p>
      <p>${kobuki}<br>${work(2,t('Mobile robot and gripper','移動ロボットとグリッパー'))}</p></div>
    </div>
    ${band(t('In the warehouse','倉庫でのロボット制御'),`<p>${t('At iCOM技研, I develop backend software for Universal Robots. My internship work includes '+work(7,'random depalletizing and palletizing')+'.','iCOM技研ではUniversal Robots向けのバックエンドを開発しています。インターンで'+work(7,'荷積みと荷降ろしの制御')+'にも取り組んでいます。')}</p>`)}
    ${band(t('Project-based learning','プロジェクト型学習'),`<p>${t('My '+degree+' course includes project-based learning across five Ritsumeikan laboratories.','立命館大学のISSEコースで、次の5つの研究室にわたるプロジェクト型学習に参加しています。')}</p>
      <dl class="folio-labs">${source.labs.map((lab,i)=>`<dt>${outside(lab.url,lab.name)}</dt><dd>${labText[i]}</dd>`).join('')}</dl>`)}`)

  const internship=t('I develop backend software for Universal Robots, including work on '+work(7,'pallet loading and unloading')+'.','Universal Robots向けのバックエンドソフトウェアを開発し、'+work(7,'パレットへの荷積みと荷降ろし')+'に取り組んでいます。')
  const job=t('R&D systems engineering intern at iCOM技研','iCOM技研での研究開発インターン')
  const university=t('Ritsumeikan University','立命館大学')
  const arc=outside('https://japanese.arc-academy.net/en/',t('ARC Academy Shinjuku','アークアカデミー新宿校'))
  const sdh=outside('https://www.sdh.sch.id/','Sekolah Dian Harapan Daan Mogot')
  const school=t('I finished high school with an overall score of 92.54/100. On the student council, I mentored younger students and helped organize sports events.','総合成績92.54/100で高校を卒業しました。生徒会では後輩の学習をサポートし、スポーツ大会の運営を手伝いました。')
  const jasso=t('JASSO awarded me the Monbukagakusho Honors Scholarship for Privately Financed International Students in April 2026.','2026年4月、日本学生支援機構（JASSO）の文部科学省外国人留学生学習奨励費に採用されました。')
  const hospitality=t('I worked as a housekeeper with the ARYADUTA Hotel Group in Indonesia.','インドネシアのARYADUTA Hotel Groupで客室清掃を担当しました。')
  const japanese=t('I completed an intensive Japanese language course in Tokyo.','東京で日本語の集中コースを修了しました。')
  put('timeline',t('Timeline','これまでの歩み'),`
    <dl class="folio-dates">
      ${when(t('July 2026 to present','2026年7月から'),job,internship)}
      ${when(t('April 2026 to present','2026年4月から'),ri,t('I joined the service robotics team. Our work included the RoboCup Japan Open 2026, where the team received '+chapter('awards','two distinctions')+'.','家庭用サービスロボットの開発チームに入りました。チームはロボカップジャパンオープン2026で'+chapter('awards','2つの賞')+'を受けました。'))}
      ${when(t('April 2026','2026年4月'),university,t('I started the '+degree+' course at the Osaka Ibaraki Campus. I expect to graduate in March 2030.','大阪いばらきキャンパスの'+degree+'に入学しました。2030年3月卒業予定です。'))}
      ${when(t('April 2026','2026年4月'),'JASSO',jasso)}
      ${when(t('October to December 2025','2025年10月〜12月'),arc,japanese)}
      ${when(t('March to April 2025','2025年3月〜4月'),'ARYADUTA',hospitality)}
      ${when(t('July 2022 to June 2025','2022年7月〜2025年6月'),sdh,school)}
    </dl>
    ${band(t('My 2026 projects','2026年の制作'),`<ul class="folio-shelf">${texts.slice(0,shapes.length).map((item,i)=>`<li>${work(i,item.title)}</li>`).join('')}</ul>`)}`)

  const medals=[
    ['Singapore Math Challenge',t('Gold','金メダル')],
    ['AIMO Trial Round Indonesia',t('Silver','銀メダル')],
    ['SEAMO',t('Bronze','銅メダル')],
  ]
  put('awards',t('Awards and scholarship','受賞歴と奨学金'),`
    ${band(t('RoboCup Japan Open 2026','ロボカップジャパンオープン2026'),`<p>${t('Our '+chapter('lab','Ri-one @Home League team')+' earned the Poster Award and placed third in the Open Challenge.','所属する'+chapter('lab','Ri-oneの@Homeリーグチーム')+'がポスター賞を受賞し、オープンチャレンジで3位に入賞しました。')}</p><p>${paper}</p>`)}
    ${band(t('JASSO scholarship','JASSO奨学金'),`<p>${jasso}</p>`)}
    ${band(t('Mathematics competitions','数学コンテスト'),`<dl class="folio-medals">${medals.map(([title,prize])=>`<dt>${title}</dt><dd>${prize}</dd>`).join('')}</dl>`)}
    ${band('ICAS',`<p>${t('I received Credit and Distinction in Mathematics, Credit in English and Distinction in Digital Technologies.','数学でCreditおよびDistinction、英語でCredit、デジタル技術でDistinctionを取得しました。')}</p>`)}`)

  put('resume',t('Résumé','履歴書'),`
    <p class="folio-identity">Marvel Harisson · ${t('Osaka, Japan','日本・大阪')}<br>${mail}</p>
    ${cvLinks}
    ${band(t('Experience','職歴・課外活動'),`
      ${note(job,t('Since July 2026. ','2026年7月から。')+internship)}
      ${note(t('Ri-one @Home League, Ritsumeikan University','立命館大学のロボットサークル「Ri-one」@Homeリーグ'),t('Since April 2026. I build service robots and contribute to the team’s ROS 2 software.','2026年4月から。サービスロボットの開発とチームのROS 2ソフトウェアに取り組んでいます。'))}
      ${note('ARYADUTA',t('March to April 2025. ','2025年3月〜4月。')+hospitality)}`)}
    ${band(t('Education','学歴'),`
      ${note(university,t(college+' · '+degree+'. '+duration+'. GPA 4.82/5.',college+' '+degree+'。'+duration+'。GPA 4.82/5。'))}
      ${note(arc,t('October to December 2025. ','2025年10月〜12月。')+japanese)}
      ${note(sdh,t('July 2022 to June 2025. ','2022年7月〜2025年6月。')+school)}`)}
    ${band(t('Projects and contributions','主な制作と貢献'),`<ul class="folio-shelf">${[0,1,5,6,3,7].map(i=>`<li>${work(i,texts[i].title)}</li>`).join('')}<li>${chapter('contributions',t('Open-source pull requests','オープンソースへのプルリクエスト'))}</li></ul>`)}
    ${band(t('Skills','スキル'),`
      ${note(t('Languages','プログラミング言語'),'Python, C++, TypeScript, JavaScript, C, Java.')}
      ${note(t('AI and robotics','AI・ロボット'),'ROS 2 Humble, PyTorch, TensorFlow, OpenCV, YOLO, scikit-learn.')}
      ${note(t('Data','データ'),'MySQL, SQLite, NumPy, Pandas.')}
      ${note(t('Web and mobile','ウェブ・モバイル'),'React, Next.js, Node.js, React Native, Flutter, HTML, CSS, Tailwind CSS, Three.js, Streamlit.')}
      ${note(t('Development','開発環境'),'Git, GitHub Actions, Docker, Netlify, WSL, VS Code, Playwright, Figma, Astah Professional.')}`)}
    ${band(t('Languages and qualifications','言語・資格'),`<p>${t('Indonesian and English at native or bilingual proficiency. Limited working proficiency in Japanese and Malay, and elementary Chinese, Javanese and Sundanese.','インドネシア語と英語は母語・バイリンガルレベル、日本語とマレー語は業務で限定的に使用できるレベル、中国語、ジャワ語、スンダ語は初級です。')}</p>
      <p>${t('IELTS 8.0 (2023). Digital SAT 1480, with 690 in English and 790 in mathematics.','IELTS 8.0（2023年）。Digital SAT 1480点（英語690点、数学790点）。')}</p><p>${chapter('awards',t('Awards and scholarship','受賞歴と奨学金'))}</p>`)}
    ${cvLinks}`)

  put('contact',t('Contact','連絡先'),`
    <div class="folio-contact">
      ${intro(t('Email me about a project, a position or a question about my code.','制作物へのご質問やお仕事のご相談は、メールでご連絡ください。'))}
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
  return `<article${anchor} data-story="${story.id}" data-title="${escape(story.title)}">${back}<${title} class="folio-title" tabindex="-1">${story.title}</${title}>${story.body}</article>`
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
